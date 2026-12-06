import type { ChatMessage } from './domain';
import { mergeStep, pendingFromEvent, type StreamEvent } from './sse';

let counter = 0;

function localMessage(role: ChatMessage['role'], content: string, status: string): ChatMessage {
  counter += 1;
  return {
    id: `local-${role}-${Date.now()}-${counter}`,
    role,
    content,
    citations: [],
    promptTokens: 0,
    completionTokens: 0,
    durationMs: 0,
    status,
    steps: [],
    feedback: '',
    createdAt: new Date().toISOString(),
  };
}

/** 发送时先在页面上放一条「我的问题」和一条空的「回答」，之后边收事件边填充。 */
export function startLocalExchange(messages: ChatMessage[], questionText: string): ChatMessage[] {
  return [...messages, localMessage('user', questionText, 'success'), localMessage('assistant', '', 'building')];
}

/** 把一个流式事件应用到最后一条回答上（过程条、引用、正文逐字增加）。 */
export function applyStreamEvent(messages: ChatMessage[], event: StreamEvent): ChatMessage[] {
  const last = messages[messages.length - 1];
  if (!last || last.role !== 'assistant') {
    return messages;
  }
  // 对话已转人工、还没结案：这条提问留给人工，没有 AI 回答，去掉等待回答的空气泡。
  if (event.type === 'human_wait') {
    return messages.slice(0, -1);
  }
  let updated = last;
  if (event.type === 'step') {
    updated = { ...last, steps: mergeStep(last.steps ?? [], event) };
  } else if (event.type === 'citations') {
    updated = { ...last, citations: event.items ?? [] };
  } else if (event.type === 'token' && event.text) {
    updated = { ...last, content: last.content + event.text };
  } else if (event.type === 'preview' && event.text) {
    updated = { ...last, preview: event.reset ? event.text : (last.preview ?? '') + event.text };
  } else if (event.type === 'confirm_required' || event.type === 'input_required') {
    updated = { ...last, status: 'waiting', pending: pendingFromEvent(event) };
  } else if (event.type === 'paused') {
    updated = { ...last, id: event.messageId ?? last.id };
  } else if (event.type === 'resumed') {
    updated = { ...last, status: 'building', pending: null };
  } else if (event.type === 'handoff') {
    updated = { ...last, handoff: true };
  } else if (event.type === 'done') {
    updated = { ...last, status: 'success', id: event.messageId ?? last.id, preview: undefined };
  } else if (event.type === 'error') {
    updated = { ...last, status: 'failed', content: last.content || event.message || '回答失败' };
  }
  return [...messages.slice(0, -1), updated];
}

/**
 * 流结束后会重新读一遍服务器上的对话。草稿（preview）不落库，但「停下来等用户」的那条消息
 * 还要让用户看到刚才 AI 写的草稿（比如大纲），所以把本地的草稿接到新读到的同一条消息上。
 */
export function carryPreview(current: ChatMessage[], loaded: ChatMessage[]): ChatMessage[] {
  const last = loaded[loaded.length - 1];
  if (!last || last.role !== 'assistant' || last.status !== 'waiting' || last.content) {
    return loaded;
  }
  const preview = current.find((item) => item.id === last.id)?.preview;
  return preview ? [...loaded.slice(0, -1), { ...last, preview }] : loaded;
}

/** 表单应用发送时，「我的问题」那条气泡显示填写内容，而不是空白。 */
export function describeRequest(question: string, fields: Record<string, string>, labels: Record<string, string>): string {
  const lines = Object.entries(fields)
    .filter(([, value]) => value.trim())
    .map(([key, value]) => `${labels[key] ?? key}：${value}`);
  if (question) {
    lines.push(lines.length ? `补充说明：${question}` : question);
  }
  return lines.join('\n') || '开始生成';
}
