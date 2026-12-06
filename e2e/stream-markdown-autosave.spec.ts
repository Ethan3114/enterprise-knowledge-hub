import { execFileSync } from 'node:child_process';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/**
 * B2：回答逐字流式显示、Markdown 渲染（防 XSS）、Chat Flow 的 AI 节点实时预览、编排页自动保存。
 * 用 e2e/mock_llm.py 当假模型，不联网。
 */

const seedEnv = { ...process.env, KNOWLEDGE_HUB_DATA: '.cache/e2e-data', PYTHONPATH: 'backend' };

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/overview$/);
}

async function seedModels(request: APIRequestContext) {
  const provider = await (
    await request.post('/api/providers', {
      data: { kind: 'custom', name: '假模型服务', baseUrl: 'http://127.0.0.1:9181/v1', apiKey: 'sk-mock-not-real' },
    })
  ).json();
  const model = await (
    await request.post('/api/models', {
      data: { providerId: provider.id, displayName: '假对话模型', modelId: 'mock-chat', capability: 'llm', supportsTools: true },
    })
  ).json();
  const embedding = await (
    await request.post('/api/models', {
      data: { providerId: provider.id, displayName: '假向量模型', modelId: 'mock-embedding', capability: 'embedding', supportsTools: false },
    })
  ).json();
  const kb = await (await request.post('/api/knowledge-bases', { data: { name: '资料库', description: '', type: 'general' } })).json();
  execFileSync('backend/.venv/bin/python', ['e2e/seed_data.py', 'kb', kb.id, embedding.id], { env: seedEnv });
  return { modelId: model.id as string, kbId: kb.id as string };
}

/** 一个已发布的普通问答应用。 */
async function seedSimpleApp(request: APIRequestContext, outputFormat = 'markdown') {
  const { modelId, kbId } = await seedModels(request);
  const app = await (await request.post('/api/apps', { data: { name: '年假助手', scene: 'service' } })).json();
  const { draft } = await (await request.get(`/api/apps/${app.id}/draft`)).json();
  draft.knowledgeBaseIds = [kbId];
  draft.model = { modelConfigId: modelId, temperature: 0.2, maxTokens: null };
  draft.experience.outputFormat = outputFormat;
  expect((await request.put(`/api/apps/${app.id}/draft`, { data: draft })).ok()).toBeTruthy();
  expect((await request.post(`/api/apps/${app.id}/publish`, { data: { note: '第一版' } })).ok()).toBeTruthy();
  return app.id as string;
}

async function seedFlowApp(request: APIRequestContext) {
  const { modelId, kbId } = await seedModels(request);
  const app = await (await request.post('/api/apps/from-template/flow-report', { data: { name: '行业研究报告撰写' } })).json();
  const { draft } = await (await request.get(`/api/apps/${app.id}/draft`)).json();
  for (const node of draft.flow.nodes) {
    if ('modelConfigId' in node.config) node.config.modelConfigId = modelId;
    if (node.type === 'knowledge') node.config.knowledgeBaseIds = [kbId];
  }
  expect((await request.put(`/api/apps/${app.id}/draft`, { data: draft })).ok()).toBeTruthy();
  expect((await request.post(`/api/apps/${app.id}/publish`, { data: { note: '第一版' } })).ok()).toBeTruthy();
  return app.id as string;
}

test.use({ viewport: { width: 1440, height: 1000 } });

test.beforeEach(async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  await adminApiLogin(request);
  expect((await request.delete('/api/workspace?confirm=true')).ok()).toBeTruthy();
  await adminApiLogin(request);
});

test('回答逐字显示，并渲染成 Markdown 排版；恶意内容不会执行', async ({ page, request }) => {
  const appId = await seedSimpleApp(request);
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}`);

  // 在页面里记下回答气泡文字长度的变化：逐字显示就会出现很多个不同的长度
  await page.evaluate(() => {
    const seen = new Set<number>();
    (window as unknown as { __lengths: Set<number> }).__lengths = seen;
    new MutationObserver(() => {
      const bubble = document.querySelector('.app-bubble-assistant:last-of-type .md, .app-msg-assistant:last-of-type .md');
      if (bubble) seen.add((bubble.textContent ?? '').length);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await page.getByLabel('输入问题').fill('【Markdown演示】年假怎么算');
  await page.getByRole('button', { name: '发送' }).click();

  const bubble = page.locator('.app-msg-assistant .md').last();
  await expect(bubble.getByRole('heading', { name: '年假怎么算' })).toBeVisible();
  await expect(bubble.locator('strong')).toHaveText('工作满一年');
  await expect(bubble.locator('li')).toHaveCount(2);
  await expect(bubble.locator('table th')).toHaveCount(2);
  await expect(bubble.locator('pre code')).toContainText("print('hello')");
  const safeLink = bubble.getByRole('link', { name: '公司制度' });
  await expect(safeLink).toHaveAttribute('href', 'https://example.com/policy');
  await expect(safeLink).toHaveAttribute('target', '_blank');
  await expect(safeLink).toHaveAttribute('rel', /noopener/);

  const lengths = await page.evaluate(() => (window as unknown as { __lengths: Set<number> }).__lengths.size);
  expect(lengths).toBeGreaterThan(8);

  // 恶意内容：脚本没执行、没有 script / img 元素、javascript 链接不是链接、远程图片不加载
  await expect(page.getByText('下面是恶意内容').last()).toBeVisible();
  await expect(bubble.locator('script, img, iframe')).toHaveCount(0);
  await expect(bubble.getByText('点我领奖')).toBeVisible();
  await expect(bubble.locator('a[href^="javascript"]')).toHaveCount(0);
  await expect(bubble.getByRole('link', { name: '点我领奖' })).toHaveCount(0);
  await expect(bubble.getByText('[图片：追踪像素]')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  await page.screenshot({ path: 'test-results/b2-markdown-answer.png' });
});

test('输出格式设为纯文本时，回答原样显示，不做排版', async ({ page, request }) => {
  const appId = await seedSimpleApp(request, 'plain');
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}`);
  await page.getByLabel('输入问题').fill('【Markdown演示】年假怎么算');
  await page.getByRole('button', { name: '发送' }).click();
  const bubble = page.locator('.app-msg-assistant .answer-plain').last();
  await expect(bubble).toContainText('## 年假怎么算');
  await expect(page.locator('.app-msg-assistant .md')).toHaveCount(0);
});

test('Chat Flow：AI 节点生成时，大纲草稿实时出现在对话里，同时等待用户选择', async ({ page, request }) => {
  const appId = await seedFlowApp(request);
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}`);
  await page.getByLabel('输入问题').fill('写一份储能行业报告');
  await page.getByRole('button', { name: '发送' }).click();
  await page.getByRole('group', { name: '需要你填写' }).getByLabel('报告主题').fill('储能行业竞争格局');
  await page.getByRole('button', { name: /提\s?交/ }).click();
  // 选择卡片出现时，AI 节点写的大纲草稿已经显示在回答气泡里
  await expect(page.getByRole('group', { name: '需要你选择' })).toBeVisible();
  await expect(page.locator('.app-msg-assistant .md').last()).toContainText('报告大纲');
  await expect(page.locator('.app-msg-assistant .md').last()).toContainText('三、趋势判断');
  await page.screenshot({ path: 'test-results/b2-flow-preview.png' });
  await page.getByRole('button', { name: '确认，开始撰写' }).click();
  await expect(page.getByText('演示正文').first()).toBeVisible();
});

test('编排页自动保存：停止修改后自动存下，刷新不丢；名称为空时提示而不是报错', async ({ page, request }) => {
  const appId = await seedSimpleApp(request);
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}/edit`);
  const status = page.getByTestId('save-status');
  await expect(status).toContainText('已保存');

  // 改提示词：先出现「稍后自动保存」，不点保存按钮，过一会儿变回「已保存」
  await page.getByLabel('提示词').fill('你是年假顾问，自动保存测试句');
  await expect(status).toContainText('稍后自动保存');
  await expect(status).toContainText('已保存', { timeout: 10_000 });
  const saved = await (await request.get(`/api/apps/${appId}/draft`)).json();
  expect(saved.draft.prompt).toBe('你是年假顾问，自动保存测试句');
  await page.screenshot({ path: 'test-results/b2-autosave-saved.png' });

  // 刷新后还在
  await page.reload();
  await expect(page.getByLabel('提示词')).toHaveValue('你是年假顾问，自动保存测试句');

  // 手动点保存仍然可用：已经自动保存过时只提示「已保存」
  await page.getByLabel('提示词').fill('你是年假顾问，第二版');
  await expect(status).toContainText('已保存', { timeout: 10_000 });
  await page.getByRole('button', { name: /保\s?存/ }).first().click();
  await expect(page.getByText('已保存', { exact: true })).toBeVisible();

  // 应用名称清空：不能自动保存，给出原因
  await page.getByLabel('应用名称').fill('');
  await expect(status).toContainText('请填写应用名称', { timeout: 10_000 });
  await page.screenshot({ path: 'test-results/b2-autosave-blocked.png' });
  await page.getByLabel('应用名称').fill('年假助手改名');
  await expect(status).toContainText('已保存', { timeout: 10_000 });
  const app = await (await request.get(`/api/apps/${appId}`)).json();
  expect(app.name).toBe('年假助手改名');
});
