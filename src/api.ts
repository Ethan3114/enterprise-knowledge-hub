/** 和后端说话的小工具。登录状态放在浏览器的 Cookie 里（HttpOnly，页面脚本读不到），所以这里不用再手动带任何身份信息。 */

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** 任何请求收到 401（没登录或登录过期）时广播这个事件，由 AppState 统一回到登录页。 */
export const UNAUTHORIZED_EVENT = 'hub:unauthorized';

function errorMessage(payload: unknown) {
  if (!payload || typeof payload !== 'object' || !('detail' in payload)) {
    return '请求失败';
  }
  const detail = payload.detail;
  if (typeof detail === 'string') {
    return detail;
  }
  return '提交的内容不完整';
}

/** 请求失败时抛出带中文提示的错误；登录接口自己的 401（账号密码不对）不触发全局跳转。 */
async function failure(response: Response, path: string): Promise<ApiError> {
  const payload = await response.json().catch(() => null);
  if (response.status === 401 && path !== '/auth/login') {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  return new ApiError(errorMessage(payload), response.status);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`/api${path}`, { ...init, headers, credentials: 'same-origin' });
  if (!response.ok) {
    throw await failure(response, path);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export async function apiStream(path: string, body: unknown) {
  const response = await fetch(`/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'same-origin',
  });
  if (!response.ok || !response.body) {
    throw await failure(response, path);
  }
  return response.body;
}

/** 下载文件：先用请求取回内容，再触发浏览器保存，这样出错时能给出中文提示。 */
export async function downloadFile(path: string, fileName: string) {
  const response = await fetch(`/api${path}`, { credentials: 'same-origin' });
  if (!response.ok) {
    throw await failure(response, path);
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
