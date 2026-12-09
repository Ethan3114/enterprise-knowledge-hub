import { expect, test, type Page } from '@playwright/test';
import { addDemoCursor } from './cursor';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/**
 * 设置页：审计表右上角导出当前筛选；最底下清空数据，必须输入确认字样，只有管理员能做。
 * 只在桌面视口执行。
 */

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/overview$/);
}

test.beforeEach(async ({ request, context }, testInfo) => {
  await addDemoCursor(context);
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  await adminApiLogin(request);
  expect((await request.delete('/api/workspace?confirm=true')).ok()).toBeTruthy();
});

test('清空数据要先输入确认字样，工具密钥还在，示例应用会回来', async ({ page, request }) => {
  expect((await request.post('/api/knowledge-bases', { data: { name: '待清空的库', description: '', type: 'general' } })).ok()).toBeTruthy();
  expect((await request.post('/api/secrets', { data: { name: '工具钥匙', value: 'tok-keep-wipe' } })).ok()).toBeTruthy();
  expect((await request.post('/api/providers', {
    data: { kind: 'custom', name: '会被清掉的服务商', baseUrl: 'http://127.0.0.1:9181/v1', apiKey: 'sk-wipe-provider' },
  })).ok()).toBeTruthy();

  await loginAsAdmin(page);
  await page.getByRole('button', { name: '账号菜单' }).click();
  await expect(page.getByRole('menuitem', { name: '清除原型数据' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.goto('/settings');
  const card = page.getByRole('region', { name: '清空数据' });
  await expect(card).toBeVisible();
  await expect(card).toContainText('知识库、模型、应用、对话和提问记录');
  await expect(card).toContainText('给工具用的钥匙还在');
  const button = card.getByRole('button', { name: '清空数据' });
  await expect(button).toBeDisabled();
  await card.getByLabel('确认字样').fill('清空');
  await expect(button).toBeDisabled();
  await card.getByLabel('确认字样').fill('清空数据');
  await expect(button).toBeEnabled();
  await button.click();
  await expect(page.getByText('已清空业务数据')).toBeVisible();

  expect(await (await request.get('/api/knowledge-bases')).json()).toEqual([]);
  const secrets = await (await request.get('/api/secrets')).json() as Array<{ name: string; purpose: string }>;
  expect(secrets.map((item) => [item.name, item.purpose])).toEqual([['工具钥匙', 'tool']]);
  const secretText = JSON.stringify(secrets);
  expect(secretText).not.toContain('tok-keep-wipe');
  expect(secretText).not.toContain('sk-wipe-provider');
  const apps = await (await request.get('/api/apps')).json() as Array<{ id: string }>;
  expect(apps.map((item) => item.id)).toEqual(['article', 'weekly-report']);

  await page.getByRole('tab', { name: '审计日志' }).click();
  await page.getByLabel('按动作筛选').click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option-content', { hasText: '清空业务数据' }).click();
  const row = page.getByRole('row', { name: /清空业务数据/ }).first();
  await expect(row).toBeVisible();
  await expect(row).toContainText('工具密钥还在');
  await expect(page.getByRole('button', { name: '导出表格' })).toBeVisible();
});

test('普通成员进不了设置页', async ({ browser, request }) => {
  expect((await request.post('/api/users', {
    data: { account: 'wipe-user', name: '普通员工', password: 'Passw0rd!x', role: 'user', mustChangePassword: false },
  })).ok()).toBeTruthy();

  const stranger = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });
  const userPage = await stranger.newPage();
  await userPage.goto('/login');
  await userPage.getByLabel('账号').fill('wipe-user');
  await userPage.getByLabel('密码').fill('Passw0rd!x');
  await userPage.getByRole('button', { name: /登\s?录/ }).click();
  await expect(userPage).toHaveURL(/\/workbench$/);
  await userPage.goto('/settings');
  await expect(userPage.getByText('当前账号无法访问此页面')).toBeVisible();
  await expect(userPage.getByRole('region', { name: '清空数据' })).toHaveCount(0);
  const denied = await userPage.request.delete('/api/workspace?confirm=true');
  expect(denied.status()).toBe(403);
  await stranger.close();
});
