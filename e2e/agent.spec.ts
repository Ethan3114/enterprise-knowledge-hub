import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/** 工具库与 Agent 的端到端测试。用 e2e/mock_llm.py 当「假模型」，所以不需要联网，也不花钱。 */

const SECRET_VALUE = 'super-secret-value-12345';

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/overview$/);
}

/** 用 API 准备一个指向假模型的服务商和对话模型。 */
async function seedFakeModel(request: APIRequestContext) {
  const provider = await (
    await request.post('/api/providers', {
      data: { kind: 'custom', name: '假模型服务', baseUrl: 'http://127.0.0.1:9181/v1', apiKey: 'sk-mock-not-real' },
    })
  ).json();
  const response = await request.post('/api/models', {
    data: { providerId: provider.id, displayName: '假对话模型', modelId: 'mock-chat', capability: 'llm', supportsTools: true },
  });
  expect(response.ok()).toBeTruthy();
}

test.beforeEach(async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  await adminApiLogin(request);
  expect((await request.delete('/api/workspace?confirm=true')).ok()).toBeTruthy();
});

test('工具库：建 HTTP 工具并测试，内网地址被拦截，密钥只进不出', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/tools');
  await expect(page.getByRole('heading', { name: '工具', exact: true })).toBeVisible();
  await expect(page.getByLabel('工具 订单查询')).toBeVisible();
  await expect(page.getByLabel('工具 创建售后工单')).toBeVisible();

  // 密钥库：从标题旁的按钮进去。保存、更换之后，页面和接口都看不到原文
  const rotated = 'rotated-secret-value-67890';
  await page.getByRole('button', { name: /密钥库/ }).click();
  const vault = page.getByRole('dialog', { name: '密钥库' });
  await expect(vault.getByRole('columnheader', { name: '名称' })).toBeVisible();
  await expect(vault.getByRole('columnheader', { name: '用途' })).toBeVisible();
  await expect(vault.getByRole('columnheader', { name: '更新时间' })).toBeVisible();
  await expect(vault.getByRole('columnheader', { name: '备注' })).toHaveCount(0);
  await vault.getByRole('button', { name: /新增密钥/ }).click();
  const secretDialog = page.getByRole('dialog', { name: '新增密钥' });
  await secretDialog.getByLabel('名称').fill('天气接口令牌');
  await secretDialog.getByLabel('密钥的值').fill(SECRET_VALUE);
  await secretDialog.getByRole('button', { name: /保\s?存/ }).click();
  await expect(secretDialog).toBeHidden();
  await expect(vault.getByRole('cell', { name: '天气接口令牌', exact: true })).toBeVisible();
  expect(await page.content()).not.toContain(SECRET_VALUE);
  expect(JSON.stringify(await (await page.request.get('/api/secrets')).json())).not.toContain(SECRET_VALUE);

  await vault.getByRole('button', { name: '更换密钥 天气接口令牌' }).click();
  const editDialog = page.getByRole('dialog', { name: '更换密钥' });
  await editDialog.getByLabel('新的钥匙（不换就留空）').fill(rotated);
  await editDialog.getByRole('button', { name: /保\s?存/ }).click();
  await expect(editDialog).toBeHidden();
  await expect(page.getByText('已保存').last()).toBeVisible();
  expect(await page.content()).not.toContain(rotated);
  expect(await page.content()).not.toContain(SECRET_VALUE);

  // 有工具正在用这把钥匙时，删除前要再问一次，并说明那些工具会失效
  const listed = (await (await page.request.get('/api/secrets')).json()) as Array<{ id: string; name: string }>;
  const secretId = listed.find((item) => item.name === '天气接口令牌')?.id;
  const using = await page.request.post('/api/tools', {
    data: {
      name: '依赖钥匙',
      description: '用来确认删除前提示',
      method: 'GET',
      url: 'https://example.com/demo',
      headers: [],
      body: '',
      auth: { type: 'bearer', headerName: 'Authorization', secretId },
      parameters: [],
      timeoutSec: 10,
      retries: 0,
      sideEffect: false,
    },
  });
  expect(using.ok()).toBeTruthy();
  const usingId = (await using.json()).id as string;
  await vault.getByRole('button', { name: '关闭' }).click();
  await page.getByRole('button', { name: /密钥库/ }).click();
  await page.getByRole('button', { name: '删除密钥 天气接口令牌' }).click();
  const blocked = page.getByRole('dialog', { name: /删除密钥/ });
  await expect(blocked).toContainText('依赖钥匙');
  await expect(blocked).toContainText('会跟着失效');
  await blocked.getByRole('button', { name: /确认删除/ }).click();
  await expect(page.getByText(/请先改掉/)).toBeVisible();
  await expect(page.getByRole('cell', { name: '天气接口令牌', exact: true })).toBeVisible();
  expect(await page.content()).not.toContain(rotated);

  expect((await page.request.delete(`/api/tools/${usingId}`)).ok()).toBeTruthy();
  await page.getByRole('dialog', { name: '密钥库' }).getByRole('button', { name: '关闭' }).click();
  await page.getByRole('button', { name: /密钥库/ }).click();
  await page.getByRole('button', { name: '删除密钥 天气接口令牌' }).click();
  const confirmDelete = page.getByRole('dialog', { name: /删除密钥/ });
  await expect(confirmDelete).toContainText('删除后无法恢复');
  await confirmDelete.getByRole('button', { name: /确认删除/ }).click();
  await expect(page.getByText('已删除')).toBeVisible();
  await expect(page.getByRole('cell', { name: '天气接口令牌', exact: true })).toHaveCount(0);
  await page.getByRole('dialog', { name: '密钥库' }).getByRole('button', { name: '关闭' }).click();

  // 新建 HTTP 工具，指向假模型进程里模拟的天气接口，并在弹窗里直接测试
  await page.getByRole('button', { name: /新建 HTTP 工具/ }).click();
  const dialog = page.getByRole('dialog', { name: '新建 HTTP 工具' });
  await dialog.getByText('鉴权、请求头和高级设置').click();
  await dialog.getByLabel('鉴权方式').click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option-content', { hasText: 'Bearer Token（从密钥库读取）' }).click();
  await dialog.getByRole('button', { name: '管理密钥' }).click();
  await expect(page.getByRole('dialog', { name: '密钥库' })).toBeVisible();
  await page.getByRole('dialog', { name: '密钥库' }).getByRole('button', { name: '关闭' }).click();
  await dialog.getByLabel('鉴权方式').click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option-content', { hasText: '无需鉴权' }).click();
  await expect(dialog.getByLabel('工具名称')).toBeVisible();
  await dialog.getByLabel('工具名称').fill('查天气');
  await dialog.getByLabel('工具说明').fill('根据城市名查询当天天气');
  await dialog.getByLabel('请求网址').fill('http://127.0.0.1:9181/demo/weather/{{city}}');
  await dialog.getByRole('button', { name: '添加参数' }).click();
  await dialog.getByLabel('参数名').fill('city');
  await dialog.getByLabel('参数说明').fill('城市名');
  await dialog.getByLabel('测试参数 city').fill('北京');
  await dialog.getByRole('button', { name: '发送测试请求' }).click();
  await expect(dialog.getByText(/调用成功/)).toBeVisible();
  await expect(dialog.getByLabel('测试结果')).toContainText('temperature');

  // 没在白名单里的本机地址会被拦截，并给出中文说明
  await dialog.getByLabel('请求网址').fill('http://127.0.0.1:8000/api/health');
  await dialog.getByRole('button', { name: '发送测试请求' }).click();
  await expect(dialog.getByText(/不能访问内网或本机地址/)).toBeVisible();
  await dialog.getByLabel('请求网址').fill('http://127.0.0.1:9181/demo/weather/{{city}}');

  await dialog.getByRole('button', { name: /保\s?存/ }).click();
  await expect(page.getByLabel('工具 查天气')).toBeVisible();
});

test('智能客服 Agent：从模板创建，对话里调用工具，确认后建工单，并能转人工', async ({ page, request }) => {
  await seedFakeModel(request);
  await loginAsAdmin(page);

  // 从业务模板创建
  await page.goto('/apps');
  await page.getByRole('button', { name: '新建应用' }).click();
  await page.getByRole('button', { name: /智能客服 Agent/ }).click();
  await expect(page).toHaveURL(/\/apps\/[^/]+\/edit$/);
  await expect(page.getByRole('heading', { name: '编排 Agent', exact: true })).toBeVisible();

  // 编排页：工具、转人工、最大步数都按模板配好；选上模型
  await expect(page.getByText('创建售后工单', { exact: true }).first()).toBeVisible();
  await expect(page.getByLabel('允许转人工')).toBeChecked();
  await expect(page.getByLabel('最大步数')).toHaveValue('6');
  await page.getByLabel('对话模型').click();
  await page.locator('.ant-select-dropdown:visible').getByText('假对话模型', { exact: true }).click();

  // 调试预览：问订单，过程条里能看到调用了「订单查询」
  const preview = page.locator('.editor-preview');
  await preview.getByLabel('输入问题').fill('帮我查一下订单 SO20261001 到哪了');
  await preview.getByRole('button', { name: '发送' }).click();
  await expect(preview.getByText(/演示回答/)).toBeVisible();
  await preview.getByLabel('回答过程').getByRole('button').click();
  await expect(preview.getByText(/参数\s+order_no：SO20261001/)).toBeVisible();

  // 保存并发布
  await page.getByRole('button', { name: /保\s?存/ }).first().click();
  await expect(page.getByText('已保存', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /发\s?布/ }).first().click();
  const publish = page.getByRole('dialog', { name: '发布应用' });
  await publish.getByLabel('版本说明').fill('首次发布');
  await publish.getByRole('button', { name: /发\s?布/ }).click();
  await expect(page.getByText(/已发布 v1/)).toBeVisible();

  // 正式使用：建工单要先让用户确认
  const appId = page.url().match(/\/apps\/([^/]+)\/edit/)![1];
  await page.goto(`/apps/${appId}`);
  await page.getByRole('button', { name: /订单 SO20261003 一直没发货/ }).click();
  const card = page.getByRole('group', { name: '需要你确认' });
  await expect(card).toBeVisible();
  await expect(card).toContainText('SO20261003');
  // 没确认之前，工单还没有创建，输入框也被锁住
  await expect(page.getByLabel('输入问题')).toBeDisabled();
  await card.getByRole('button', { name: /确认执行/ }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByText(/工单号：TK\d+/)).toBeVisible();

  // 新对话：要求人工 → 转人工
  await page.getByRole('button', { name: /新对话/ }).click();
  await page.getByRole('button', { name: /我要投诉，转人工/ }).click();
  await expect(page.getByText('已转接人工客服')).toBeVisible();

  // 在编排页能看到这次转人工记录
  const handoffs = await (await page.request.get(`/api/apps/${appId}/handoffs`)).json();
  expect(handoffs).toHaveLength(1);
});
