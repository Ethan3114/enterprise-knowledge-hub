import { expect, test } from '@playwright/test';
import { ADMIN_PASSWORD, adminApiLogin } from './support';

/** 模型表：对话模型「测试」旁可以设为默认，全站只留一个；检索模型没有这个按钮。 */
test('对话模型可以设为全站唯一默认', async ({ page, request }) => {
  await adminApiLogin(request);
  await page.goto('/login');
  await page.getByLabel('账号').fill('admin');
  await page.getByLabel('密码').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /登\s?录/ }).click();
  await expect(page).toHaveURL(/\/overview$/);

  const created = await page.evaluate(async () => {
    const headers = { 'Content-Type': 'application/json' };
    const providerResponse = await fetch('/api/providers', {
      method: 'POST',
      headers,
      credentials: 'same-origin',
      body: JSON.stringify({
        kind: 'custom',
        name: '默认测试服务',
        baseUrl: 'http://127.0.0.1:9/v1',
        apiKey: 'sk-test',
      }),
    });
    if (!providerResponse.ok) {
      throw new Error(await providerResponse.text());
    }
    const provider = await providerResponse.json() as { id: string };
    const add = async (displayName: string, modelId: string, capability: string) => {
      const response = await fetch('/api/models', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ providerId: provider.id, displayName, modelId, capability }),
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
    };
    await add('先加入的对话', 'first-chat', 'llm');
    await add('后加入的对话', 'second-chat', 'llm');
    await add('向量模型', 'embed-1', 'embedding');
    return true;
  });
  expect(created).toBe(true);

  await page.goto('/models?tab=models');
  const first = page.getByRole('row', { name: /先加入的对话/ });
  const second = page.getByRole('row', { name: /后加入的对话/ });
  const embedding = page.getByRole('row', { name: /向量模型/ });
  await expect(first.getByRole('button', { name: /测\s*试/ })).toBeVisible();
  await expect(first.getByRole('button', { name: '设为默认' })).toBeVisible();
  await expect(second.getByRole('button', { name: '设为默认' })).toBeVisible();
  await expect(embedding.getByRole('button', { name: /测\s*试/ })).toBeVisible();
  await expect(embedding.getByRole('button', { name: '设为默认' })).toHaveCount(0);

  await second.getByRole('button', { name: '设为默认' }).click();
  await expect(second.getByText('默认对话', { exact: true })).toBeVisible();
  await expect(first.getByText('默认对话', { exact: true })).toHaveCount(0);
  await expect(page.getByText('默认对话', { exact: true })).toHaveCount(1);

  await first.getByRole('button', { name: '设为默认' }).click();
  await expect(first.getByText('默认对话', { exact: true })).toBeVisible();
  await expect(second.getByText('默认对话', { exact: true })).toHaveCount(0);
  await expect(page.getByText('默认对话', { exact: true })).toHaveCount(1);
});
