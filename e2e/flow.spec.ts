import { expect, test, type Page } from '@playwright/test';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/** Chat Flow 画布（M6a）：搭流程、连线、变量、校验、撤销重做、保存、发布和版本对比。只在桌面视口执行。 */

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/overview$/);
}

/** 拖一根线：从某个节点的出口拖到另一个节点的入口。 */
async function connect(page: Page, from: string, to: string) {
  await page.locator('.flow-canvas').scrollIntoViewIfNeeded();
  const source = await page.locator(from).locator('.react-flow__handle-right').first().boundingBox();
  const target = await page.locator(to).locator('.react-flow__handle-left').first().boundingBox();
  expect(source && target).toBeTruthy();
  await page.mouse.move(source!.x + source!.width / 2, source!.y + source!.height / 2);
  await page.mouse.down();
  await page.mouse.move(target!.x + target!.width / 2, target!.y + target!.height / 2, { steps: 12 });
  await page.mouse.up();
}

async function pick(page: Page, label: string, option: string) {
  await page.getByLabel(label, { exact: true }).click();
  await page.locator('.ant-select-item-option', { hasText: option }).first().click();
}

test.use({ viewport: { width: 1440, height: 1100 } });

test.beforeEach(async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  await adminApiLogin(request);
  expect((await request.delete('/api/workspace?confirm=true')).ok()).toBeTruthy();
  const provider = await (
    await request.post('/api/providers', {
      data: { kind: 'custom', name: '假模型服务', baseUrl: 'http://127.0.0.1:9181/v1', apiKey: 'sk-mock-not-real' },
    })
  ).json();
  await request.post('/api/models', {
    data: { providerId: provider.id, displayName: '假对话模型', modelId: 'mock-chat', capability: 'llm', supportsTools: true },
  });
  await request.post('/api/knowledge-bases', { data: { name: '行业研究库', description: '', type: 'general' } });
});

test('Chat Flow：新建、搭流程、连线、变量、校验、撤销重做', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/apps');
  await page.getByRole('button', { name: /新建应用/ }).click();
  await page.getByRole('tab', { name: '空白应用' }).click();
  await page.getByText('Chat Flow', { exact: true }).last().click();
  await page.getByPlaceholder('例如：员工手册问答').fill('流程测试');
  await page.getByRole('button', { name: /创\s?建/ }).click();
  await expect(page).toHaveURL(/\/apps\/.+\/edit/);

  // 流程已经可以运行：不再有「尚未执行」提示，运行调试按钮可点
  await expect(page.getByTestId('flow-not-run')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '运行调试' })).toBeEnabled();
  await expect(page.getByTestId('flow-node-start')).toBeVisible();
  await expect(page.getByTestId('flow-node-end')).toBeVisible();

  // 刚建好：还没选知识库和模型，右侧用中文说清楚
  await expect(page.getByTestId('flow-status')).toContainText('2 处需要修改');
  await expect(page.getByTestId('flow-issue').filter({ hasText: '还没选知识库' })).toBeVisible();
  await expect(page.getByTestId('flow-issue').filter({ hasText: '还没选对话模型' })).toBeVisible();

  // 点问题 → 选中节点 → 用表单（下拉）修好，不需要写 JSON
  await page.getByTestId('flow-issue').filter({ hasText: '还没选知识库' }).click();
  await pick(page, '知识库', '行业研究库');
  await page.getByTestId('flow-node-llm').click();
  await pick(page, '对话模型', '假对话模型');
  await expect(page.getByTestId('flow-status')).toContainText('流程没有问题');

  // 从节点库拖一个「文本拼接」到画布空白处：孤立节点会被指出来
  await page.getByTestId('library-text_join').dragTo(page.locator('.flow-canvas'), { targetPosition: { x: 330, y: 110 } });
  await expect(page.getByTestId('flow-node-text_join')).toBeVisible();
  await page.getByTestId('flow-status').click();
  await expect(page.getByTestId('flow-issue').filter({ hasText: '是孤立的' })).toBeVisible();

  // 把它接进流程：AI 对话 → 文本拼接 → 指定回复
  await page.getByRole('button', { name: '适应画面' }).click();
  await page.waitForTimeout(500);
  await connect(page, '[data-testid="flow-node-llm"]', '[data-testid="flow-node-text_join"]');
  await expect(page.locator('.react-flow__edge')).toHaveCount(5);
  await connect(page, '[data-testid="flow-node-text_join"]', '[data-testid="flow-node-reply"]');
  await expect(page.locator('.react-flow__edge')).toHaveCount(6);
  await page.getByTestId('flow-status').click();
  await expect(page.getByTestId('flow-issue').filter({ hasText: '是孤立的' })).toHaveCount(0);

  // 变量用下拉选择，不用手写
  await page.getByTestId('flow-node-text_join').click();
  await page.getByRole('button', { name: '插入变量' }).click();
  await page.getByRole('menuitem', { name: '回答' }).click();
  await expect(page.getByLabel('拼接模板')).toHaveValue('{{AI 对话.回答}}');
  await expect(page.getByTestId('flow-status')).toContainText('流程没有问题');

  // 引用一个不存在的变量 → 中文报错
  await page.getByLabel('拼接模板').fill('{{没有这个节点.内容}}');
  await expect(page.getByTestId('flow-status')).toContainText('1 处需要修改');
  await expect(page.getByTestId('node-panel')).toContainText('没有叫「没有这个节点」的节点');
  await page.getByLabel('拼接模板').fill('{{AI 对话.回答}}');

  // 改名后别处的引用自动跟着改
  await page.getByTestId('flow-node-llm').click();
  await page.getByLabel('节点名称').fill('生成回答');
  await page.getByTestId('flow-node-text_join').click();
  await expect(page.getByLabel('拼接模板')).toHaveValue('{{生成回答.回答}}');
  await expect(page.getByTestId('flow-status')).toContainText('流程没有问题');

  // 绕圈会被拒绝
  await connect(page, '[data-testid="flow-node-reply"]', '[data-testid="flow-node-knowledge"]');
  await expect(page.getByText(/会让流程绕圈/)).toBeVisible();
  await expect(page.locator('.react-flow__edge')).toHaveCount(6);

  // 撤销 / 重做
  await page.getByTestId('flow-node-text_join').click();
  await page.getByRole('button', { name: '删除节点' }).click();
  await expect(page.getByTestId('flow-node-text_join')).toHaveCount(0);
  await page.getByRole('button', { name: '撤销' }).click();
  await expect(page.getByTestId('flow-node-text_join')).toHaveCount(1);
  await page.getByRole('button', { name: '重做' }).click();
  await expect(page.getByTestId('flow-node-text_join')).toHaveCount(0);
  await page.getByRole('button', { name: '撤销' }).click();

  // 自动整理不报错，节点仍然都在
  await page.getByRole('button', { name: '自动整理' }).click();
  await expect(page.getByTestId('flow-node-text_join')).toBeVisible();

  // 保存草稿，刷新后还在
  await page.getByRole('button', { name: /保\s?存/ }).click();
  await expect(page.getByText('已保存', { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('flow-node-text_join')).toBeVisible();
  await expect(page.getByTestId('flow-status')).toContainText('流程没有问题');
});

async function publish(page: Page, note: string) {
  await page.getByRole('button', { name: /发\s?布/ }).first().click();
  const dialog = page.getByRole('dialog', { name: '发布应用' });
  await dialog.getByLabel('版本说明').fill(note);
  await dialog.getByRole('button', { name: /^发\s?布$/ }).click();
}

test('Chat Flow：模板、发布拦截、发布、图对比和回滚', async ({ page, request }) => {
  const created = await (await request.post('/api/apps/from-template/flow-contract', { data: {} })).json();
  await loginAsAdmin(page);
  await page.goto(`/apps/${created.id}/edit`);
  await expect(page.getByTestId('flow-node-classify')).toBeVisible();
  await expect(page.getByTestId('flow-node-doc_parse')).toBeVisible();

  // 模板里还没选模型/知识库：发布被拦，并说明原因
  await publish(page, '第一版');
  await expect(page.getByText(/流程还有问题，修好后才能发布/)).toBeVisible();
  await page.getByRole('dialog', { name: '发布应用' }).getByRole('button', { name: /取\s?消/ }).click();

  // 用接口把模型和知识库填好（页面上要点十几次下拉，这里省事），刷新后可以发布
  const models = await (await request.get('/api/models')).json();
  const bases = await (await request.get('/api/knowledge-bases')).json();
  const { draft } = await (await request.get(`/api/apps/${created.id}/draft`)).json();
  for (const node of draft.flow.nodes) {
    if ('modelConfigId' in node.config) node.config.modelConfigId = models.find((m: { capability: string }) => m.capability === 'llm').id;
    if (node.type === 'knowledge') node.config.knowledgeBaseIds = [bases[0].id];
  }
  expect((await request.put(`/api/apps/${created.id}/draft`, { data: draft })).ok()).toBeTruthy();
  await page.reload();
  await expect(page.getByTestId('flow-status')).toContainText('流程没有问题');
  await publish(page, '第一版');
  await expect(page.getByText('已发布 v1')).toBeVisible();

  // 改一个节点的名字（引用自动跟着改）→ 保存 → 发布 v2
  await expect(page.getByRole('dialog', { name: '发布应用' })).toHaveCount(0);
  await page.getByRole('button', { name: '适应画面' }).click();
  await page.getByTestId('flow-node-doc_parse').click();
  await page.getByLabel('节点名称').fill('读取合同');
  await page.getByRole('button', { name: /保\s?存/ }).click();
  await expect(page.getByText('已保存', { exact: true }).first()).toBeVisible();
  await publish(page, '改名');
  await expect(page.getByText('已发布 v2')).toBeVisible();

  // 版本对比（图对比）：看得到哪个节点改了名、哪些引用跟着变了
  await page.getByRole('tab', { name: /版本/ }).click();
  await page.locator('.version-item', { hasText: 'v2' }).getByRole('button', { name: /对\s?比/ }).click();
  const compare = page.getByRole('dialog', { name: /v2 改了什么/ });
  await expect(compare.getByText('节点「读取合同」· 名称')).toBeVisible();
  await expect(compare.locator('.diff-changed').first()).toBeVisible();
  await compare.getByRole('button', { name: /关闭|Close/ }).first().click();

  // 回滚到 v1
  await page.locator('.version-item', { hasText: 'v1' }).getByRole('button', { name: /回滚到此版本/ }).click();
  await page.getByRole('button', { name: '确认回滚' }).click();
  await expect(page.getByText('线上版本已切回 v1')).toBeVisible();
});
