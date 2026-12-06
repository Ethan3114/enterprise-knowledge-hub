import { expect, type APIRequestContext } from '@playwright/test';

/** 默认管理员首次登录必须改密码；e2e 的 beforeEach 会把它改成这个固定值。 */
export const ADMIN_PASSWORD = 'AdminE2e#2026';
export const DEFAULT_ADMIN_PASSWORD = 'admin123';

/** 管理员 API 登录：全新数据库里还是默认密码，第一次先用它登录并按要求改掉。 */
export async function adminApiLogin(request: APIRequestContext) {
  const login = await request.post('/api/auth/login', { data: { account: 'admin', password: ADMIN_PASSWORD } });
  if (login.ok()) {
    return;
  }
  const first = await request.post('/api/auth/login', { data: { account: 'admin', password: DEFAULT_ADMIN_PASSWORD } });
  expect(first.ok()).toBeTruthy();
  const changed = await request.post('/api/me/password', {
    data: { oldPassword: DEFAULT_ADMIN_PASSWORD, newPassword: ADMIN_PASSWORD },
  });
  expect(changed.ok()).toBeTruthy();
  const again = await request.post('/api/auth/login', { data: { account: 'admin', password: ADMIN_PASSWORD } });
  expect(again.ok()).toBeTruthy();
}
