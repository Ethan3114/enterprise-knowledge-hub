import { expect, test } from '@playwright/test';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

test.beforeEach(async ({ request }) => {
  await adminApiLogin(request);
});

test('老师的页面接上已有能力', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', '老师的页面按桌面宽度验收');
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('dialog', (dialog) => dialog.accept());

  await page.goto('/');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: '登录' }).click();
  await expect(page.getByText('写文章').first()).toBeVisible();

  await page.getByRole('link', { name: '应用', exact: true }).click();
  await page.getByText('写文章').first().click();
  await page.waitForURL(/#\/apps\/article/);
  await expect(page.locator('textarea').first()).toHaveValue(/资料不足以支持/);
  await expect(page.getByText('草稿已保存')).toBeVisible();
  await expect(page.getByText('草稿已自动保存 10:42')).toHaveCount(0);

  await page.getByRole('link', { name: '应用', exact: true }).click();
  await page.getByRole('button', { name: '新建应用' }).click();
  await page.getByRole('button', { name: /制度问答/ }).click();
  await page.waitForURL(/#\/apps\/(?!app-)/);
  await expect(page.getByText('制度问答').first()).toBeVisible();

  await page.getByRole('button', { name: '评测', exact: true }).click();
  await expect(page.getByText('还没有评测题')).toBeVisible();
  const gate = page.getByRole('switch', { name: '没达标就不能发布' });
  await expect(gate).toHaveAttribute('aria-checked', 'false');
  await gate.click();
  await expect(page.getByLabel('达标线')).toBeEnabled();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'cases.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('名称,问题,期望要点\n运费,谁出运费,由买家承担\n'),
  });
  await expect(page.getByText('已导入 1 题')).toBeVisible();
  await expect(page.getByRole('cell', { name: '谁出运费' })).toBeVisible();

  await page.getByRole('button', { name: '新增用例' }).click();
  await page.getByLabel('用例名称').fill('退货');
  await page.getByLabel('评测问题').fill('退货运费谁出？');
  await page.getByRole('button', { name: '添加', exact: true }).click();
  await expect(page.getByRole('cell', { name: '退货运费谁出？' })).toBeVisible();

  await page.getByRole('button', { name: '发布', exact: true }).click();
  await page.getByLabel('版本说明').fill('第一次给大家用');
  await page.getByRole('button', { name: '确认发布' }).click();
  await expect(page.getByText(/已发布 v/)).toBeVisible();

  await page.getByRole('button', { name: '版本', exact: true }).click();
  await page.getByRole('button', { name: '从工作台撤下' }).click();
  await expect(page.getByText('已从工作台撤下')).toBeVisible();

  await page.getByRole('button', { name: '对话日志', exact: true }).click();
  await expect(page.getByText('还没有对话日志')).toBeVisible();

  await page.getByRole('button', { name: '发布渠道', exact: true }).click();
  await page.getByText('免登录链接', { exact: true }).first().click();
  await page.getByRole('button', { name: '生成链接' }).click();
  const origin = new URL(page.url()).origin;
  const linkBox = page.locator("input[placeholder='还没有分享链接']");
  await expect.poll(async () => {
    const link = await linkBox.inputValue();
    return link.startsWith(origin + '/s/') && !link.includes('example.com') && link.length > origin.length + 4;
  }).toBeTruthy();
  await page.getByText('API 调用', { exact: true }).click();
  await expect(page.getByText('还没有密钥')).toBeVisible();
  await expect(page.getByText('官网客服后端')).toHaveCount(0);

  await page.getByRole('button', { name: '试用线上版' }).click();
  await page.getByPlaceholder('输入你的问题，Enter 发送').fill('你好');
  await page.locator('form.composer button').click();
  await expect(page.locator('.chat')).toContainText('请选择至少一个知识库');
  await expect(page.locator('.chat')).not.toContainText('品牌内容编辑');

  await page.getByRole('link', { name: '设置', exact: true }).click();
  await page.getByRole('button', { name: '邀请成员' }).click();
  await expect(page.getByLabel('可以接人工单')).toBeVisible();
  await page.getByRole('button', { name: '取消' }).click();
  await page.getByRole('button', { name: '审计日志' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出表格' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('audit-logs.csv');

  await page.getByRole('link', { name: '知识库', exact: true }).click();
  await page.getByRole('button', { name: '新建知识库' }).click();
  await page.getByPlaceholder('例如：华东区域销售政策').fill('检索试用库');
  await page.getByRole('button', { name: '创建并导入数据' }).click();
  await page.waitForURL(/\/import/);
  await page.goto(page.url().replace('/import', '/search'));
  await page.getByRole('button', { name: '测试', exact: true }).click();
  await expect(page.getByText('智能储能柜 ES-200 用户手册')).toHaveCount(0);
  await expect(page.getByText(/0 条|检索没有完成/)).toBeVisible();

  expect(pageErrors).toEqual([]);
});
