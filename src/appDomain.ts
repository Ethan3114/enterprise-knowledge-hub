/** 「应用」相关的数据类型和固定选项。和后端 app_schema.py 的字段一一对应。 */

import type { FlowGraph } from './flow/flowTypes';

export type FormFieldType = 'text' | 'textarea' | 'select' | 'multiselect';

/** 「开始前需填写」的一个表单项 */
export interface FormField {
  key: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder: string;
  options: string[];
}

export interface RetrievalConfig {
  useKnowledgeBaseSettings: boolean;
  mode: 'hybrid' | 'semantic' | 'keyword';
  topK: number;
  threshold: number;
  maxContextTokens: number;
  rerank: boolean;
  queryOptimization: boolean;
  noHitPolicy: 'refuse' | 'free' | 'handoff';
}

/** Agent 用的一个工具：confirm 表示每次调用前要用户在对话里确认 */
export interface AgentToolRef {
  toolId: string;
  confirm: boolean;
}

export interface AgentConfig {
  tools: AgentToolRef[];
  handoff: boolean;
  maxSteps: number;
  historyTurns: number;
}

/** 应用草稿：一个应用的全部配置（Agent 多一块 agent 配置） */
export interface AppDraft {
  prompt: string;
  model: { modelConfigId: string | null; temperature: number; maxTokens: number | null };
  knowledgeBaseIds: string[];
  retrieval: RetrievalConfig;
  fields: FormField[];
  experience: {
    opening: string;
    suggestions: string[];
    outputFormat: 'markdown' | 'plain' | 'json';
    allowUpload: boolean;
    handoffMessage: string;
  };
  security: { requireCitation: boolean; forbiddenTopics: string[]; sensitiveWords: string[] };
  agent: AgentConfig;
  /** Chat Flow 的流程图（简易应用和 Agent 里是空流程） */
  flow: FlowGraph;
}

export type AppStatus = 'draft' | 'published';

/** 应用列表里的一项（不含完整配置） */
export interface AppSummary {
  id: string;
  name: string;
  description: string;
  type: 'simple' | 'chatflow' | 'agent';
  scene: string;
  sceneLabel: string;
  icon: string;
  color: string;
  status: AppStatus;
  builtin: boolean;
  templateKey: string | null;
  knowledgeBaseCount: number;
  hasForm: boolean;
  createdAt: string;
  updatedAt: string;
  draftSavedAt: string | null;
  ownerId: string | null;
  ownerName: string;
  deptId: string | null;
  deptName: string;
  /** 线上版本号（没发布为 null）和最新版本号 */
  liveVersion: number | null;
  latestVersion: number | null;
  /** 草稿比线上版本新（改过但还没发布） */
  hasUnpublishedChanges: boolean;
  stats: { runs7d: number; users7d: number; satisfaction: number | null };
}

export interface AppDetail extends AppSummary {
  draft: AppDraft;
}

export interface AppTemplate {
  key: string;
  name: string;
  description: string;
  scene: string;
  icon: string;
  color: string;
  flow: string;
  builtin: boolean;
  type: AppSummary['type'];
}

export const sceneOptions = [
  { value: 'report', label: '报告撰写' },
  { value: 'service', label: '智能客服' },
  { value: 'compliance', label: '制度与合同审校' },
  { value: 'marketing', label: '营销内容' },
  { value: 'office', label: '办公提效' },
];

export const appTypeLabels: Record<AppSummary['type'], string> = {
  simple: '简易应用',
  chatflow: 'Chat Flow',
  agent: 'Agent',
};

export const appStatusLabels: Record<AppStatus, string> = {
  draft: '草稿',
  published: '已上线',
};

export const fieldTypeLabels: Record<FormFieldType, string> = {
  text: '单行文本',
  textarea: '多行文本',
  select: '下拉单选',
  multiselect: '多选',
};

/** 提示词里除了表单字段，还能用的内置变量 */
export const builtinVariables = ['当前时间', '当前日期'];

/** 格式化后端返回的时间，例如 12-06 09:30 */
export function shortTime(value: string | null | undefined) {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
