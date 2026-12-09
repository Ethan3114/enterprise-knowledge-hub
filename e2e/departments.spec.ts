import { expect, test, type Page } from '@playwright/test';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/** 成员页上的「管理部门」：可以建上下级，邀请和表格里都从这里选。只在桌面视口执行。 */

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/overview$/);
}

async function chooseOption(page: Page, label: string) {
  await page.locator('.ant-select-dropdown:visible').getByText(label, { exact: true }).click();
}

test.beforeEach(async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '仅在桌面视口执行');
  await adminApiLogin(request);
});

test('成员页可以管理部门，部门能挂上下级，成员从这些部门里选', async ({ page }) => {
  test.setTimeout(60_000);
  const suffix = Date.now().toString(36);
  const parent = `市场中心${suffix}`;
  const child = `市场一组${suffix}`;
  const sibling = `法务${suffix}`;
  const account = `dept-${suffix}`;
  const person = '赵市场';

  await loginAsAdmin(page);
  await page.goto('/settings');
  await expect(page.getByText('成员来自企业登录同步（飞书 / 企业微信），按部门自动同步')).toBeVisible();
  await expect(page.getByText('以后再做', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /管理部门/ }).click();
  const drawer = page.getByRole('dialog', { name: /管理部门/ });
  await expect(drawer).toBeVisible();

  await drawer.getByRole('button', { name: /新建部门/ }).click();
  const createParent = page.getByRole('dialog', { name: '新建部门' });
  await createParent.getByLabel('部门名称').fill(parent);
  await createParent.getByRole('button', { name: /保\s?存/ }).click();
  await expect(drawer.getByRole('cell', { name: parent, exact: true })).toBeVisible();

  await drawer.getByRole('button', { name: /新建部门/ }).click();
  const createChild = page.getByRole('dialog', { name: '新建部门' });
  await createChild.getByLabel('部门名称').fill(child);
  await createChild.getByLabel('上级部门').click();
  await chooseOption(page, parent);
  await createChild.getByRole('button', { name: /保\s?存/ }).click();
  const childRow = drawer.getByRole('row', { name: new RegExp(child) });
  await expect(childRow.getByRole('cell', { name: parent, exact: true })).toBeVisible();

  await drawer.getByRole('button', { name: /新建部门/ }).click();
  const createSibling = page.getByRole('dialog', { name: '新建部门' });
  await createSibling.getByLabel('部门名称').fill(sibling);
  await createSibling.getByRole('button', { name: /保\s?存/ }).click();
  await expect(drawer.getByRole('cell', { name: sibling, exact: true })).toBeVisible();

  // 不能把上级挂到自己或自己的下级下面，别的顶层部门还可以选
  await drawer.getByRole('button', { name: `编辑${parent}` }).click();
  const editParent = page.getByRole('dialog', { name: '编辑部门' });
  await expect(editParent.getByLabel('部门名称')).toHaveValue(parent);
  await editParent.getByLabel('上级部门').click();
  const parentMenu = page.locator('.ant-select-dropdown:visible');
  await expect(parentMenu.getByText(sibling, { exact: true })).toBeVisible();
  await expect(parentMenu.getByText(child, { exact: true })).toHaveCount(0);
  await expect(parentMenu.getByText(`${parent} / ${child}`, { exact: true })).toHaveCount(0);
  await editParent.getByText('编辑部门', { exact: true }).click();
  await editParent.getByRole('button', { name: /取\s?消/ }).click();

  // 还有下级时不能删
  await drawer.getByRole('button', { name: `删除${parent}` }).click();
  await page.getByRole('button', { name: '确认删除' }).click();
  await expect(page.getByText('这个部门下还有子部门，请先处理子部门')).toBeVisible();
  await expect(drawer.getByRole('row', { name: new RegExp(`${parent}\\s+—`) })).toBeVisible();

  await drawer.getByRole('button', { name: '关闭' }).click();
  await expect(drawer).toBeHidden();

  // 邀请时从部门名单里选，名字带着上级
  await page.getByRole('button', { name: /新建成员/ }).click();
  const memberDialog = page.getByRole('dialog', { name: '新建成员' });
  await memberDialog.getByLabel('登录账号').fill(account);
  await memberDialog.getByLabel('姓名').fill(person);
  await memberDialog.getByLabel('初始密码').fill('Welcome2026');
  await memberDialog.getByLabel('所在部门').click();
  await chooseOption(page, `${parent} / ${child}`);
  await memberDialog.getByRole('button', { name: /保\s?存/ }).click();

  const memberRow = page.getByRole('row', { name: new RegExp(account) });
  const deptCell = memberRow.getByRole('cell').nth(2);
  await expect(deptCell).toContainText(`${parent} / ${child}`);

  // 表格里直接改部门，不必再打开编辑
  await memberRow.getByLabel(`${person}的部门`).click();
  await chooseOption(page, parent);
  await expect(page.getByText('已保存').last()).toBeVisible();
  await expect(deptCell).toContainText(parent);
  await expect(deptCell).not.toContainText('/');

  const users = (await (await page.request.get('/api/users')).json()) as Array<{ account: string; deptName: string }>;
  expect(users.find((item) => item.account === account)?.deptName).toBe(parent);
});
