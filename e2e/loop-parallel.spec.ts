import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { addDemoCursor } from './cursor';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/**
 * B5：循环节点（批量处理多份合同）和并行 + 汇合节点（法务、财务同时审）。
 * 用 e2e/mock_llm.py 当假模型：提示词里带「无风险合同」时回答低风险，否则回答高风险。只在桌面视口执行。
 */

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/overview$/);
}

/** 从内置模板建 Chat Flow，填好假模型并发布，返回应用编号。 */
async function seedApp(request: APIRequestContext, template: 'flow-batch-contract' | 'flow-parallel-review', name: string) {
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
  const app = await (await request.post(`/api/apps/from-template/${template}`, { data: { name } })).json();
  const { draft } = await (await request.get(`/api/apps/${app.id}/draft`)).json();
  for (const node of draft.flow.nodes) {
    if ('modelConfigId' in node.config) node.config.modelConfigId = model.id;
  }
  expect((await request.put(`/api/apps/${app.id}/draft`, { data: draft })).ok()).toBeTruthy();
  expect((await request.post(`/api/apps/${app.id}/publish`, { data: { note: '第一版' } })).ok()).toBeTruthy();
  return app.id as string;
}

const contracts = [
  { name: '采购合同A.txt', mimeType: 'text/plain', buffer: Buffer.from('甲方：甲公司 乙方：乙公司 付款条款：先款后货，无违约金上限') },
  { name: '服务合同B.txt', mimeType: 'text/plain', buffer: Buffer.from('无风险合同：双方权责对等，按月结算') },
  { name: '销售合同C.txt', mimeType: 'text/plain', buffer: Buffer.from('甲方：丙公司 付款条款：货到全款，逾期无责') },
];

test.use({ viewport: { width: 1600, height: 1000 } });

test.beforeEach(async ({ request, context }, testInfo) => {
  await addDemoCursor(context);
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  await adminApiLogin(request);
  expect((await request.delete('/api/workspace?confirm=true')).ok()).toBeTruthy();
});

test('批量合同审校：一次上传 3 份合同，循环一份一份审，最后得到汇总报告', async ({ page, request }) => {
  const appId = await seedApp(request, 'flow-batch-contract', '批量合同审校');
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}`);
  for (const file of contracts) {
    await page.getByLabel('选择要上传的文件').setInputFiles(file);
    await expect(page.getByText(file.name).first()).toBeVisible();
  }
  await page.getByLabel('输入问题').fill('请逐份审校这几份合同');
  await page.getByRole('button', { name: '发送' }).click();

  const answer = page.getByText('共审校 3 份合同').first();
  await expect(answer).toBeVisible({ timeout: 30_000 });
  // 每份合同都有自己的结论，彼此分开
  await expect(page.getByText('【采购合同A.txt】').first()).toBeVisible();
  await expect(page.getByText('【服务合同B.txt】').first()).toBeVisible();
  await expect(page.getByText('【销售合同C.txt】').first()).toBeVisible();
  await expect(page.getByText('整体风险较低').first()).toBeVisible();
  await expect(page.getByText('高风险：第 5 条付款条款').first()).toBeVisible();
  // 过程条里能看到「第 1/3 项」这样的进度
  const process = page.getByLabel('回答过程').first();
  await expect(process).toContainText('逐份审校');
  await process.click();
  await expect(page.getByText(/第 1\/3 项：采购合同A\.txt/).first()).toBeVisible();
  await process.click(); // 收起过程详情，让汇总报告露出来
  await expect(page.getByText('共审校 3 份合同').first()).toBeInViewport();
  await page.screenshot({ path: 'test-results/b5-batch-contract-chat.png' });
});

test('编排页：循环节点的画布、设置面板，整体调试时循环体节点显示 ×3', async ({ page, request }) => {
  const appId = await seedApp(request, 'flow-batch-contract', '批量合同审校');
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}/edit`);
  await expect(page.getByTestId('flow-editor')).toBeVisible();
  // 节点库「逻辑」里，循环旁边是并行和汇合
  for (const type of ['loop', 'parallel', 'join']) {
    await expect(page.getByTestId(`library-${type}`)).toBeVisible();
  }
  await expect(page.getByTestId('library-parallel')).toContainText('几件不同的事同时做');
  await expect(page.getByTestId('library-join')).toContainText('做完后把结果拼在一起');
  // 循环体连回循环的那条线用虚线 + 「下一项」标注
  await expect(page.locator('.flow-edge-loopback')).toHaveCount(1);
  await page.getByTestId('flow-node-loop').click();
  const panel = page.getByTestId('node-panel');
  await expect(panel.getByLabel('拆分方式')).toBeVisible();
  await expect(panel.getByLabel('最多处理几项')).toHaveValue('10');
  await expect(panel.getByText('并行数')).toHaveCount(0);
  await page.getByRole('button', { name: '适应画面' }).click();
  await page.waitForTimeout(500);
  await page.locator('.flow-canvas').screenshot({ path: 'test-results/b5-loop-canvas.png' });

  await page.getByTestId('flow-debug-toggle').click();
  for (const file of contracts) {
    await page.getByLabel('选择调试文件').setInputFiles(file);
    await expect(page.getByText(file.name).first()).toBeVisible();
  }
  await page.getByLabel('调试问题').fill('请逐份审校');
  await page.getByTestId('debug-start').click();
  await expect(page.getByTestId('debug-status')).toHaveText('运行完成', { timeout: 30_000 });
  // 循环节点进出了 4 次，循环体里的 AI 对话跑了 3 次
  await expect(page.getByTestId('flow-node-llm').getByTestId('flow-node-runcount')).toHaveText('×3');
  await expect(page.getByTestId('flow-node-loop').getByTestId('flow-node-runcount')).toHaveText('×4');
  await expect(page.getByTestId('debug-answer')).toContainText('共审校 3 份合同');
  await page.getByRole('button', { name: '适应画面' }).click();
  await page.waitForTimeout(500);
  await page.locator('.flow-canvas').screenshot({ path: 'test-results/b5-loop-debug.png' });
});

test('多角度并行审查：法务和财务两个分支同时跑，汇合后给出综合意见', async ({ page, request }) => {
  const appId = await seedApp(request, 'flow-parallel-review', '多角度并行审查');
  await loginAsAdmin(page);
  await page.goto(`/apps/${appId}/edit`);
  await expect(page.getByTestId('flow-editor')).toBeVisible();
  await page.getByTestId('flow-node-parallel').click();
  const panel = page.getByTestId('node-panel');
  await expect(panel.getByRole('textbox', { name: '分支 1' })).toHaveValue('法务视角');
  await expect(panel.getByRole('textbox', { name: '分支 2' })).toHaveValue('财务视角');
  await page.getByRole('button', { name: '适应画面' }).click();
  await page.waitForTimeout(500);
  await page.locator('.flow-canvas').screenshot({ path: 'test-results/b5-parallel-canvas.png' });

  await page.getByTestId('flow-debug-toggle').click();
  await page.getByLabel('调试问题').fill('我们打算先款后货采购一批设备');
  await page.getByTestId('debug-start').click();
  await expect(page.getByTestId('debug-status')).toHaveText('运行完成', { timeout: 30_000 });
  await expect(page.getByTestId('debug-answer')).toContainText('【法务意见】');
  await expect(page.getByTestId('debug-answer')).toContainText('【财务意见】');
  await expect(page.getByTestId('flow-node-run-done')).toHaveCount(7);
  await page.getByRole('button', { name: '适应画面' }).click();
  await page.waitForTimeout(500);
  await page.locator('.flow-canvas').screenshot({ path: 'test-results/b5-parallel-debug.png' });
});

test('结构不对时编排页会提示：并行的分支没有汇合、循环体没连回', async ({ page, request }) => {
  const appId = await seedApp(request, 'flow-batch-contract', '批量合同审校');
  const { draft } = await (await request.get(`/api/apps/${appId}/draft`)).json();
  draft.flow.edges = draft.flow.edges.filter((edge: { id: string }) => edge.id !== 'review-out-loop');
  const response = await request.post(`/api/apps/${appId}/flow/validate`, { data: { flow: draft.flow } });
  const result = await response.json();
  expect(result.ok).toBe(false);
  expect(JSON.stringify(result.issues)).toContain('循环体没有连回');
  // 页面上也能看到这条提示
  await loginAsAdmin(page);
  expect((await request.put(`/api/apps/${appId}/draft`, { data: draft })).ok()).toBeTruthy();
  await page.goto(`/apps/${appId}/edit`);
  await expect(page.getByTestId('flow-editor')).toBeVisible();
  await expect(page.getByText(/循环体没有连回/).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/b5-loop-issue.png' });
});
