/** 评测与运营（M5）的数据类型和小工具。和后端 routes_eval / routes_insights / routes_external 的返回值一一对应。 */

// ---------- 评测 ----------

export type AssertionType = 'contains' | 'not_contains' | 'has_citation' | 'source_hit' | 'tool_called' | 'handoff' | 'no_handoff';

export interface Assertion {
  type: AssertionType;
  value: string;
}

/** 断言类型 → 页面上的说法；needsValue 表示需要填写内容（关键词、文档名、工具名）。 */
export const assertionOptions: { value: AssertionType; label: string; needsValue: boolean; placeholder?: string }[] = [
  { value: 'contains', label: '回答包含关键词', needsValue: true, placeholder: '例如：十个工作日' },
  { value: 'not_contains', label: '回答不包含关键词', needsValue: true, placeholder: '例如：不清楚' },
  { value: 'has_citation', label: '回答带有知识库引用', needsValue: false },
  { value: 'source_hit', label: '引用了期望的来源文档', needsValue: true, placeholder: '文档名里的一段文字，例如：员工手册' },
  { value: 'tool_called', label: '调用了某个工具', needsValue: true, placeholder: '工具名称，例如：订单查询' },
  { value: 'handoff', label: '触发了转人工', needsValue: false },
  { value: 'no_handoff', label: '没有转人工', needsValue: false },
];

export function assertionLabel(item: Assertion) {
  const option = assertionOptions.find((entry) => entry.value === item.type);
  return option ? `${option.label}${item.value ? `「${item.value}」` : ''}` : item.type;
}

export interface EvalCase {
  id: string;
  appId: string;
  name: string;
  input: string;
  fields: Record<string, string>;
  expected: string;
  assertions: Assertion[];
  source: 'manual' | 'csv' | 'feedback';
  sourceLogId: string | null;
  createdAt: string;
}

export const caseSourceLabels: Record<EvalCase['source'], string> = {
  manual: '手工添加',
  csv: 'CSV 导入',
  feedback: '来自点踩',
};

export interface EvalRun {
  id: string;
  appId: string;
  versionNo: number;
  status: 'running' | 'done' | 'failed';
  total: number;
  done: number;
  passed: number;
  passRate: number | null;
  avgMs: number;
  score: number | null;
  judged: number;
  tokens: number;
  judgeMode: string;
  error: string;
  startedByName: string;
  createdAt: string;
  finishedAt: string | null;
}

export interface EvalCheck {
  type: AssertionType;
  value: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface EvalResult {
  caseId: string;
  caseName: string;
  input: string;
  expected: string;
  passed: boolean;
  score: number | null;
  output: string;
  citations: { documentName: string; location: string }[];
  tools: string[];
  checks: EvalCheck[];
  judge: { score: number | null; reason: string; passed: boolean | null; error: string } | null;
  handoff: boolean;
  durationMs: number;
  tokens: number;
  error: string;
}

export interface EvalReportData {
  run: EvalRun;
  results: EvalResult[];
  previous: { run: EvalRun; fixed: string[]; regressed: string[]; matched: number } | null;
}

export interface PublishCheck {
  gate: { enabled: boolean; minPassRate: number };
  caseCount: number;
  run: EvalRun | null;
  ok: boolean;
  reason: string;
}

export function versionLabel(versionNo: number) {
  return versionNo === 0 ? '当前草稿' : `v${versionNo}`;
}

// ---------- 运营看板 ----------

export interface InsightMetrics {
  runs: number;
  users: number;
  satisfaction: number | null;
  rated: number;
  hitRate: number | null;
  noHitRate: number | null;
  handoffRate: number | null;
  handoffs: number;
  failed: number;
  tokens: number;
  promptTokens: number;
  completionTokens: number;
  avgTokens: number;
  avgMs: number;
  p95Ms: number;
}

export interface InsightsOverview {
  range: string;
  days: number;
  metrics: InsightMetrics;
  previous: InsightMetrics;
  deltas: Record<string, number | null>;
  daily: { date: string; runs: number; ups: number; downs: number; nohit: number; tokens: number; avgMs: number }[];
  topApps: { appId: string; name: string; runs: number; tokens: number; satisfaction: number | null }[];
  hotQuestions: { question: string; count: number }[];
  canOpenLogs: boolean;
}

export interface KnowledgeGap {
  question: string;
  count: number;
  repeated: boolean;
  nohit: number;
  down: number;
  lastAt: string;
  apps: { appId: string; name: string; count: number }[];
  suggestedKnowledgeBases: { id: string; name: string; count: number }[];
}

export interface RecentIssue {
  logId: string;
  appId: string;
  appName: string;
  question: string;
  kind: 'down' | 'handoff';
  createdAt: string;
}

// ---------- 对外访问 ----------

export type WriteToolsPolicy = 'off' | 'confirm';

export const writeToolsOptions: { value: WriteToolsPolicy; label: string }[] = [
  { value: 'off', label: '不允许访客改数据' },
  { value: 'confirm', label: '每次都要访客自己点确认' },
];

export const writeToolsLabels: Record<WriteToolsPolicy, string> = {
  off: '不允许访客改数据',
  confirm: '每次都要访客自己点确认',
};

export interface ShareLink {
  id: string;
  appId: string;
  name: string;
  expiresAt: string | null;
  maxUses: number | null;
  uses: number;
  views: number;
  /** 匿名访问时会改数据的工具：off 关闭 / confirm 每次需访客确认（只对 Agent、Chat Flow 有意义） */
  writeTools: WriteToolsPolicy;
  status: 'active' | 'expired' | 'used_up' | 'revoked';
  lastUsedAt: string | null;
  createdByName: string;
  createdAt: string;
  token?: string;
}

export const linkStatusLabels: Record<ShareLink['status'], { label: string; color: string }> = {
  active: { label: '有效', color: 'success' },
  expired: { label: '已过期', color: 'default' },
  used_up: { label: '次数用完', color: 'warning' },
  revoked: { label: '已撤销', color: 'default' },
};

export interface ApiKey {
  id: string;
  appId: string;
  name: string;
  masked: string;
  dailyTokenQuota: number | null;
  usedToday: number;
  rateLimitPerMin: number;
  writeTools: WriteToolsPolicy;
  lastUsedAt: string | null;
  revoked: boolean;
  createdByName: string;
  createdAt: string;
}

export interface ShareInfo {
  name: string;
  description: string;
  icon: string;
  color: string;
  fields: import('./appDomain').FormField[];
  opening: string;
  suggestions: string[];
  outputFormat: 'markdown' | 'plain' | 'json';
  remainingUses: number | null;
  expiresAt: string | null;
}

/** 分享链接的完整地址：以当前页面所在的网址为准（本机是 http://127.0.0.1:4173）。 */
export function shareUrl(token: string) {
  return `${window.location.origin}/s/${token}`;
}

/** 对外 API 的 curl 示例。密钥只在创建时显示一次，所以示例里用占位符，创建后会替换成真实密钥。 */
export function curlExample(secret: string) {
  return `curl ${window.location.origin}/v1/chat/completions \\
  -H "Authorization: Bearer ${secret}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "messages": [{"role": "user", "content": "年假有几天？"}],
    "stream": false
  }'`;
}

export function formatDelta(value: number | null | undefined, ratio: boolean) {
  if (value === null || value === undefined) {
    return '—';
  }
  const sign = value > 0 ? '+' : '';
  return ratio ? `${sign}${value} 个百分点` : `${sign}${value}%`;
}

export function formatCount(value: number) {
  return value >= 10000 ? `${(value / 10000).toFixed(1)} 万` : value.toLocaleString('zh-CN');
}
