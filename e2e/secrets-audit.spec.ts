import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { addDemoCursor } from './cursor';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/**
 * B4：模型服务商的 API Key 放进密钥库；审计日志记登录成功 / 失败，并能导出 CSV。
 * 只在桌面视口执行。
 */

const PROVIDER_KEY = 'sk-PROVIDER-E2E-SECRET-123';
const ROTATED_KEY = 'sk-ROTATED-E2E-SECRET-456';
const WRONG_PASSWORD = 'Wrong#Pass-b4-777';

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

test('服务商的 API Key 自动进密钥库：页面和接口都看不到值，不能直接删，可以换新值', async ({ page, request }) => {
  const created = await request.post('/api/providers', {
    data: { kind: 'custom', name: '演示服务商B4', baseUrl: 'http://127.0.0.1:9181/v1', apiKey: PROVIDER_KEY },
  });
  expect(created.ok()).toBeTruthy();
  expect((await created.json()).keyInVault).toBe(true);

  await loginAsAdmin(page);
  await page.goto('/tools');
  await page.getByRole('button', { name: /密钥库/ }).click();
  const vault = page.getByRole('dialog', { name: '密钥库' });
  const row = vault.getByRole('row', { name: /模型服务商·演示服务商B4/ });
  await expect(row).toBeVisible();
  await expect(row.getByText('模型服务商', { exact: true })).toBeVisible();
  await expect(vault.getByRole('columnheader', { name: '备注' })).toHaveCount(0);
  // 值不会出现在页面，也不会出现在接口里；服务商的密钥不能单独删除
  expect(await page.content()).not.toContain(PROVIDER_KEY);
  expect(JSON.stringify(await (await page.request.get('/api/secrets')).json())).not.toContain(PROVIDER_KEY);
  expect(JSON.stringify(await (await page.request.get('/api/providers')).json())).not.toContain(PROVIDER_KEY);
  await expect(row.getByRole('button', { name: /删除密钥/ })).toBeDisabled();
  await page.screenshot({ path: 'test-results/b4-vault-provider.png' });

  // 轮换：在密钥库里换新值，服务商立刻用新值（接口里看不到值，这里只确认保存成功）
  await row.getByRole('button', { name: /更换密钥/ }).click();
  const dialog = page.getByRole('dialog', { name: '更换密钥' });
  await dialog.getByLabel('新的钥匙（不换就留空）').fill(ROTATED_KEY);
  await dialog.getByRole('button', { name: /保\s?存/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('已保存')).toBeVisible();
  expect(await page.content()).not.toContain(ROTATED_KEY);

  // 审计日志里有「更新密钥」，但没有密钥的值
  const logs = JSON.stringify(await (await page.request.get('/api/audit-logs?limit=100')).json());
  expect(logs).toContain('更新密钥');
  expect(logs).not.toContain(ROTATED_KEY);
});

test('审计日志：登录失败被记录（不含密码），可按动作和日期筛选，导出 CSV', async ({ browser, page }) => {
  // 一个陌生人用错误密码试登录
  const stranger = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });
  const strangerPage = await stranger.newPage();
  await strangerPage.goto('/login');
  await strangerPage.getByLabel('账号').fill('ghost-b4');
  await strangerPage.getByLabel('密码').fill(WRONG_PASSWORD);
  await strangerPage.getByRole('button', { name: /登\s?录/ }).click();
  await expect(strangerPage.getByText('账号或密码不对').first()).toBeVisible();
  await stranger.close();

  await loginAsAdmin(page);
  await page.goto('/settings');
  await page.getByRole('tab', { name: '审计日志' }).click();
  await page.getByLabel('按动作筛选').click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option-content', { hasText: '登录失败' }).click();
  const failed = page.getByRole('row', { name: /ghost-b4/ });
  await expect(failed).toBeVisible();
  await expect(failed).toContainText('账号不存在');
  expect(await page.content()).not.toContain(WRONG_PASSWORD);

  // 日期筛选：将来的日期没有记录
  await page.getByLabel('开始日期').fill('2999-01-01');
  await expect(page.getByText('没有符合条件的记录')).toBeVisible();
  await page.getByLabel('开始日期').fill('');
  await expect(failed).toBeVisible();
  await page.screenshot({ path: 'test-results/b4-audit-filter.png' });

  // 导出 CSV：下载的文件带表头，包含这条失败记录，不含密码
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '导出 CSV' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^audit-logs-.*\.csv$/);
  const filePath = await download.path();
  const text = readFileSync(filePath, 'utf-8');
  expect(text.startsWith('\ufeff时间,操作人,动作,对象类型,对象,详情')).toBeTruthy();
  expect(text).toContain('ghost-b4');
  expect(text).toContain('登录失败');
  expect(text).not.toContain(WRONG_PASSWORD);
  // 导出本身也记进了审计日志
  await page.getByLabel('按动作筛选').click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option-content', { hasText: '导出审计日志' }).click();
  await expect(page.getByRole('row', { name: /导出审计日志/ }).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/b4-audit-export.png' });
});
