import { expect, test } from '@playwright/test';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

test.beforeEach(async ({ request }) => {
  await adminApiLogin(request);
});

test('从老师页面进入查规范、施工日志和报销单', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '老师的页面按桌面宽度验收');
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: '登录' }).click();
  await expect(page.getByText('查规范', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('施工日志', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('报销单', { exact: true }).first()).toBeVisible();

  await page.getByText('查规范', { exact: true }).first().click();
  await page.waitForURL(/#\/chat\/code-lookup/);
  const desk = page.locator('.site-desk');
  await expect(desk.getByRole('heading', { name: '查规范' })).toBeVisible();
  await desk.getByLabel('要查的做法').fill('有限空间作业要不要专家论证');
  await desk.getByRole('button', { name: '查一查' }).click();
  await expect(desk.locator('.site-book')).toHaveCount(2);
  await expect(desk.getByText('住建部令第37号 · 2018')).toBeVisible();
  await expect(desk.getByText('沪住建规范〔2023〕15号 · 2023')).toBeVisible();
  await expect(desk.getByText(/不会自动选更严/)).toBeVisible();

  await desk.getByRole('link', { name: '施工日志' }).click();
  await page.waitForURL(/#\/chat\/site-log/);
  await desk.getByLabel('日期').fill('2026-12-09');
  await desk.getByLabel('施工部位').fill('三层梁板');
  await desk.getByLabel('质量安全').fill('有限空间作业还没交底');
  await desk.getByRole('button', { name: '生成草稿' }).click();
  const draft = desk.getByLabel('日志草稿');
  await expect(draft).toBeVisible();
  await expect(draft).toHaveValue(/草稿/);
  await expect(draft).toHaveValue(/待签字/);
  await expect(draft).toHaveValue(/不是正式/);
  await expect(desk.getByText('住建部令第37号')).toBeVisible();
  await expect(desk.getByText('沪住建规范〔2023〕15号')).toBeVisible();

  await desk.getByRole('link', { name: '报销单' }).click();
  await page.waitForURL(/#\/chat\/expense-check/);
  await desk.getByLabel('费用种类').selectOption('招待');
  await desk.getByLabel('金额').fill('100000');
  await desk.getByLabel('发票种类').selectOption('没有发票');
  await desk.getByRole('button', { name: '对照一下' }).click();
  await expect(desk.getByRole('heading', { name: '先别交' })).toBeVisible();
  await expect(desk.getByText('不对接飞速报账，不入账。', { exact: true })).toBeVisible();
  await expect(desk.getByText('国家税务总局公告2017年第16号 · 2017')).toBeVisible();
  await expect(desk.getByRole('heading', { name: '本单位报销制度' })).toBeVisible();
  await expect(desk.getByText('超标')).toHaveCount(0);

  await desk.getByLabel('发票种类').selectOption('增值税普通发票');
  await desk.getByLabel('购买方名称已填写').check();
  await desk.getByLabel('纳税人识别号已填写').check();
  await desk.getByRole('button', { name: '对照一下' }).click();
  await expect(desk.getByRole('heading', { name: '还不能断定' })).toBeVisible();
  await expect(desk.getByText('超标')).toHaveCount(0);
  await expect(desk.getByText(/不会自动选更严/)).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(desk.getByRole('heading', { name: '报销单' })).toBeVisible();
  await expect(desk.getByRole('button', { name: '对照一下' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: '主导航' })).toBeVisible();

  expect(pageErrors).toEqual([]);
});
