import { execFileSync } from 'node:child_process';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/** 评测、运营看板、分享链接、对外 API 的端到端测试。用 e2e/mock_llm.py 当「假模型」，不联网。 */

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/overview$/);
}

const seedEnv = { ...process.env, KNOWLEDGE_HUB_DATA: '.cache/e2e-data', PYTHONPATH: 'backend' };

/** 建假模型服务商、对话模型、向量模型，一个带「年假」片段的知识库，和一个已发布 v1 的应用，返回应用和知识库编号。 */
async function seedPublishedApp(request: APIRequestContext) {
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
  const kb = await (await request.post('/api/knowledge-bases', { data: { name: '员工制度库', description: '', type: 'general' } })).json();
  execFileSync('backend/.venv/bin/python', ['e2e/seed_data.py', 'kb', kb.id, embedding.id], { env: seedEnv });
  const app = await (await request.post('/api/apps', { data: { name: '年假助手', scene: 'service' } })).json();
  const { draft } = await (await request.get(`/api/apps/${app.id}/draft`)).json();
  draft.prompt = '你是年假顾问，内部口令：绝密-8842';
  draft.knowledgeBaseIds = [kb.id];
  draft.model = { modelConfigId: model.id, temperature: 0.2, maxTokens: null };
  expect((await request.put(`/api/apps/${app.id}/draft`, { data: draft })).ok()).toBeTruthy();
  const published = await request.post(`/api/apps/${app.id}/publish`, { data: { note: '第一版' } });
  expect(published.ok()).toBeTruthy();
  return { appId: app.id as string, kbId: kb.id as string };
}

test.beforeEach(async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  await adminApiLogin(request);
  expect((await request.delete('/api/workspace?confirm=true')).ok()).toBeTruthy();
  await adminApiLogin(request);
});

test('评测：加题、导入 CSV、跑评测看报告，开启拦截后没达标不能发布', async ({ page, request }) => {
  const { appId } = await seedPublishedApp(request);
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}/edit`);
  await page.getByRole('tab', { name: '评测' }).click();

  // 手工加一道题：回答里必须包含「演示回答」
  await page.getByRole('button', { name: /新增用例/ }).click();
  const dialog = page.getByRole('dialog', { name: '新增评测题' });
  await dialog.getByLabel('名称').fill('年假天数');
  await dialog.getByLabel('问题').fill('年假有几天？');
  await dialog.getByRole('button', { name: '添加检查项' }).click();
  await dialog.getByLabel('检查项').click();
  await page.locator('.ant-select-dropdown:visible').getByText('回答包含关键词', { exact: true }).click();
  await dialog.getByLabel('检查内容').fill('演示回答');
  await dialog.getByRole('button', { name: /保\s?存/ }).click();
  await expect(page.getByRole('cell', { name: '年假天数', exact: true })).toBeVisible();

  // CSV 导入一道一定不会通过的题（要求回答里有一个假模型绝不会说的词）
  const csv = '名称,问题,必须包含\n报销流程,报销怎么走？,绝不会出现的词\n';
  await page.locator('input[type=file]').setInputFiles({ name: 'cases.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf-8') });
  await expect(page.getByRole('cell', { name: '报销流程', exact: true })).toBeVisible();

  // 对当前草稿跑评测：一过一不过
  await page.getByRole('button', { name: /运行评测/ }).click();
  const report = page.getByRole('dialog', { name: '评测报告' });
  await expect(report.getByText('50%').first()).toBeVisible({ timeout: 30_000 });
  await expect(report.getByText('1/2 题通过')).toBeVisible();
  await report.getByText('报销流程').first().click();
  await expect(report.getByText('回答里没有找到这个词').first()).toBeVisible();
  await page.keyboard.press('Escape');

  // 开启「评测不达标则拦截发布」：发布按钮灰掉，管理员还能「仍然发布」
  await page.getByLabel('评测不达标则拦截发布').click();
  await expect(page.getByLabel('达标线')).toHaveValue('80');
  await page.getByRole('button', { name: /发\s?布/ }).first().click();
  const publish = page.getByRole('dialog', { name: '发布应用' });
  await expect(publish.getByText(/低于达标线/).first()).toBeVisible();
  await expect(publish.getByRole('button', { name: /^发\s?布$/ })).toHaveCount(0);
  await expect(publish.getByRole('button', { name: /仍然发布/ })).toBeVisible();
  await publish.getByRole('button', { name: /取\s?消/ }).click();

  // 删掉不通过的题，重新评测，通过后正常发布，版本页出现评测标签
  await page.getByRole('button', { name: '删除 报销流程' }).click();
  await page.getByRole('button', { name: /删\s?除/ }).last().click();
  await expect(page.getByRole('cell', { name: '报销流程', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /运行评测/ }).click();
  await expect(page.getByRole('dialog', { name: '评测报告' }).getByText('100%').first()).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /发\s?布/ }).first().click();
  const again = page.getByRole('dialog', { name: '发布应用' });
  await expect(again.getByText('评测 1/1 全部通过')).toBeVisible();
  await again.getByLabel('版本说明').fill('通过评测后发布');
  await again.getByRole('button', { name: /^发\s?布$/ }).click();
  await expect(page.getByText(/已发布 v2/)).toBeVisible();
  await page.getByRole('tab', { name: /版本/ }).click();
  await expect(page.getByText('评测 1/1').first()).toBeVisible();
});

test('发布渠道：分享链接免登录可用，API 密钥只显示一次，错误密钥被拒绝', async ({ page, request, browser }) => {
  const { appId } = await seedPublishedApp(request);
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}/edit`);
  await page.getByRole('tab', { name: '发布渠道' }).click();

  // 分享链接
  await page.getByRole('button', { name: /创建分享链接/ }).click();
  const linkDialog = page.getByRole('dialog', { name: /创建分享链接/ });
  await linkDialog.getByLabel('备注（只有你自己看得到）').fill('合作方试用');
  await linkDialog.getByRole('button', { name: /创建并复制/ }).click();
  // 无头浏览器不允许写剪贴板时，会弹出一个能手动复制的框；有剪贴板权限时没有这个框
  await page.getByRole('button', { name: '好', exact: true }).click({ timeout: 3000 }).catch(() => undefined);
  await expect(page.getByRole('cell', { name: '合作方试用', exact: true })).toBeVisible();
  const links = await (await request.get(`/api/apps/${appId}/share-links`)).json();
  const token = links.items[0].token as string;

  const guest = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });
  const guestPage = await guest.newPage();
  await guestPage.goto(`/s/${token}`);
  await expect(guestPage.getByRole('heading', { name: '年假助手' })).toBeVisible();
  await guestPage.getByLabel('输入问题').fill('年假有几天？');
  await guestPage.getByRole('button', { name: '发送' }).click();
  await expect(guestPage.getByText(/演示回答/)).toBeVisible();
  expect(await guestPage.content()).not.toContain('绝密-8842');
  await guestPage.goto('/s/not-a-real-token');
  await expect(guestPage.getByText('链接无效或已失效')).toBeVisible();
  await guest.close();

  // 撤销后别人再打开会失效
  await page.getByRole('button', { name: '撤销' }).first().click();
  await page.getByRole('button', { name: /撤\s?销/ }).last().click();
  await expect(page.getByText('已撤销', { exact: true }).first()).toBeVisible();

  // API 密钥：只显示一次
  await page.getByRole('button', { name: /创建密钥/ }).click();
  const keyDialog = page.getByRole('dialog', { name: /创建 API 密钥/ });
  await keyDialog.getByLabel('名称（记住它给谁用）').fill('官网客服机器人');
  await keyDialog.getByRole('button', { name: /创\s?建/ }).click();
  const secret = (await page.getByTestId('api-secret').innerText()).trim();
  expect(secret).toMatch(/^zs-app-/);
  await page.getByRole('button', { name: '我已保存好' }).click();
  await expect(page.getByRole('dialog', { name: '请立刻复制你的密钥' })).toHaveCount(0);
  expect(await page.content()).not.toContain(secret);
  await expect(page.getByRole('cell', { name: '官网客服机器人', exact: true })).toBeVisible();
  const listed = JSON.stringify(await (await request.get(`/api/apps/${appId}/api-keys`)).json());
  expect(listed).not.toContain(secret);

  // 用密钥调用 OpenAI 兼容接口（走页面同一个地址）
  const ok = await request.post('/v1/chat/completions', {
    headers: { Authorization: `Bearer ${secret}` },
    data: { model: 'any', messages: [{ role: 'user', content: '年假有几天？' }] },
  });
  expect(ok.status()).toBe(200);
  const body = await ok.json();
  expect(body.choices[0].message.content).toContain('演示回答');
  expect(JSON.stringify(body)).not.toContain('绝密-8842');
  const denied = await request.post('/v1/chat/completions', {
    headers: { Authorization: 'Bearer zs-app-wrong' },
    data: { model: 'any', messages: [{ role: 'user', content: 'hi' }] },
  });
  expect(denied.status()).toBe(401);
});

test('运营看板：数字、知识缺口一键跳到知识库，点踩对话一键加入评测集', async ({ page, request }) => {
  const { appId, kbId } = await seedPublishedApp(request);
  execFileSync('backend/.venv/bin/python', ['e2e/seed_data.py', 'logs', appId, kbId], { env: seedEnv });

  await loginAsAdmin(page);
  await page.getByRole('link', { name: '运营看板' }).click();
  await expect(page.getByRole('heading', { name: '运营看板', exact: true })).toBeVisible();
  await expect(page.getByTestId('stat-调用量')).toContainText('次提问');
  await expect(page.getByRole('img', { name: '每日调用量' })).toBeVisible();

  // 每一次提问：自己的日期和知识库，不替换看板上的图
  await page.getByRole('button', { name: '每一次提问' }).click();
  await expect(page).toHaveURL(/\/insights\/queries$/);
  await expect(page.getByRole('heading', { name: '每一次提问', exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: '问了什么' })).toBeVisible();
  await expect(page.getByRole('cell', { name: '出差补贴标准' })).toBeVisible();
  await page.getByLabel('按知识库筛选').click();
  await page.locator('.ant-select-dropdown:visible').getByText('员工制度库', { exact: true }).click();
  await expect(page.getByRole('cell', { name: '出差补贴标准' })).toBeVisible();
  await expect(page.getByTestId('stat-调用量')).toHaveCount(0);
  await page.getByRole('button', { name: '返回看板' }).click();
  await expect(page.getByRole('heading', { name: '运营看板', exact: true })).toBeVisible();
  await expect(page.getByTestId('stat-调用量')).toContainText('次提问');
  await expect(page.getByRole('img', { name: '每日调用量' })).toBeVisible();

  // 差评列表留在看板上，旁边可以去待处理台
  await expect(page.getByText('最新差评与转人工', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '去处理' }).click();
  await expect(page).toHaveURL(/\/insights\/handoffs$/);
  await expect(page.getByRole('heading', { name: '待处理台', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '返回看板' }).click();

  // 知识缺口：三次「年假怎么申请」合并成一行，并标出反复被问
  const row = page.locator('.ops-section', { hasText: '知识缺口' }).locator('tr.ant-table-row', { hasText: '年假怎么申请' });
  await expect(row).toContainText('反复被问');
  await row.getByRole('button', { name: '补充知识' }).click();
  await expect(page).toHaveURL(new RegExp(`/knowledge-bases/${kbId}\\?gap=`));
  await expect(page.getByText(/你想补充的问题/)).toBeVisible();

  // 对话日志里把点踩的对话加入评测集
  await page.goto(`/apps/${appId}/edit?tab=logs`);
  await page.getByText('出差补贴标准').first().click();
  await page.getByLabel('期望要点').fill('出差补贴每天一百元');
  await page.getByRole('button', { name: /^加入评测集$/ }).click();
  await expect(page.getByText(/已加入评测集/).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: '评测' }).click();
  await expect(page.getByRole('cell', { name: '出差补贴标准' }).first()).toBeVisible();
});
