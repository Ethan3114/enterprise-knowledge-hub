/** 企业化（M3）相关的数据类型：成员与部门、可见范围、版本、应用日志、工作台。和后端同名接口的返回值一一对应。 */

import type { AppSummary } from './appDomain';
import type { CurrentUser, Role } from './domain';

/** 谁能编排应用 / 管理知识库（与后端 access.py 的 APP_EDIT_ROLES、KB_EDIT_ROLES 一致） */
export const appEditorRoles: Role[] = ['admin', 'developer'];
export const kbManagerRoles: Role[] = ['admin', 'manager'];

export function canEditApps(role: Role | null) {
  return role !== null && appEditorRoles.includes(role);
}

/** 能不能编排某个具体应用：管理员都行；开发者要是负责人或同部门（与后端 can_edit_app 一致）。 */
export function canEditApp(user: CurrentUser | null, app: Pick<AppSummary, 'ownerId' | 'deptId'>) {
  if (!user) {
    return false;
  }
  if (user.role === 'admin') {
    return true;
  }
  return user.role === 'developer' && (app.ownerId === user.id || (!!app.deptId && app.deptId === user.deptId));
}

export function canManageKnowledge(role: Role | null) {
  return role !== null && kbManagerRoles.includes(role);
}

/** 四种角色的白话说明，登录页之外的「角色与权限」页和成员管理都会用到。 */
export const roleDescriptions: Record<Role, { summary: string; can: string[] }> = {
  admin: {
    summary: '管整个平台：成员、部门、模型、所有应用和知识库。',
    can: ['成员与部门管理', '模型与密钥配置', '查看审计日志', '所有应用和知识库'],
  },
  developer: {
    summary: '搭建和发布 AI 应用，可以看自己应用的对话日志。',
    can: ['新建、编排、发布应用', '设置应用的可见范围', '版本回滚', '查看应用对话日志'],
  },
  manager: {
    summary: '管理企业资料：导入文件、调整切块、做检索测试。',
    can: ['新建知识库', '导入与分块管理', '检索测试', '设置知识库协作者'],
  },
  user: {
    summary: '日常使用：在工作台打开应用，或在线对话提问。',
    can: ['使用已开放给自己的应用', '在线对话', '给回答点赞或点踩'],
  },
};

export interface Department {
  id: string;
  name: string;
  parentId: string | null;
  memberCount: number;
}

export interface Member {
  id: string;
  account: string;
  name: string;
  role: Role;
  deptId: string | null;
  deptName: string;
  status: 'active' | 'disabled';
  handoffStaff?: boolean;
  lastActiveAt: string | null;
  createdAt: string;
}

/** 选「可见范围 / 协作者」用的简要名单（不含账号和角色） */
export interface Directory {
  departments: Array<{ id: string; name: string; parentId: string | null }>;
  users: Array<{ id: string; name: string; deptId: string | null; deptName: string }>;
}

export type SubjectType = 'all' | 'dept' | 'user';

export interface Subject {
  subjectType: SubjectType;
  subjectId: string;
  label?: string;
}

export type KbPerm = 'edit' | 'read' | 'app';

export interface KbMember extends Subject {
  perm: KbPerm;
  permLabel?: string;
}

export const kbPermLabels: Record<KbPerm, string> = {
  edit: '可编辑',
  read: '只读',
  app: '仅通过应用使用',
};

export const kbPermHints: Record<KbPerm, string> = {
  edit: '能改文件、分块和设置',
  read: '能看文件和分块，也能直接对话',
  app: '只能通过应用间接使用，看不到文件内容',
};

export interface AppVersion {
  id: string;
  appId: string;
  versionNo: number;
  note: string;
  publishedBy: string;
  createdAt: string;
  isLive: boolean;
  /** 这个版本最近一次评测的摘要（没评测过为 null） */
  evalSummary: {
    runId: string;
    total: number;
    passed: number;
    passRate: number | null;
    score: number | null;
    avgMs: number;
    at: string | null;
  } | null;
}

export interface VersionChange {
  path: string;
  label: string;
  before: string;
  after: string;
  /** 流程图对比才有：新增 / 删除 / 修改，用来上色 */
  kind?: 'added' | 'removed' | 'changed';
  nodeId?: string | null;
}

export interface VersionDiff {
  versionNo: number;
  against: string;
  changes: VersionChange[];
}

export type LogOutcome = 'ok' | 'nohit' | 'handoff' | 'failed' | '';

export interface AppLog {
  id: string;
  traceId: string;
  appId: string | null;
  appName: string;
  appVersion: number | null;
  question: string;
  userId: string | null;
  userName: string;
  channel: string;
  channelLabel: string;
  turns: number;
  tokens: number;
  outcome: LogOutcome;
  outcomeLabel: string;
  feedback: 'up' | 'down' | '';
  status: string;
  durationMs: number;
  createdAt: string;
}

export interface LogTrace {
  steps: Array<{ id: string; name: string; status: string; detail: string; durationMs: number | null }>;
  citations: Array<{ documentName: string; location: string; semanticScore: number | null; rerankScore: number | null }>;
  usage: { inputTokens: number; outputTokens: number };
  answer: string;
  error: string | null;
}

export interface AppLogDetail extends AppLog {
  conversationId: string | null;
  knowledgeBaseNames: string;
  modelName: string;
  promptTokens: number;
  completionTokens: number;
  error: string | null;
  trace: LogTrace | null;
  /** 这次对话转人工后的处理进度（没转人工为空） */
  handoff?: { id: string; status: 'pending' | 'claimed' | 'closed'; assigneeName: string } | null;
}

export interface WorkbenchApp extends AppSummary {
  favorite: boolean;
}

export interface RecentItem {
  conversationId: string;
  title: string;
  appId: string;
  appName: string;
  appIcon: string;
  appColor: string;
  updatedAt: string;
}

export interface Workbench {
  user: { id: string; name: string; deptName: string };
  scenes: Array<{ key: string; label: string; count: number }>;
  apps: WorkbenchApp[];
  favorites: WorkbenchApp[];
  recent: RecentItem[];
  month: { runs: number; users: number; newChunks: number };
}

export interface AuditEntry {
  id: string;
  userId: string | null;
  userName: string;
  action: string;
  targetType: string;
  targetId: string;
  targetName: string;
  detail: string;
  createdAt: string;
}
