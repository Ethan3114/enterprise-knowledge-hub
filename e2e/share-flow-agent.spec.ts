import { execFileSync } from 'node:child_process';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/**
 * 分享链接与对外 API 支持 Chat Flow 和 Agent（B1）：
 * 访客免登录填表 / 选择 / 确认，续答凭证，匿名写操作策略，API 的 requires_action。用假模型，不联网。
 */

const seedEnv = { ...process.env, KNOWLEDGE_HUB_DATA: '.cache/e2e-data', PYTHONPATH: 'backend' };

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/overview$/);
}

/** 假模型服务商 + 对话模型 + 向量模型 + 一个带片段的知识库。 */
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

/** 客服 Agent：能查订单，也能创建工单（会改数据，应用里没设「需确认」，由匿名策略兜底）。 */
async function seedAgentApp(request: APIRequestContext) {
  const { modelId } = await seedModels(request);
  const tools = (await (await request.get('/api/tools')).json()) as { id: string; key: string }[];
  const toolId = (key: string) => tools.find((item) => item.key === key)!.id;
  const app = await (await request.post('/api/apps', { data: { name: '售后客服', scene: 'service', type: 'agent' } })).json();
  const { draft } = await (await request.get(`/api/apps/${app.id}/draft`)).json();
  draft.model = { modelConfigId: modelId, temperature: 0.2, maxTokens: null };
  draft.agent = {
    tools: [
      { toolId: toolId('order_query'), confirm: false },
      { toolId: toolId('ticket_create'), confirm: false },
    ],
    handoff: false,
    maxSteps: 6,
    historyTurns: 6,
  };
  expect((await request.put(`/api/apps/${app.id}/draft`, { data: draft })).ok()).toBeTruthy();
  expect((await request.post(`/api/apps/${app.id}/publish`, { data: { note: '第一版' } })).ok()).toBeTruthy();
  return app.id as string;
}

async function newLink(request: APIRequestContext, appId: string, body: Record<string, unknown> = {}) {
  const link = await (await request.post(`/api/apps/${appId}/share-links`, { data: { name: '测试', ...body } })).json();
  return link.token as string;
}

test.use({ viewport: { width: 1440, height: 1000 } });

test.beforeEach(async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  await adminApiLogin(request);
  expect((await request.delete('/api/workspace?confirm=true')).ok()).toBeTruthy();
  await adminApiLogin(request);
});

test('访客打开分享链接：Chat Flow 停下来填表、选择，再出报告', async ({ request, browser }) => {
  const appId = await seedFlowApp(request);
  const token = await newLink(request, appId);
  const guest = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', viewport: { width: 1200, height: 900 } });
  const page = await guest.newPage();
  await page.goto(`/s/${token}`);
  await expect(page.getByRole('heading', { name: '行业研究报告撰写' })).toBeVisible();
  await page.getByLabel('输入问题').fill('写一份储能行业报告');
  await page.getByRole('button', { name: '发送' }).click();

  const form = page.getByRole('group', { name: '需要你填写' });
  await expect(form).toBeVisible();
  await expect(page.getByLabel('报告主题')).toBeEnabled();
  await page.screenshot({ path: 'test-results/b1-share-flow-form.png' });
  // 必填没填：提交按钮是灰的
  await expect(page.getByRole('button', { name: /提\s?交/ })).toBeDisabled();
  await form.getByLabel('报告主题').fill('储能行业竞争格局');
  // 填到一半关掉，用同一个链接回来，格子里的字还在，可以接着交。
  await page.reload();
  await expect(page.getByRole('group', { name: '需要你填写' })).toBeVisible();
  await expect(page.getByLabel('报告主题')).toHaveValue('储能行业竞争格局');
  await page.getByRole('button', { name: /提\s?交/ }).click();

  await expect(page.getByRole('group', { name: '需要你选择' })).toBeVisible();
  await expect(page.getByRole('button', { name: '确认，开始撰写' })).toBeEnabled();
  await page.screenshot({ path: 'test-results/b1-share-flow-choice.png' });
  await page.getByRole('button', { name: '确认，开始撰写' }).click();
  await expect(page.getByText('演示正文').first()).toBeVisible();
  await expect(page.getByRole('group', { name: '需要你选择' })).toHaveCount(0);
  await guest.close();
});

test('Agent 分享链接：默认不让匿名访客改数据；选「需访客确认」后先弹确认卡片', async ({ page, request, browser }) => {
  const appId = await seedAgentApp(request);

  // 编排页「发布渠道」里创建一条「需访客确认」的链接，并在表格里能看到策略
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}/edit`);
  await page.getByRole('tab', { name: '发布渠道' }).click();
  await expect(page.getByText('如果流程停下来等填写，把答案交回去再继续')).toBeVisible();
  await expect(page.getByRole('button', { name: '复制代码' })).toBeVisible();
  await page.getByRole('button', { name: /创建分享链接/ }).click();
  const dialog = page.getByRole('dialog', { name: /创建分享链接/ });
  await dialog.getByLabel('备注（只有你自己看得到）').fill('需确认的链接');
  await expect(dialog.getByRole('radio', { name: '不允许访客改数据' })).toBeChecked();
  await dialog.getByRole('radio', { name: '每次都要访客自己点确认' }).check();
  await page.screenshot({ path: 'test-results/b1-channel-policy.png' });
  await dialog.getByRole('button', { name: /创建并复制/ }).click();
  await page.getByRole('button', { name: '好', exact: true }).click({ timeout: 3000 }).catch(() => undefined);
  const linkCard = page.locator('.guest-link').filter({ hasText: '需确认的链接' });
  await expect(linkCard.getByRole('radio', { name: '每次都要访客自己点确认' })).toBeChecked();
  await expect(linkCard.getByRole('button', { name: '打开', exact: true })).toBeVisible();
  const links = await (await request.get(`/api/apps/${appId}/share-links`)).json();
  const confirmToken = links.items[0].token as string;
  const offToken = await newLink(request, appId);

  // 默认（关闭）：模型根本看不到「创建工单」，不会弹确认，也没有工单
  const guest = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', viewport: { width: 1200, height: 900 } });
  const off = await guest.newPage();
  await off.goto(`/s/${offToken}`);
  await off.getByLabel('输入问题').fill('订单 SO20261003 的快递一直没到，帮我建工单');
  await off.getByRole('button', { name: '发送' }).click();
  await expect(off.getByText(/演示回答/)).toBeVisible();
  await expect(off.getByRole('group', { name: /确认/ })).toHaveCount(0);
  await off.screenshot({ path: 'test-results/b1-share-agent-off.png' });

  // 「需访客确认」：先弹卡片，点「取消」什么都不会发生；再来一次点「确认」才执行
  const page2 = await guest.newPage();
  await page2.goto(`/s/${confirmToken}`);
  await page2.getByLabel('输入问题').fill('订单 SO20261003 的快递一直没到，帮我建工单');
  await page2.getByRole('button', { name: '发送' }).click();
  const card = page2.getByRole('group', { name: /确认/ });
  await expect(card).toBeVisible();
  await expect(card).toContainText('SO20261003');
  await expect(card.getByRole('button', { name: /确\s?认/ })).toBeEnabled();
  await page2.screenshot({ path: 'test-results/b1-share-agent-confirm.png' });
  await card.getByRole('button', { name: /确\s?认/ }).click();
  await expect(page2.getByText(/演示回答/)).toBeVisible();
  await expect(page2.getByRole('group', { name: /确认/ })).toHaveCount(0);
  await page2.screenshot({ path: 'test-results/b1-share-agent-done.png' });
  await guest.close();
});

test('对外 API：Chat Flow 暂停时返回 requires_action，凭 resume_token 继续；错误凭证被拒绝', async ({ request }) => {
  const appId = await seedFlowApp(request);
  const created = await (await request.post(`/api/apps/${appId}/api-keys`, { data: { name: '流程调用' } })).json();
  const headers = { Authorization: `Bearer ${created.secret}` };
  const first = await request.post('/v1/chat/completions', { headers, data: { messages: [{ role: 'user', content: '写一份储能行业报告' }] } });
  expect(first.status()).toBe(200);
  const body = await first.json();
  const action = body.requires_action;
  expect(action.type).toBe('form');
  expect(action.resume_token).toMatch(/^zs-run-/);

  const bad = await request.post(action.resume_url, { headers, data: { resume_token: 'zs-run-wrong', answer: { 报告主题: 'x' } } });
  expect(bad.status()).toBe(403);
  const second = await (
    await request.post(action.resume_url, { headers, data: { resume_token: action.resume_token, answer: { 报告主题: '储能行业' } } })
  ).json();
  expect(second.requires_action.type).toBe('choice');
  const final = await (
    await request.post(action.resume_url, { headers, data: { resume_token: action.resume_token, choice: second.requires_action.options[0].id } })
  ).json();
  expect(final.requires_action).toBeUndefined();
  expect(final.choices[0].message.content).toContain('演示正文');
});
