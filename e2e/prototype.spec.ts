import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import path from 'node:path';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

const STORAGE_KEY = 'enterprise-knowledge-hub-prototype-v1';
const fixturePath = path.resolve('e2e/fixtures/employee-handbook.md');

interface BrowserSignals {
  consoleErrors: string[];
  pageErrors: string[];
  requestFailures: string[];
}

function collectBrowserSignals(page: Page): BrowserSignals {
  const signals: BrowserSignals = {
    consoleErrors: [],
    pageErrors: [],
    requestFailures: [],
  };

  page.on('console', (message) => {
    if (message.type() === 'error') {
      signals.consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => signals.pageErrors.push(error.message));
  page.on('requestfailed', (request) => {
    signals.requestFailures.push(
      `${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`,
    );
  });

  return signals;
}

function expectCleanBrowserSignals(signals: BrowserSignals) {
  expect(signals.consoleErrors).toEqual([]);
  expect(signals.pageErrors).toEqual([]);
  expect(signals.requestFailures).toEqual([]);
}

/** 测试用的账号：密码都一样，部门在 beforeEach 里准备好。 */
const TEST_PASSWORD = 'Passw0rd!x';
const accounts = {
  admin: { account: 'admin', password: ADMIN_PASSWORD, home: /\/overview$/ },
  manager: { account: 'e2e-manager', password: TEST_PASSWORD, home: /\/overview$/ },
  developer: { account: 'e2e-dev', password: TEST_PASSWORD, home: /\/apps$/ },
  user: { account: 'e2e-user', password: TEST_PASSWORD, home: /\/workbench$/ },
} as const;
type Who = keyof typeof accounts;

/** 在登录页输入账号密码，和真人操作一样。 */
async function loginAs(page: Page, who: Who) {
  await page.goto('/login');
  await page.getByLabel('账号').fill(accounts[who].account);
  await page.getByLabel('密码').fill(accounts[who].password);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(accounts[who].home);
}

/** 用管理员身份准备测试数据（部门和账号），重复执行也没关系。 */
async function seedAccounts(request: APIRequestContext) {
  const departments: Array<{ id: string; name: string }> = await (await request.get('/api/departments')).json();
  const deptId = async (name: string) => {
    const found = departments.find((item) => item.name === name);
    if (found) {
      return found.id;
    }
    const created = await (await request.post('/api/departments', { data: { name } })).json();
    departments.push(created);
    return created.id as string;
  };
  const service = await deptId('客服部');
  await deptId('销售部');
  const users: Array<{ account: string }> = await (await request.get('/api/users')).json();
  const seeds = [
    { account: 'e2e-manager', name: '周管理', role: 'manager', deptId: service },
    { account: 'e2e-dev', name: '吴开发', role: 'developer', deptId: service },
    { account: 'e2e-user', name: '李小用', role: 'user', deptId: service },
  ];
  for (const seed of seeds) {
    if (!users.some((item) => item.account === seed.account)) {
      const response = await request.post('/api/users', { data: { ...seed, password: TEST_PASSWORD } });
      expect(response.ok()).toBeTruthy();
    }
  }
}

async function chooseVisibleOption(page: Page, label: string) {
  await page
    .locator('.ant-select-dropdown:visible')
    .getByText(label, { exact: true })
    .click();
}

async function createModel(
  page: Page,
  capability: 'LLM' | 'Embedding' | 'Rerank',
  displayName: string,
  modelId: string,
) {
  await page.evaluate(
    async (input) => {
      const headers = { 'Content-Type': 'application/json' };
      const providers = await fetch('/api/providers').then((response) => response.json());
      const response = await fetch('/api/models', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          providerId: providers[0].id,
          displayName: input.displayName,
          modelId: input.modelId,
          capability: input.capability.toLowerCase(),
          supportsVision: input.capability === 'LLM',
        }),
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
    },
    { capability, displayName, modelId },
  );
}

test.beforeEach(async ({ request }) => {
  await adminApiLogin(request);
  const response = await request.delete('/api/workspace?confirm=true');
  expect(response.ok()).toBeTruthy();
  await seedAccounts(request);
});

test('登录、退出和未登录拦截', async ({ page }) => {
  const signals = collectBrowserSignals(page);

  // 没登录直接打开内部页面，会被送去登录页
  await page.goto('/apps');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: '企业知识库中台', exact: true })).toBeVisible();
  // 登录页不再公开默认密码
  await expect(page.getByText('admin123')).toHaveCount(0);

  // 密码错了：给出中文提示，不进入系统
  await page.getByLabel('账号').fill('e2e-manager');
  await page.getByLabel('密码').fill('wrong-password');
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page.getByText('账号或密码不对', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  // 输对后回到原来想去的页面
  await page.getByLabel('密码').fill(TEST_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/apps$/);

  // 刷新后登录状态还在
  await page.reload();
  await expect(page).toHaveURL(/\/apps$/);

  // 退出登录后，内部页面又进不去了
  await page.getByRole('button', { name: '账号菜单' }).click();
  await page.getByText('退出登录', { exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);

  // 主动退出后换人登录，进入的是他自己的首页，而不是上一个人停留的页面
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await page.getByRole('button', { name: '账号菜单' }).click();
  await page.getByText('退出登录', { exact: true }).click();

  await page.goto('/knowledge-bases');
  await expect(page).toHaveURL(/\/login$/);

  // 登录页不再提供「选角色」，请求头伪造角色也不再有效
  const forged = await page.request.get('/api/knowledge-bases', { headers: { 'X-Role': 'admin' } });
  expect(forged.status()).toBe(401);

  expect(signals.pageErrors).toEqual([]);
});

test('四种角色看到的入口和能进的页面各不相同', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  const signals = collectBrowserSignals(page);
  const denied = page.getByText('当前账号无法访问此页面', { exact: true });
  const nav = page.locator('.primary-navigation');

  await loginAs(page, 'admin');
  await expect(page.getByRole('heading', { name: '系统概览', exact: true })).toBeVisible();
  for (const label of ['工作台', '知识库', '模型与 OCR', '运行日志', '成员与权限']) {
    await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible();
  }
  await page.goto('/models');
  await expect(page.getByRole('heading', { name: '模型与 OCR', exact: true })).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: '成员与权限', exact: true })).toBeVisible();

  // 知识库管理员：能管知识库，不能管模型和成员
  await page.context().clearCookies();
  await loginAs(page, 'manager');
  await expect(nav.getByRole('link', { name: '知识库', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: '成员与权限', exact: true })).toHaveCount(0);
  await page.goto('/models');
  await expect(denied).toBeVisible();
  await page.goto('/settings');
  await expect(denied).toBeVisible();

  // 应用开发者：能编排应用，不能进知识库管理
  await page.context().clearCookies();
  await loginAs(page, 'developer');
  await expect(page.getByRole('button', { name: '新建应用' })).toBeVisible();
  await page.goto('/knowledge-bases');
  await expect(denied).toBeVisible();

  // 业务使用者：登录后在工作台，只有使用类入口
  await page.context().clearCookies();
  await loginAs(page, 'user');
  await expect(page.getByRole('heading', { name: '工作台', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: '知识库', exact: true })).toHaveCount(0);
  await page.goto('/knowledge-bases');
  await expect(denied).toBeVisible();
  await page.goto('/apps/article/edit');
  await expect(denied).toBeVisible();
  await page.goto('/chat');
  await expect(page.getByRole('heading', { name: '在线对话', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '发送问题', exact: true })).toBeDisabled();

  expectCleanBrowserSignals(signals);
});

test('创建知识库并保存实际文件元数据', async ({ page }) => {
  const signals = collectBrowserSignals(page);
  const requestUrls: string[] = [];
  page.on('request', (request) => requestUrls.push(request.url()));

  await loginAs(page, 'manager');
  await page.goto('/knowledge-bases');
  await page.getByRole('button', { name: '创建知识库', exact: true }).first().click();

  const dialog = page.getByRole('dialog', { name: '创建知识库' });
  await dialog.getByLabel('知识库名称').fill('人力资源制度库');
  await dialog.getByLabel('知识库说明').fill('用于查询员工制度与申请流程');
  await dialog.getByRole('button', { name: '创建并继续', exact: true }).click();

  await expect(page).toHaveURL(/\/knowledge-bases\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name: '人力资源制度库', exact: true })).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles(fixturePath);
  await expect(page.getByText('employee-handbook.md', { exact: true })).toBeVisible();
  await expect(page.getByText('待构建', { exact: true }).last()).toBeVisible();
  await expect(page.getByText('1 个文件 · 0 个知识片段', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '开始构建', exact: true }).click();
  await expect(page.getByText('请先为知识库选择 Embedding 模型', { exact: true })).toBeVisible();

  const localData = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY);
  expect(localData).toBeNull();

  await page.reload();
  await expect(page.getByRole('heading', { name: '人力资源制度库', exact: true })).toBeVisible();
  await expect(page.getByText('employee-handbook.md', { exact: true })).toBeVisible();
  await expect(page.getByText('1 个文件 · 0 个知识片段', { exact: true })).toBeVisible();

  expect(
    requestUrls.every((url) => {
      const parsedUrl = new URL(url);
      return parsedUrl.hostname === '127.0.0.1' && parsedUrl.port === '4173';
    }),
  ).toBe(true);
  expect(signals.consoleErrors.filter((text) => !text.includes('400 (Bad Request)'))).toEqual([]);
  expect(signals.pageErrors).toEqual([]);
  expect(signals.requestFailures).toEqual([]);
});

test('导入向导可以逐文件设置切块并预览，预览不会写入知识库', async ({ page }) => {
  const signals = collectBrowserSignals(page);
  await loginAs(page, 'manager');
  await page.goto('/knowledge-bases');
  await page.getByRole('button', { name: '创建知识库', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: '创建知识库' });
  await dialog.getByLabel('知识库名称').fill('向导测试库');
  await dialog.getByRole('button', { name: '创建并继续', exact: true }).click();
  await expect(page).toHaveURL(/\/knowledge-bases\/[0-9a-f-]+$/);
  await page.locator('input[type="file"]').setInputFiles(fixturePath);
  await expect(page.getByText('employee-handbook.md', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: '导入向导', exact: true }).click();
  const wizard = page.getByRole('dialog', { name: '导入向导' });
  await expect(wizard.getByTestId('chunk-preview')).toBeVisible();

  // 默认沿用知识库设置：取消勾选后才能改，改成「按标题」后每个二级标题一块
  await wizard.getByLabel(/沿用知识库默认设置/).uncheck();
  await wizard.getByLabel('本文件切分方式').click();
  await chooseVisibleOption(page, '按标题');
  await expect(wizard.getByTestId('chunk-preview')).toContainText(/切出片段\s*2\s*个/);
  await expect(wizard.getByText('员工手册测试资料 > 年假申请')).toBeVisible();
  await wizard.getByRole('button', { name: /取\s?消/ }).click();

  // 预览只是试切，没有真的写入
  await expect(page.getByText('1 个文件 · 0 个知识片段', { exact: true })).toBeVisible();
  expectCleanBrowserSignals(signals);
});

test('运行日志只显示零值指标和真实空状态', async ({ page }) => {
  const signals = collectBrowserSignals(page);

  await loginAs(page, 'admin');
  await page.goto('/logs');

  await expect(page.getByText('日志页面只显示真实调用数据', { exact: true })).toBeVisible();
  await expect(page.getByText('对话和检索测试都会记在本机。没有调用时，指标保持为零。', { exact: true })).toBeVisible();
  await expect(page.getByText('暂无可视化数据', { exact: true })).toBeVisible();

  await page.getByRole('tab', { name: '查询明细', exact: true }).click();
  await expect(page.getByText('暂无查询记录', { exact: true })).toBeVisible();
  await expect(page.getByText('完成真实对话后，此处将显示 Token、耗时和调用过程。', { exact: true })).toBeVisible();

  expectCleanBrowserSignals(signals);
});

test('保存模型、云端 OCR 和知识库检索配置', async ({ page }) => {
  test.setTimeout(60_000);
  const signals = collectBrowserSignals(page);

  await loginAs(page, 'admin');
  await page.goto('/models');
  await expect(page.getByText('密钥只保存在本机服务中', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: '新增服务商', exact: true }).click();
  const providerDialog = page.getByRole('dialog', { name: '新增模型服务商' });
  await expect(providerDialog.getByLabel('显示名称')).toHaveValue('通义百炼');
  await providerDialog.getByLabel('API 密钥').fill('sk-test-not-real');
  await providerDialog.getByRole('button', { name: '保存配置', exact: true }).click();
  await expect(providerDialog).toBeHidden({ timeout: 15_000 });
  await expect(page.getByText('https://dashscope.aliyuncs.com/compatible-mode/v1', { exact: true })).toBeVisible();
  await expect(page.getByText(/已连通|连接失败/)).toBeVisible({ timeout: 15_000 });

  await page.getByRole('tab', { name: '模型配置', exact: true }).click();
  await page.getByRole('button', { name: '新增模型', exact: true }).click();
  const modelDialog = page.getByRole('dialog', { name: '新增模型' });
  await modelDialog.getByLabel('模型服务商').click();
  await chooseVisibleOption(page, '通义百炼');
  await expect(modelDialog.getByRole('combobox', { name: '模型', exact: true })).toBeVisible();
  await expect(modelDialog.getByLabel('显示名称')).toHaveCount(0);
  await expect(modelDialog.getByLabel('模型 ID')).toHaveCount(0);
  await modelDialog.getByRole('button', { name: '关闭' }).click();
  await expect(modelDialog).toBeHidden();

  await createModel(page, 'LLM', '企业对话模型', 'openai/gpt-4.1-mini');
  await createModel(page, 'Embedding', '企业向量模型', 'openai/text-embedding-3-large');
  await createModel(page, 'Rerank', '企业重排模型', 'cohere/rerank-3.5');
  await page.reload();
  await page.getByRole('tab', { name: '模型配置', exact: true }).click();
  await expect(page.getByText('企业对话模型', { exact: true })).toBeVisible();
  await expect(page.getByText('企业向量模型', { exact: true })).toBeVisible();
  await expect(page.getByText('企业重排模型', { exact: true })).toBeVisible();

  await page.getByRole('tab', { name: '视觉识别', exact: true }).click();
  await page.getByLabel('识别模型').click();
  await chooseVisibleOption(page, '企业对话模型');
  await page.getByRole('button', { name: '保存配置', exact: true }).click();
  await expect(page.getByRole('heading', { name: '已选择识别模型', exact: true })).toBeVisible();

  await page.goto('/knowledge-bases');
  await page.getByRole('button', { name: '创建知识库', exact: true }).first().click();
  const knowledgeDialog = page.getByRole('dialog', { name: '创建知识库' });
  await knowledgeDialog.getByLabel('知识库名称').fill('产品与服务知识库');
  await knowledgeDialog.getByLabel('知识库说明').fill('用于验证模型选择和检索参数');
  await knowledgeDialog.getByRole('button', { name: '创建并继续', exact: true }).click();

  await page.getByRole('tab', { name: '知识库设置', exact: true }).click();
  await page.getByLabel('Embedding 模型').click();
  await chooseVisibleOption(page, '企业向量模型');
  await page.getByLabel('分块大小（Token）').fill('800');
  await page.getByLabel('重叠长度（Token）').fill('120');
  await page.getByLabel('默认检索方式').click();
  await chooseVisibleOption(page, '混合检索');
  await page.getByLabel('候选片段数量').fill('12');
  await page.getByLabel('最低相关度').fill('0.45');
  await page.getByLabel('引用 Token 上限').fill('8192');
  await expect(page.getByLabel('问题优化')).toBeChecked();
  await expect(page.getByLabel('结果重排')).toBeChecked();
  await page.getByLabel('Rerank 模型').click();
  await chooseVisibleOption(page, '企业重排模型');
  await page.getByRole('button', { name: '保存配置', exact: true }).click();
  await expect(page.getByText('知识库配置已保存', { exact: true })).toBeVisible();

  const storedData = await page.evaluate(async () => {
    const [providers, models, vision, knowledgeBases] = await Promise.all([
      fetch('/api/providers').then((response) => response.json()),
      fetch('/api/models').then((response) => response.json()),
      fetch('/api/vision').then((response) => response.json()),
      fetch('/api/knowledge-bases').then((response) => response.json()),
    ]);
    return { providers, models, vision, knowledgeBases };
  });
  expect(storedData.providers).toHaveLength(1);
  expect(storedData.providers[0]).toMatchObject({
    kind: 'tongyi',
    name: '通义百炼',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    hasApiKey: true,
  });
  expect(JSON.stringify(storedData)).not.toContain('sk-test-not-real');
  expect(storedData.models.map((model: { capability: string }) => model.capability).sort()).toEqual([
    'embedding',
    'llm',
    'rerank',
  ]);
  const llmModel = storedData.models.find((model: { capability: string }) => model.capability === 'llm');
  expect(storedData.vision.modelConfigId).toBe(llmModel.id);

  const knowledgeBase = storedData.knowledgeBases[0];
  const embeddingModel = storedData.models.find(
    (model: { capability: string }) => model.capability === 'embedding',
  );
  const rerankModel = storedData.models.find(
    (model: { capability: string }) => model.capability === 'rerank',
  );
  expect(knowledgeBase.settings).toMatchObject({
    embeddingModelId: embeddingModel.id,
    rerankModelId: rerankModel.id,
    chunkSize: 800,
    chunkOverlap: 120,
    retrievalMode: 'hybrid',
    retrievalCount: 12,
    scoreThreshold: 0.45,
    maxContextTokens: 8192,
    queryOptimization: true,
    rerankEnabled: true,
  });

  const serializedData = JSON.stringify(storedData).toLocaleLowerCase();
  expect(serializedData).not.toContain('sk-test-not-real');
  const browserStorage = await page.evaluate(() => `${window.localStorage} ${window.sessionStorage}`);
  expect(browserStorage).not.toContain('sk-test-not-real');

  await page.reload();
  await expect(page.getByRole('tab', { name: '知识库设置', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByText('企业向量模型', { exact: true })).toBeVisible();
  await expect(page.getByText('企业重排模型', { exact: true })).toBeVisible();
  await expect(page.getByLabel('候选片段数量')).toHaveValue('12');
  await expect(page.getByLabel('最低相关度')).toHaveValue('0.45');
  await expect(page.getByLabel('引用 Token 上限')).toHaveValue('8192');

  expectCleanBrowserSignals(signals);
});

test('应用商店列出写作场景', async ({ page }) => {
  const signals = collectBrowserSignals(page);

  await loginAs(page, 'user');
  await page.goto('/apps');
  await expect(page.getByRole('heading', { name: '应用', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '写文章', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '写周报', exact: true })).toBeVisible();
  await page.getByRole('link', { name: /^使\s?用$/ }).first().click();
  await expect(page).toHaveURL(/\/apps\/article$/);
  await expect(page.getByLabel('文章主题')).toBeVisible();
  await expect(page.getByRole('button', { name: '开始生成' })).toBeDisabled();

  expectCleanBrowserSignals(signals);
});

test('管理员可以编排应用并看到调试预览', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  const signals = collectBrowserSignals(page);

  await loginAs(page, 'admin');
  await page.goto('/apps');
  await expect(page.getByRole('button', { name: '新建应用' })).toBeVisible();
  await page.getByRole('link', { name: /编\s?排/ }).first().click();
  await expect(page).toHaveURL(/\/apps\/[^/]+\/edit$/);
  await expect(page.getByText('调试预览', { exact: true })).toBeVisible();
  await expect(page.getByLabel('提示词', { exact: true })).not.toHaveValue('');
  await expect(page.getByRole('button', { name: /保\s?存/ })).toBeDisabled();

  expectCleanBrowserSignals(signals);
});

test('移动端导航可访问并且页面没有横向文档滚动', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', '仅在手机视口执行');
  const signals = collectBrowserSignals(page);

  await loginAs(page, 'admin');
  const navigationButton = page.getByRole('button', { name: '打开导航', exact: true });
  await expect(navigationButton).toBeVisible();
  await navigationButton.click();

  const drawer = page.getByRole('dialog', { name: '功能导航' });
  await expect(drawer.getByRole('link', { name: '系统概览', exact: true })).toBeVisible();
  await expect(drawer.getByRole('link', { name: '在线对话', exact: true })).toBeVisible();
  await expect(drawer.getByRole('link', { name: '应用', exact: true })).toBeVisible();
  await expect(drawer.getByRole('link', { name: '知识库', exact: true })).toBeVisible();
  await expect(drawer.getByRole('link', { name: '模型与 OCR', exact: true })).toBeVisible();
  await expect(drawer.getByRole('link', { name: '运行日志', exact: true })).toBeVisible();

  await drawer.getByRole('link', { name: '知识库', exact: true }).click();
  await expect(page).toHaveURL(/\/knowledge-bases$/);
  await expect(drawer).toBeHidden();

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  expect(hasHorizontalOverflow).toBe(false);
  expectCleanBrowserSignals(signals);
});

test('管理员在「成员与权限」里建部门、建成员，新成员能登录；使用者能改自己的密码', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  const signals = collectBrowserSignals(page);
  const suffix = Date.now().toString(36);
  const account = `new-${suffix}`;

  await loginAs(page, 'admin');
  await page.goto('/settings');
  await page.getByRole('tab', { name: /部门/ }).click();
  await page.getByRole('button', { name: /新建部门/ }).click();
  const deptDialog = page.getByRole('dialog', { name: '新建部门' });
  await deptDialog.getByLabel('部门名称').fill(`市场部${suffix}`);
  await deptDialog.getByRole('button', { name: /保\s?存/ }).click();
  await expect(page.getByRole('cell', { name: `市场部${suffix}`, exact: true })).toBeVisible();

  await page.getByRole('tab', { name: /成员/ }).click();
  await page.getByRole('button', { name: /新建成员/ }).click();
  const dialog = page.getByRole('dialog', { name: '新建成员' });
  await dialog.getByLabel('登录账号').fill(account);
  await dialog.getByLabel('姓名').fill('新同事');
  await dialog.getByLabel('初始密码').fill('short');
  await dialog.getByRole('button', { name: /保\s?存/ }).click();
  await expect(dialog.getByText('至少 8 位').first()).toBeVisible();
  await dialog.getByLabel('初始密码').fill('Welcome2026');
  await dialog.getByLabel('所在部门').click();
  await chooseVisibleOption(page, `市场部${suffix}`);
  await dialog.getByRole('button', { name: /保\s?存/ }).click();
  await expect(page.getByRole('cell', { name: account, exact: true })).toBeVisible();

  // 审计日志里能看到刚才的操作
  await page.getByRole('tab', { name: '审计日志' }).click();
  await expect(page.getByRole('cell', { name: '创建成员' }).first()).toBeVisible();

  // 新成员第一次登录：管理员默认勾选了「首次登录需改密码」，所以先被带到改密码页，改完才能用
  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByLabel('账号').fill(account);
  await page.getByLabel('密码').fill('Welcome2026');
  await page.getByRole('button', { name: /登\s?录/ }).click();
  const forceTitle = page.getByRole('heading', { name: '请先设置新密码', exact: true });
  await expect(forceTitle).toBeVisible();
  // 没改密码之前，直接打开别的页面和接口都进不去
  await page.goto('/apps');
  await expect(forceTitle).toBeVisible();
  expect((await page.request.get('/api/knowledge-bases')).status()).toBe(403);
  // 新密码和原密码一样会被拒绝
  await page.getByLabel('原密码').fill('Welcome2026');
  await page.getByLabel('新密码', { exact: true }).fill('Welcome2026');
  await page.getByLabel('再输一次新密码').fill('Welcome2026');
  await page.getByRole('button', { name: '设置新密码并进入' }).click();
  await expect(page.getByText('新密码不能和原密码一样')).toBeVisible();
  await page.getByLabel('新密码', { exact: true }).fill('Another2026');
  await page.getByLabel('再输一次新密码').fill('Another2026');
  await page.getByRole('button', { name: '设置新密码并进入' }).click();
  await expect(forceTitle).toHaveCount(0);

  // 业务使用者进工作台，显示自己的名字和部门；之后自己再主动改一次密码，用新密码重新登录
  await page.goto('/workbench');
  await expect(page.getByText(`市场部${suffix} · 点开一个应用就能开始用`)).toBeVisible();

  await page.getByRole('button', { name: '账号菜单' }).click();
  await page.getByText('修改密码', { exact: true }).click();
  const pwDialog = page.getByRole('dialog', { name: '修改密码' });
  await pwDialog.getByLabel('原密码').fill('Another2026');
  await pwDialog.getByLabel('新密码', { exact: true }).fill('Third2026x');
  await pwDialog.getByLabel('再输一次新密码').fill('Third2026x');
  await pwDialog.getByRole('button', { name: '确认修改' }).click();
  await expect(page.getByText('密码已修改', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: '账号菜单' }).click();
  await page.getByText('退出登录', { exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('账号', { exact: true }).fill(account);
  await page.getByLabel('密码').fill('Another2026');
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page.getByText('账号或密码不对', { exact: true })).toBeVisible();
  await page.getByLabel('密码').fill('Third2026x');
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/workbench$/);

  expect(signals.pageErrors).toEqual([]);
});

test('应用发布生成版本、对比差异并回滚', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  const signals = collectBrowserSignals(page);

  await loginAs(page, 'admin');
  await page.goto('/apps/article/edit');
  await page.getByRole('tab', { name: /版本/ }).click();
  await expect(page.getByText('线上版本', { exact: true })).toBeVisible();
  await expect(page.getByText('v1', { exact: true })).toBeVisible();

  // 改提示词 → 保存 → 发布 v2（必须写版本说明）
  await page.getByRole('tab', { name: '编排' }).click();
  const prompt = page.getByLabel('提示词', { exact: true });
  const original = await prompt.inputValue();
  await prompt.fill(`${original}\n（第二版：回答要更简短）`);
  await page.getByRole('button', { name: /发\s?布/ }).click();
  const dialog = page.getByRole('dialog', { name: '发布应用' });
  await dialog.getByRole('button', { name: /发\s?布/ }).click();
  await expect(dialog.getByText('请写一句这次改了什么')).toBeVisible();
  await dialog.getByLabel('版本说明').fill('让回答更简短');
  await dialog.getByRole('button', { name: /发\s?布/ }).click();
  await expect(page.getByText('已发布 v2，使用者现在用的就是它')).toBeVisible();

  await page.getByRole('tab', { name: /版本/ }).click();
  await expect(page.getByText('让回答更简短', { exact: true })).toBeVisible();
  await expect(page.locator('.version-item-live')).toContainText('v2');

  // 对比 v2 和 v1：能看到提示词变了
  await page.locator('.version-item').filter({ hasText: 'v2' }).getByRole('button', { name: /对\s?比/ }).click();
  const diff = page.getByRole('dialog', { name: /改了什么/ });
  await expect(diff.getByText('提示词', { exact: true })).toBeVisible();
  await diff.getByRole('button', { name: /关闭|Close/ }).first().click();

  // 回滚到 v1：线上版本切回 v1，草稿保持第二版
  await page.locator('.version-item').filter({ hasText: 'v1' }).getByRole('button', { name: '回滚到此版本' }).click();
  await page.getByRole('button', { name: '确认回滚' }).click();
  await expect(page.getByText('线上版本已切回 v1')).toBeVisible();
  await expect(page.locator('.version-item-live')).toContainText('v1');
  await page.getByRole('tab', { name: '编排' }).click();
  await expect(page.getByLabel('提示词', { exact: true })).toHaveValue(/第二版：回答要更简短/);

  // 对话日志标签：还没有人用过，显示空状态
  await page.getByRole('tab', { name: '对话日志' }).click();
  await expect(page.getByText('这个范围内还没有对话记录')).toBeVisible();

  expectCleanBrowserSignals(signals);
});

test('版本页可以把线上版本从工作台撤下，旧版本和回滚还在', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  const signals = collectBrowserSignals(page);

  const created = await (await request.post('/api/apps', { data: { name: '撤下演示', scene: 'office' } })).json();
  expect((await request.post(`/api/apps/${created.id}/publish`, { data: { note: '第一版说明' } })).ok()).toBeTruthy();
  const { draft } = await (await request.get(`/api/apps/${created.id}/draft`)).json();
  draft.prompt = '第二版提示词';
  expect((await request.put(`/api/apps/${created.id}/draft`, { data: draft })).ok()).toBeTruthy();
  expect((await request.post(`/api/apps/${created.id}/publish`, { data: { note: '第二版说明' } })).ok()).toBeTruthy();
  const link = await (await request.post(`/api/apps/${created.id}/share-links`, { data: { name: '对外试用' } })).json();

  await loginAs(page, 'admin');
  await page.goto(`/apps/${created.id}/edit?tab=versions`);
  await expect(page.getByRole('button', { name: /发\s?布/ })).toBeVisible();
  await expect(page.getByRole('button', { name: '下线', exact: true })).toHaveCount(0);

  const live = page.locator('.version-item-live');
  await expect(live).toContainText('v2');
  await expect(live.getByText('线上版本', { exact: true })).toBeVisible();
  await expect(live.getByRole('button', { name: '从工作台撤下' })).toBeVisible();
  await expect(live.getByRole('button', { name: '回滚到此版本' })).toHaveCount(0);
  const older = page.locator('.version-item').filter({ hasText: '第一版说明' });
  await expect(older.getByRole('button', { name: /对\s?比/ })).toBeVisible();
  await expect(older.getByRole('button', { name: '回滚到此版本' })).toBeVisible();
  await expect(older.getByRole('button', { name: '从工作台撤下' })).toHaveCount(0);

  // 取消不会撤下
  await live.getByRole('button', { name: '从工作台撤下' }).click();
  await page.getByRole('button', { name: /取\s?消/ }).click();
  await expect(live).toContainText('v2');

  await live.getByRole('button', { name: '从工作台撤下' }).click();
  await page.getByRole('button', { name: '确认撤下' }).click();
  await expect(page.getByText('已从工作台撤下。版本都还在，重新发布后大家才能再用。')).toBeVisible();
  await expect(page.getByText('应用已从工作台撤下，现在是未发布')).toBeVisible();
  await expect(page.locator('.editor-status').getByText('草稿', { exact: true })).toBeVisible();
  await expect(page.locator('.editor-status').getByText(/线上 v/)).toHaveCount(0);
  await expect(page.getByText('第一版说明', { exact: true })).toBeVisible();
  await expect(page.getByText('第二版说明', { exact: true })).toBeVisible();
  await expect(page.getByText('线上版本', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '从工作台撤下' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '回滚到此版本' })).toHaveCount(0);

  const offline = await request.get(`/api/share/${link.token}`);
  expect(offline.status()).toBe(410);
  expect((await offline.json()).detail).toContain('下线');
  const board = await (await request.get('/api/workbench')).json();
  expect(board.apps.map((item: { name: string }) => item.name)).not.toContain('撤下演示');

  await page.context().clearCookies();
  await loginAs(page, 'user');
  await expect(page.getByRole('link', { name: '打开应用 撤下演示' })).toHaveCount(0);

  // 重新发布记成新版本；回滚仍在旧版本上，不会变成撤下
  await page.context().clearCookies();
  await loginAs(page, 'admin');
  await page.goto(`/apps/${created.id}/edit?tab=versions`);
  await page.getByRole('button', { name: /发\s?布/ }).click();
  const dialog = page.getByRole('dialog', { name: '发布应用' });
  await dialog.getByLabel('版本说明').fill('重新给大家用');
  await dialog.getByRole('button', { name: /发\s?布/ }).click();
  await expect(page.getByText('已发布 v3，使用者现在用的就是它')).toBeVisible();
  await page.getByRole('tab', { name: /版本/ }).click();
  await expect(page.locator('.version-item-live')).toContainText('v3');
  await expect(page.locator('.version-item-live').getByRole('button', { name: '从工作台撤下' })).toBeVisible();
  await expect(page.locator('.version-item').filter({ hasText: '第一版说明' }).getByRole('button', { name: '回滚到此版本' })).toBeVisible();
  await expect(page.locator('.version-item').filter({ hasText: '第二版说明' }).getByRole('button', { name: '回滚到此版本' })).toBeVisible();

  expectCleanBrowserSignals(signals);
});

test('可见范围让应用只出现在被授权人的工作台，并能收藏', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  const signals = collectBrowserSignals(page);

  // 管理员：把「写周报」只开放给销售部（先移除默认的「全员」）
  await loginAs(page, 'admin');
  await page.goto('/apps/weekly-report/edit');
  const card = page.locator('.ant-card').filter({ hasText: '可见范围' }).last();
  await card.getByRole('button', { name: '移除全员' }).click();
  await card.getByLabel('添加：全员 / 部门 / 某个成员').click();
  await chooseVisibleOption(page, '销售部');
  await card.getByRole('button', { name: '更新可见范围' }).click();
  await expect(page.getByText('可见范围已保存')).toBeVisible();

  // 客服部的使用者：工作台里没有「写周报」，只有「写文章」
  await page.context().clearCookies();
  await loginAs(page, 'user');
  const board = page.getByRole('link', { name: /打开应用/ });
  await expect(page.getByRole('link', { name: '打开应用 写文章' })).toBeVisible();
  await expect(page.getByRole('link', { name: '打开应用 写周报' })).toHaveCount(0);
  await expect(board).toHaveCount(1);
  // 直接输入地址也打不开（后端同样拦截）
  const direct = await page.request.get('/api/apps/weekly-report');
  expect(direct.status()).toBe(403);

  // 收藏「写文章」后出现在「我的收藏」，打开后「最近使用」里记录得到入口
  await page.getByRole('button', { name: '收藏 写文章' }).click();
  await expect(page.getByRole('heading', { name: '我的收藏' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: '取消收藏 写文章' }).first()).toBeVisible();

  expectCleanBrowserSignals(signals);
});
