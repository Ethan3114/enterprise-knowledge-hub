import type { FormField } from './appDomain';
import type { PendingConfirm, ProcessStep, RetrievalHit } from './domain';

/** 后端流式接口（SSE）发来的一个事件。不同 type 带不同字段。 */
export interface StreamEvent {
  type: 'route' | 'citations' | 'token' | 'step' | 'done' | 'error' | 'confirm_required' | 'input_required' | 'handoff' | 'paused' | 'resumed' | 'preview' | 'human_wait';
  /** token：新增的一小段文字 */
  text?: string;
  /** citations：引用的资料 */
  items?: RetrievalHit[];
  /** error：错误说明 */
  message?: string;
  /** step：过程条里的一步（字段和 ProcessStep 一致） */
  id?: string;
  name?: string;
  status?: ProcessStep['status'];
  detail?: string;
  durationMs?: number | null;
  /** done / paused / resumed：落库后的消息编号 */
  messageId?: string;
  /** step（Agent）：步骤类型、工具参数、返回摘要 */
  kind?: ProcessStep['kind'] | 'form' | 'choice' | 'confirm';
  args?: Record<string, unknown>;
  output?: string;
  /** confirm_required / paused：待确认的运行编号；confirm_required 还带工具名、说明、参数、调用编号 */
  runId?: string;
  callId?: string;
  toolName?: string;
  description?: string;
  /** handoff：转人工的原因 */
  reason?: string;
  handoffId?: string | null;
  /** resumed：用户选了确认（true）还是取消（false） */
  approved?: boolean;
  /** Chat Flow：step 对应的画布节点、类型、第几次尝试 */
  nodeId?: string;
  nodeType?: string;
  attempt?: number;
  /** Chat Flow 的 input_required：要用户填表（form）、选一项（choice）或确认工具（confirm） */
  title?: string;
  prompt?: string;
  fields?: FormField[];
  options?: { id: string; label: string }[];
  allowNote?: boolean;
  round?: number;
  /** preview（Chat Flow 的 AI 节点正在写的草稿）：reset 表示这个节点的第一段，页面据此换掉上一份草稿 */
  reset?: boolean;
  /** paused（分享链接）：续答凭证，只有第一次暂停才有明文；expiresAt 是它的过期时间 */
  resumeToken?: string | null;
  expiresAt?: string;
}

export function pendingFromEvent(event: StreamEvent): PendingConfirm {
  return {
    runId: event.runId ?? '',
    callId: event.callId ?? '',
    toolName: event.toolName ?? '',
    description: event.description ?? '',
    args: event.args ?? {},
    ...(event.kind === 'form' || event.kind === 'choice' || event.kind === 'confirm' ? { kind: event.kind } : {}),
    ...(event.nodeId && event.type === 'input_required' ? { nodeId: event.nodeId } : {}),
    ...(event.title ? { title: event.title } : {}),
    ...(event.prompt ? { prompt: event.prompt } : {}),
    ...(event.fields ? { fields: event.fields } : {}),
    ...(event.options ? { options: event.options } : {}),
    ...(event.allowNote !== undefined ? { allowNote: event.allowNote } : {}),
    ...(event.round ? { round: event.round } : {}),
  };
}

/** 逐段读取流式响应，每解析出一个事件就交给 onEvent。 */
export async function readEvents(body: ReadableStream<Uint8Array>, onEvent: (event: StreamEvent) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';
    for (const part of parts) {
      const line = part.split('\n').find((item) => item.startsWith('data:'));
      if (!line) {
        continue;
      }
      onEvent(JSON.parse(line.slice(5).trim()) as StreamEvent);
    }
  }
}

/** 把一个 step 事件合并进过程条列表：同一个 id 更新，没有就追加。 */
export function mergeStep(steps: ProcessStep[], event: StreamEvent): ProcessStep[] {
  const step: ProcessStep = {
    id: event.id ?? '',
    name: event.name ?? '',
    status: event.status ?? 'running',
    detail: event.detail ?? '',
    durationMs: event.durationMs ?? null,
    ...(event.kind === 'plan' || event.kind === 'tool' ? { kind: event.kind } : {}),
    ...(event.args ? { args: event.args } : {}),
    ...(event.output ? { output: event.output } : {}),
    ...(event.nodeId ? { nodeId: event.nodeId } : {}),
    ...(event.nodeType ? { nodeType: event.nodeType } : {}),
    ...(event.attempt ? { attempt: event.attempt } : {}),
  };
  const index = steps.findIndex((item) => item.id === step.id);
  if (index === -1) {
    return [...steps, step];
  }
  const next = [...steps];
  next[index] = step;
  return next;
}
