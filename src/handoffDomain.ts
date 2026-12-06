/** 人工接管台（B3）用到的类型。 */

import type { ChatMessage, ProcessStep } from './domain';

export type HandoffStatus = 'pending' | 'claimed' | 'closed';
export type HandoffView = 'pending' | 'mine' | 'claimed' | 'closed';

export const handoffStatusLabels: Record<HandoffStatus, string> = {
  pending: '待接单',
  claimed: '处理中',
  closed: '已结案',
};

export interface Handoff {
  id: string;
  conversationId: string;
  messageId: string | null;
  appId: string;
  appName: string;
  userName: string;
  reason: string;
  summary: string;
  status: HandoffStatus;
  assigneeId: string | null;
  assigneeName: string;
  claimedAt: string | null;
  closedAt: string | null;
  closedByName: string;
  closeNote: string;
  createdAt: string;
  /** 待接单已经等了多少分钟 */
  waitingMinutes: number;
  /** 待接单超过规定时间（默认 30 分钟） */
  overdue: boolean;
}

export interface HandoffSummary {
  pending: number;
  claimed: number;
  mine: number;
  overdue: number;
}

export interface HandoffDetail extends Handoff {
  messages: ChatMessage[];
  /** AI 触发转人工那一次的执行过程 */
  steps: ProcessStep[];
  logId: string | null;
  /** 只有能编辑这个应用的人才能打开运行日志 */
  canOpenLog: boolean;
  /** 我是接单人（或管理员），可以回复和结案 */
  canHandle: boolean;
  /** 管理员可以接管别人处理中的单 */
  canTakeover: boolean;
}

export interface AppNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string;
  createdAt: string;
  read: boolean;
}
