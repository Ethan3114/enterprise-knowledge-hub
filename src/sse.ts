import type { ProcessStep, RetrievalHit } from './domain';

/** 后端流式接口（SSE）发来的一个事件。不同 type 带不同字段。 */
export interface StreamEvent {
  type: 'route' | 'citations' | 'token' | 'step' | 'done' | 'error';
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
  /** done：落库后的消息编号 */
  messageId?: string;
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
  };
  const index = steps.findIndex((item) => item.id === step.id);
  if (index === -1) {
    return [...steps, step];
  }
  const next = [...steps];
  next[index] = step;
  return next;
}
