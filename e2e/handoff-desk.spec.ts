import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/**
 * B3：人工接管台。顾客在应用里转人工 → 人工客服接单、回复、结案 → 顾客实时看到，铃铛收到通知。
 * 用两个独立的浏览器窗口（顾客、客服）互相配合。AI 用 e2e/mock_llm.py 的假模型。
 */

const PASSWORD = 'Pass#12345';

async function login(page: Page, account: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('账号').fill(account);
  await page.getByLabel('密码').fill(password);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** 管理员用接口准备：假模型、已发布的智能客服 Agent、一位人工客服 kefu、一位顾客 alice。 */
async function seed(request: APIRequestContext, suffix: string) {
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
  const app = await (await request.post('/api/apps/from-template/service-agent', { data: { name: '智能客服' } })).json();
  const { draft } = await (await request.get(`/api/apps/${app.id}/draft`)).json();
  draft.model = { modelConfigId: model.id, temperature: 0.2, maxTokens: null };
  expect((await request.put(`/api/apps/${app.id}/draft`, { data: draft })).ok()).toBeTruthy();
  expect((await request.post(`/api/apps/${app.id}/publish`, { data: { note: '第一版' } })).ok()).toBeTruthy();
  for (const [account, name, staff] of [[`kefu${suffix}`, '小客服', true], [`alice${suffix}`, '爱丽丝', false]] as const) {
    const created = await request.post('/api/users', {
      data: { account, name, password: PASSWORD, role: 'user', handoffStaff: staff },
    });
    expect(created.ok(), await created.text()).toBeTruthy();
  }
  return app.id as string;
}

async function openAs(browser: Browser, account: string) {
  // 设了 E2E_VIDEO_DIR 才录屏（只在人工演示录视频时用，平时不录）
  const videoDir = process.env.E2E_VIDEO_DIR;
  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1440, height: 1000 },
    ...(videoDir ? { recordVideo: { dir: `${videoDir}/${account}`, size: { width: 1440, height: 1000 } } } : {}),
  });
  if (videoDir) {
    // 录屏里画一个跟着鼠标走的红点，方便看到点了哪里
    await context.addInitScript(() => {
      window.addEventListener('DOMContentLoaded', () => {
        const dot = document.createElement('div');
        dot.style.cssText = 'position:fixed;z-index:999999;width:18px;height:18px;border-radius:50%;background:rgba(255,59,48,.75);pointer-events:none;transform:translate(-50%,-50%);left:-50px;top:-50px';
        document.body.appendChild(dot);
        document.addEventListener('mousemove', (e) => { dot.style.left = `${e.clientX}px`; dot.style.top = `${e.clientY}px`; }, true);
      });
    });
  }
  const page = await context.newPage();
  await login(page, account, PASSWORD);
  return { context, page };
}

test.beforeEach(async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  await adminApiLogin(request);
  expect((await request.delete('/api/workspace?confirm=true')).ok()).toBeTruthy();
  await adminApiLogin(request);
});

test('转人工闭环：顾客转人工 → 客服接单、回复、结案；顾客实时看到并收到通知', async ({ browser, request }) => {
  const appId = await seed(request, 'a');
  const customer = await openAs(browser, 'alicea');
  const staff = await openAs(browser, 'kefua');
  const alice = customer.page;
  const kefu = staff.page;

  // 顾客：转人工，对话里出现排队提示
  await alice.goto(`/apps/${appId}`);
  await alice.getByRole('button', { name: /我要投诉，转人工/ }).click();
  await expect(alice.getByText('已转接人工客服')).toBeVisible();
  await expect(alice.getByText(/已转给人工客服，正在排队/)).toBeVisible();
  await alice.screenshot({ path: 'test-results/b3-customer-queued.png' });

  // 客服：从看板进入待处理台（左侧没有单独的「人工接管」），菜单上有待接单角标
  await kefu.goto('/workbench');
  await expect(kefu.getByRole('menuitem', { name: /人工接管/ })).toHaveCount(0);
  const menu = kefu.getByRole('menuitem', { name: /运营看板/ });
  await expect(menu).toBeVisible();
  await menu.click();
  await expect(kefu).toHaveURL(/\/insights\/handoffs$/);
  const item = kefu.getByRole('list', { name: '转人工列表' }).getByRole('button', { name: /爱丽丝/ });
  await expect(item).toBeVisible();
  await expect(item).toContainText('待接单');
  await item.click();
  await expect(kefu.getByText('先点「接单」，才能回复用户。')).toBeVisible();
  await kefu.screenshot({ path: 'test-results/b3-desk-pending.png' });

  // 接单 → 回复
  await kefu.getByRole('button', { name: /^接\s?单$/ }).click();
  await expect(kefu.getByText('小客服 处理中')).toBeVisible();
  await kefu.getByLabel('回复内容').fill('您好，我是小客服，马上帮您处理。');
  await kefu.getByRole('button', { name: /发送回复/ }).click();
  await expect(kefu.getByRole('log', { name: '对话记录' }).getByText('马上帮您处理')).toBeVisible();

  // 顾客的页面自己刷新出人工回复（每 4 秒读一次），提示条也变了
  await expect(alice.getByText('人工客服 · 小客服')).toBeVisible({ timeout: 15_000 });
  await expect(alice.getByText('您好，我是小客服，马上帮您处理。')).toBeVisible();
  await expect(alice.getByText(/小客服 正在为你处理/)).toBeVisible();
  await alice.screenshot({ path: 'test-results/b3-customer-human-reply.png' });

  // 顾客追问：AI 不回答，消息送到客服那边
  await alice.getByLabel('输入问题').fill('订单 SO20261001 还没到，请帮我催一下');
  await alice.getByRole('button', { name: '发送' }).click();
  await expect(alice.getByText('订单 SO20261001 还没到，请帮我催一下')).toBeVisible();
  await expect(alice.getByText(/演示回答/)).toHaveCount(0);
  await expect(kefu.getByRole('log', { name: '对话记录' }).getByText('请帮我催一下')).toBeVisible({ timeout: 15_000 });
  await kefu.screenshot({ path: 'test-results/b3-desk-claimed.png' });

  // 结案
  await kefu.getByRole('button', { name: /^结\s?案$/ }).click();
  const dialog = kefu.getByRole('dialog', { name: /结\s?案/ });
  await dialog.getByLabel('结案说明').fill('已联系物流催件，预计明天送达。');
  await dialog.getByRole('button', { name: '确认结案' }).click();
  await expect(kefu.getByText(/结案：已联系物流催件/)).toBeVisible();

  // 顾客看到结束语和「已结束」提示，铃铛里有通知
  await expect(alice.getByText(/已联系物流催件，预计明天送达/)).toBeVisible({ timeout: 15_000 });
  await expect(alice.getByText('人工服务已结束。继续提问将由 AI 助手回答。')).toBeVisible();
  await alice.getByRole('button', { name: /通知/ }).click();
  const notices = alice.getByRole('list', { name: '通知列表' });
  await expect(notices.getByText('人工服务已结束')).toBeVisible();
  await expect(notices.getByText('人工客服回复了你')).toBeVisible();
  await alice.screenshot({ path: 'test-results/b3-customer-closed-bell.png' });

  // 结案后再提问，恢复由 AI 回答
  await alice.keyboard.press('Escape');
  await alice.getByLabel('输入问题').fill('谢谢，我再问一下 SO20261001 到哪了');
  await alice.getByRole('button', { name: '发送' }).click();
  await expect(alice.getByText(/演示回答/).first()).toBeVisible({ timeout: 15_000 });

  await customer.context.close();
  await staff.context.close();
});

test('没有权限的人看不到人工接管，直接访问也进不去；管理员可在成员管理里开启权限', async ({ browser, request, page }) => {
  await seed(request, 'b');
  const customer = await openAs(browser, 'aliceb');
  await expect(customer.page.getByRole('menuitem', { name: /运营看板/ })).toHaveCount(0);
  await customer.page.goto('/insights/handoffs');
  await expect(customer.page.getByText('当前账号无法访问此页面')).toBeVisible();
  await customer.page.goto('/handoffs');
  await expect(customer.page.getByText('当前账号无法访问此页面')).toBeVisible();
  const refused = await customer.page.request.get('/api/handoffs');
  expect(refused.status()).toBe(403);

  // 管理员给 alice 勾上「人工客服」
  await login(page, 'admin', ADMIN_PASSWORD);
  await page.goto('/settings');
  await page.getByRole('row', { name: /aliceb/ }).getByLabel('编辑爱丽丝').click();
  const dialog = page.getByRole('dialog', { name: '编辑成员' });
  await dialog.getByLabel('可以接人工单').check();
  await dialog.getByRole('button', { name: /保\s?存/ }).click();
  await expect(page.getByText('已保存')).toBeVisible();
  const row = page.getByRole('row', { name: /aliceb/ });
  await expect(row.getByText('是', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/b3-members-staff.png' });

  // alice 刷新后多出入口
  await customer.page.goto('/workbench');
  await expect(customer.page.getByRole('menuitem', { name: /运营看板/ })).toBeVisible();
  await customer.context.close();
});
