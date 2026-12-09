/** 工具库和密钥库的数据类型。和后端 store_tools.py / routes_tools.py 的返回值一一对应。 */

export type ParamType = 'string' | 'number' | 'integer' | 'boolean';

export interface ToolParam {
  name: string;
  type: ParamType;
  required: boolean;
  description: string;
  enum: string[];
}

export const paramTypeLabels: Record<ParamType, string> = {
  string: '文字',
  integer: '整数',
  number: '数字',
  boolean: '是/否',
};

export type AuthType = 'none' | 'bearer' | 'header';

export const authTypeLabels: Record<AuthType, string> = {
  none: '无需鉴权',
  bearer: 'Bearer Token（从密钥库读取）',
  header: '自定义请求头',
};

export interface HttpToolConfig {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers: Array<{ name: string; value: string }>;
  body: string;
  authType: AuthType;
  authHeader: string;
  secretId: string | null;
  secretName: string;
  timeoutSec: number;
  retries: number;
}

export interface Tool {
  id: string;
  key: string;
  name: string;
  kind: 'system' | 'http';
  description: string;
  enabled: boolean;
  builtin: boolean;
  ownerId: string | null;
  ownerName: string;
  parameters: ToolParam[];
  /** 会改动数据（建议每次调用前让用户确认） */
  sideEffect: boolean;
  /** HTTP 工具的配置；内置工具为空对象 */
  config: Partial<HttpToolConfig>;
  stats: { calls7d: number; successRate: number | null; avgMs: number | null; usedByApps: number };
  usedByAppNames: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Secret {
  id: string;
  name: string;
  note: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  usedBy: string[];
  /** tool：工具鉴权用；provider：模型服务商的 API Key（自动管理，只给模型调用用） */
  purpose: 'tool' | 'provider';
}

export interface ToolTestResult {
  ok: boolean;
  output: string;
  summary: string;
  error: string;
  durationMs: number;
}

/** 新建/编辑 HTTP 工具时提交给后端的内容 */
export interface HttpToolPayload {
  name: string;
  key?: string;
  description: string;
  method: HttpToolConfig['method'];
  url: string;
  headers: Array<{ name: string; value: string }>;
  body: string;
  auth: { type: AuthType; headerName: string; secretId: string | null };
  parameters: ToolParam[];
  timeoutSec: number;
  retries: number;
  sideEffect: boolean;
}

export interface OpenApiDraft {
  name: string;
  key: string;
  description: string;
  method: HttpToolConfig['method'];
  url: string;
  body: string;
  parameters: ToolParam[];
  sideEffect: boolean;
}

/** 一个工具参数的中文类型提示，例如「订单号（文字，必填）」 */
export function describeParam(param: ToolParam) {
  return `${param.name}（${paramTypeLabels[param.type]}${param.required ? '，必填' : ''}）`;
}
