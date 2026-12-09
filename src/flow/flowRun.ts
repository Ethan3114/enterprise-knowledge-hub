/**
 * Chat Flow 运行状态（编排页「运行调试」用）。
 *
 * 后端用流式事件一步步发来：route（拿到运行编号）→ step（某个节点开始/结束，带 nodeId）→ token（回复文字）
 * → input_required（停下来等用户）→ done / error。这里把事件合并成一份「运行视图」，
 * 画布据此给节点上色，右侧面板据此显示每一步和最终回答。
 */

import { useCallback, useRef, useState } from 'react';
import { api, apiStream } from '../api';
import type { PendingConfirm, ProcessStep } from '../domain';
import { mergeStep, pendingFromEvent, readEvents, type StreamEvent } from '../sse';
import type { ResumeBody } from '../components/PendingCard';
import type { FlowGraph } from './flowTypes';

export type RunStatus = 'idle' | 'running' | 'waiting' | 'done' | 'failed';
export type NodeRunStatus = 'running' | 'waiting' | 'done' | 'failed';

/** 画布上一个节点这次运行的情况 */
export interface NodeRunInfo {
  status: NodeRunStatus;
  detail: string;
  output: string;
  durationMs: number | null;
  attempt: number;
  /** 这个节点这次运行里跑了几次（循环体里的节点会跑很多次） */
  runs: number;
}

export interface RunView {
  runId: string | null;
  status: RunStatus;
  steps: ProcessStep[];
  answer: string;
  pending: PendingConfirm | null;
  error: string;
  handoff: boolean;
  /** 这份视图是不是调试时跑的（运行记录里查看对话、评测时只读，不能在这里继续） */
  mode: string;
  question: string;
}

export const EMPTY_RUN: RunView = {
  runId: null, status: 'idle', steps: [], answer: '', pending: null, error: '', handoff: false, mode: 'debug', question: '',
};

/** 一条运行记录（列表里的一行） */
export interface RunSummary {
  id: string;
  mode: 'chat' | 'debug' | 'eval' | 'node';
  status: 'running' | 'waiting' | 'done' | 'failed' | 'cancelled';
  question: string;
  error: string;
  durationMs: number;
  nodeCount: number;
  createdAt: string;
}

/** 运行详情（GET /flow-runs/{id}） */
interface RunDetail {
  id: string;
  mode: string;
  status: string;
  error: string;
  answer: string;
  steps: ProcessStep[];
  pending: (Record<string, unknown> & { runId: string }) | null;
  handoff: boolean;
  question: string;
}

/** 事件合并进运行视图 */
function reduce(view: RunView, event: StreamEvent): RunView {
  switch (event.type) {
    case 'route':
      return { ...view, runId: (event as { runId?: string }).runId ?? view.runId };
    case 'step':
      return { ...view, steps: mergeStep(view.steps, event) };
    case 'token':
      return { ...view, answer: view.answer + (event.text ?? '') };
    case 'input_required':
      return { ...view, status: 'waiting', pending: pendingFromEvent(event), runId: event.runId ?? view.runId };
    case 'paused':
      return { ...view, status: 'waiting' };
    case 'resumed':
      return { ...view, status: 'running', pending: null, error: '' };
    case 'handoff':
      return { ...view, handoff: true };
    case 'done':
      return { ...view, status: 'done', pending: null, runId: event.runId ?? view.runId };
    case 'error':
      // 答复不合格（比如必填没填）时流程仍停着，保留等待状态；其余错误才算运行失败
      return view.pending ? { ...view, error: event.message ?? '运行出错' } : { ...view, status: 'failed', error: event.message ?? '运行出错' };
    default:
      return view;
  }
}

/** 每个节点最近一次的状态：后到的 step 覆盖先到的；正好停在这个节点等用户的标成 waiting。 */
export function nodeRunStates(view: RunView): Record<string, NodeRunInfo> {
  const states: Record<string, NodeRunInfo> = {};
  const waitingId = view.pending?.nodeId;
  for (const step of view.steps) {
    if (!step.nodeId) {
      continue;
    }
    const waiting = view.status === 'waiting' && step.status === 'running' && step.nodeId === waitingId;
    states[step.nodeId] = {
      status: waiting ? 'waiting' : step.status,
      detail: step.detail,
      output: step.output ?? '',
      durationMs: step.durationMs,
      attempt: step.attempt ?? 1,
      runs: (states[step.nodeId]?.runs ?? 0) + 1,
    };
  }
  return states;
}

function viewFromDetail(detail: RunDetail): RunView {
  const status = (['running', 'waiting', 'done', 'failed'] as const).find((item) => item === detail.status) ?? 'failed';
  const pending = detail.pending ? pendingFromEvent({ type: 'input_required', ...detail.pending } as StreamEvent) : null;
  return {
    runId: detail.id,
    status: detail.status === 'cancelled' ? 'failed' : status,
    steps: detail.steps,
    answer: detail.answer,
    pending,
    error: detail.status === 'cancelled' ? '这次运行已被取消' : detail.error,
    handoff: detail.handoff,
    mode: detail.mode,
    question: detail.question ?? '',
  };
}

export interface StartInput {
  flow: FlowGraph;
  question: string;
  fields: Record<string, string>;
  uploadIds: string[];
}

/** 运行调试的状态和动作：开始、答复、恢复刷新前停住的运行。历史运行单独放在 review，不覆盖正在进行的这一次。 */
export function useFlowRun(appId: string) {
  const [view, setView] = useState<RunView>(EMPTY_RUN);
  const [review, setReview] = useState<RunView | null>(null);
  const busy = useRef(false);

  const drive = useCallback(async (path: string, body: unknown) => {
    busy.current = true;
    try {
      const stream = await apiStream(path, body);
      await readEvents(stream, (event) => setView((current) => reduce(current, event)));
    } catch (error) {
      const message = error instanceof Error ? error.message : '运行失败';
      setView((current) => ({ ...current, status: 'failed', error: message }));
    } finally {
      busy.current = false;
      // 流结束时还停在「运行中」，说明连接中途断了：以服务器上的记录为准
      setView((current) => (current.status === 'running' ? { ...current, status: current.runId ? 'failed' : 'idle', error: current.error || '连接中断了，请到「运行记录」里查看这次运行' } : current));
    }
  }, []);

  const start = useCallback(
    async ({ flow, question, fields, uploadIds }: StartInput) => {
      setView({ ...EMPTY_RUN, status: 'running' });
      await drive(`/apps/${appId}/flow/run`, { flow, question, fields, uploadIds });
    },
    [appId, drive],
  );

  const resume = useCallback(
    async (body: ResumeBody) => {
      const runId = view.runId;
      if (!runId || busy.current) {
        return;
      }
      await drive(`/runs/${runId}/resume`, body);
    },
    [view.runId, drive],
  );

  const loadRun = useCallback(async (runId: string) => {
    const detail = await api<RunDetail>(`/flow-runs/${runId}`);
    return viewFromDetail(detail);
  }, []);

  /** 打开一条历史运行，只放到「运行记录」里看，不替换「调试运行」里正在进行的这一次。 */
  const openRun = useCallback(async (runId: string) => {
    setReview(await loadRun(runId));
  }, [loadRun]);

  /**
   * 把正在看的那条历史运行放进「调试运行」，用来接着填。
   * 当前这次还在跑、或停着等另一条答复时不替换，避免把现场冲掉。
   */
  const adoptReview = useCallback(() => {
    if (!review || review.mode !== 'debug' || review.status !== 'waiting') {
      return false;
    }
    if (view.status === 'running' || (view.status === 'waiting' && view.runId !== review.runId)) {
      return false;
    }
    setView(review);
    return true;
  }, [review, view.runId, view.status]);

  /** 刷新页面后：如果上次调试停在「等你填写」，把现场找回来（放进调试运行，不是运行记录）。 */
  const restore = useCallback(async () => {
    const list = await api<RunSummary[]>(`/apps/${appId}/flow-runs?mode=debug&limit=1`);
    const latest = list[0];
    if (latest && latest.status === 'waiting') {
      setView(await loadRun(latest.id));
      return true;
    }
    return false;
  }, [appId, loadRun]);

  const reset = useCallback(() => setView(EMPTY_RUN), []);

  return { view, review, start, resume, openRun, adoptReview, restore, reset };
}
