import { execFileSync } from 'node:child_process';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/** Chat Flow 运行（M6b）：画布整体调试（节点变色、停下来问人、刷新不丢）、单节点调试、对话页里的暂停与恢复、合同审校分支。只在桌面视口执行。 */

const seedEnv = { ...process.env, KNOWLEDGE_HUB_DATA: '.cache/e2e-data', PYTHONPATH: 'backend' };

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/overview$/);
}

/** 从内置模板建 Chat Flow，填好模型和知识库并发布，返回应用编号。 */
async function seedFlowApp(request: APIRequestContext, template: 'flow-report' | 'flow-contract', name: string) {
  const provider = await (
    await request.post('/api/providers', {
      data: { kind: 'custom', name: `假模型服务-${name}`, baseUrl: 'http://127.0.0.1:9181/v1', apiKey: 'sk-mock-not-real' },
    })
  ).json();
  const model = await (
    await request.post('/api/models', {
      data: { providerId: provider.id, displayName: `假对话模型-${name}`, modelId: 'mock-chat', capability: 'llm', supportsTools: true },
    })
  ).json();
  const embedding = await (
    await request.post('/api/models', {
      data: { providerId: provider.id, displayName: `假向量模型-${name}`, modelId: 'mock-embedding', capability: 'embedding', supportsTools: false },
    })
  ).json();
  const kb = await (await request.post('/api/knowledge-bases', { data: { name: `资料库-${name}`, description: '', type: 'general' } })).json();
  execFileSync('backend/.venv/bin/python', ['e2e/seed_data.py', 'kb', kb.id, embedding.id], { env: seedEnv });
  const app = await (await request.post(`/api/apps/from-template/${template}`, { data: { name } })).json();
  const { draft } = await (await request.get(`/api/apps/${app.id}/draft`)).json();
  for (const node of draft.flow.nodes) {
    if ('modelConfigId' in node.config) node.config.modelConfigId = model.id;
    if (node.type === 'knowledge') node.config.knowledgeBaseIds = [kb.id];
  }
  expect((await request.put(`/api/apps/${app.id}/draft`, { data: draft })).ok()).toBeTruthy();
  expect((await request.post(`/api/apps/${app.id}/publish`, { data: { note: '第一版' } })).ok()).toBeTruthy();
  return app.id as string;
}

test.use({ viewport: { width: 1440, height: 1100 } });

test.beforeEach(async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  await adminApiLogin(request);
  expect((await request.delete('/api/workspace?confirm=true')).ok()).toBeTruthy();
});

test('报告流程：画布整体调试，停下来问人，刷新不丢，重来一次后出报告', async ({ page, request }) => {
  const appId = await seedFlowApp(request, 'flow-report', '行业研究报告撰写');
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}/edit`);
  await expect(page.getByTestId('flow-editor')).toBeVisible();

  await page.getByTestId('flow-debug-toggle').click();
  await page.getByLabel('调试问题').fill('帮我写一份储能行业报告');
  await page.getByTestId('debug-start').click();

  // 流程停在「收集报告需求」：画布上这个节点标成「等你答复」，面板里出现填写卡片
  await expect(page.getByTestId('debug-status')).toHaveText('等你答复');
  await expect(page.getByTestId('flow-node-run-waiting')).toHaveCount(1);
  const card = page.getByRole('group', { name: '需要你填写' });
  await expect(card).toBeVisible();

  // 刷新页面，现场还在
  await page.reload();
  await expect(page.getByTestId('debug-panel')).toBeVisible();
  await expect(page.getByRole('group', { name: '需要你填写' })).toBeVisible();

  await page.getByRole('group', { name: '需要你填写' }).getByLabel('报告主题').fill('储能行业竞争格局');
  await page.getByRole('button', { name: /提\s?交/ }).click();

  // 大纲生成后停在「确认大纲」；前面的节点都变成「已完成」
  await expect(page.getByRole('group', { name: '需要你选择' })).toBeVisible();
  await expect(page.getByTestId('flow-node-run-done').first()).toBeVisible();
  await page.getByLabel('补充说明').fill('多写一章风险');
  await page.getByRole('button', { name: '修改后重新生成' }).click();
  await expect(page.getByText('第 2 轮')).toBeVisible();
  await expect(page.getByTestId('debug-run').getByText('多写一章风险', { exact: false }).first()).toBeVisible();

  await page.getByRole('button', { name: '确认，开始撰写' }).click();
  await expect(page.getByTestId('debug-status')).toHaveText('运行完成');
  await expect(page.getByTestId('debug-answer')).toContainText('演示正文');
  await expect(page.getByTestId('flow-node-run-failed')).toHaveCount(0);

  // 运行记录里能看到这次调试；点开能看每一步。回到调试运行后，这一次的结果还在。
  await page.getByRole('button', { name: '运行记录' }).click();
  await expect(page.getByTestId('run-records')).toContainText('帮我写一份储能行业报告');
  await page.getByRole('button', { name: /帮我写一份储能行业报告/ }).click();
  await expect(page.getByTestId('run-review')).toContainText('生成大纲');
  await page.getByRole('button', { name: '调试运行' }).click();
  await expect(page.getByTestId('debug-answer')).toContainText('演示正文');
});

test('单节点调试：只跑「撰写全文」，用假数据', async ({ page, request }) => {
  const appId = await seedFlowApp(request, 'flow-report', '行业研究报告撰写');
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}/edit`);
  await page.getByTestId('flow-node-llm').filter({ hasText: '撰写全文' }).click();
  await page.getByRole('button', { name: '只测这一步' }).click();
  await page.getByLabel('生成大纲.回答').fill('我的大纲');
  await page.getByLabel('检索行业研究库.引用内容').fill('我的资料');
  await page.getByTestId('node-debug-run').click();
  await expect(page.getByTestId('node-debug-result')).toContainText('运行成功');
  await expect(page.getByTestId('node-debug-result')).toContainText('输出');
  await expect(page.getByTestId('node-debug-result')).toContainText('演示正文');
});

test('对话页：Chat Flow 填表、选择、再出结果；刷新后还能接着答复', async ({ page, request }) => {
  const appId = await seedFlowApp(request, 'flow-report', '行业研究报告撰写');
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}`);
  // Chat Flow 不需要选知识库和模型
  await expect(page.getByLabel('选择应用模型')).toHaveCount(0);

  await page.getByLabel('输入问题').fill('写一份储能行业报告');
  await page.getByRole('button', { name: '发送' }).click();
  const form = page.getByRole('group', { name: '需要你填写' });
  await expect(form).toBeVisible();

  await page.reload();
  await page.getByText('写一份储能行业报告').first().click();
  await expect(page.getByRole('group', { name: '需要你填写' })).toBeVisible();

  await page.getByRole('group', { name: '需要你填写' }).getByLabel('报告主题').fill('储能行业竞争格局');
  await page.getByRole('button', { name: /提\s?交/ }).click();
  await expect(page.getByRole('group', { name: '需要你选择' })).toBeVisible();
  await page.getByRole('button', { name: '确认，开始撰写' }).click();
  await expect(page.getByText('演示正文').first()).toBeVisible();
  // 过程条里能看到每个节点
  await expect(page.getByLabel('回答过程').first()).toContainText('生成大纲');
});

test('合同风险审校：上传合同，分类后走采购分支，输出高风险报告', async ({ page, request }) => {
  const appId = await seedFlowApp(request, 'flow-contract', '合同风险审校');
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}`);
  await page.getByLabel('选择要上传的文件').setInputFiles({
    name: '采购合同.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('甲方：甲公司 乙方：乙公司 付款条款：先款后货，无违约金上限'),
  });
  await page.getByLabel('输入问题').fill('请审校这份合同');
  await page.getByRole('button', { name: '发送' }).click();
  await expect(page.getByText('高风险').first()).toBeVisible();
  await expect(page.getByLabel('回答过程').first()).toContainText('检索采购条款库');
});
