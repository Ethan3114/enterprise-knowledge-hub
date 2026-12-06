import { z } from 'zod';
import type { FormField } from './appDomain';

/** 四种角色：平台管理员、应用开发者、知识库管理员、业务使用者（后端 auth.py 里的 ROLES 与此一致）。 */
export const roleSchema = z.enum(['admin', 'developer', 'manager', 'user']);
export type Role = z.infer<typeof roleSchema>;

export const documentStatusSchema = z.enum(['uploaded', 'building', 'ready', 'failed']);
export type DocumentStatus = z.infer<typeof documentStatusSchema>;

export const knowledgeBaseStatusSchema = z.enum(['draft', 'building', 'ready', 'failed']);
export type KnowledgeBaseStatus = z.infer<typeof knowledgeBaseStatusSchema>;

export const modelCapabilitySchema = z.enum(['llm', 'embedding', 'rerank']);
export type ModelCapability = z.infer<typeof modelCapabilitySchema>;

export const providerKindSchema = z.enum(['aihubmix', 'tongyi', 'deepseek', 'custom', 'local']);
export type ProviderKind = z.infer<typeof providerKindSchema>;

export const chunkMethodSchema = z.enum([
  'recursive',
  'fixed',
  'parent_child',
  'semantic',
  'heading',
  'page',
  'table_row',
]);
export type ChunkMethod = z.infer<typeof chunkMethodSchema>;

/** 一个文件自己的切块设置（只含改过的几项，没改的沿用知识库默认）。 */
export const chunkConfigSchema = z.object({
  method: chunkMethodSchema.optional(),
  chunkSize: z.number().optional(),
  chunkOverlap: z.number().optional(),
  childChunkSize: z.number().optional(),
  rowsPerChunk: z.number().optional(),
  headerAsContext: z.boolean().optional(),
});
export type ChunkConfig = z.infer<typeof chunkConfigSchema>;

/** 补全后的完整切块设置。 */
export type FullChunkConfig = Required<ChunkConfig>;

export const documentIndexSchema = z.object({
  time: z.string(),
  version: z.string(),
  subject: z.string(),
  owner: z.string(),
  visibility: z.string(),
  keywords: z.array(z.string()),
  questions: z.array(z.string()),
});
export type DocumentIndex = z.infer<typeof documentIndexSchema>;

export const documentSchema = z.object({
  id: z.string(),
  name: z.string(),
  size: z.number(),
  mimeType: z.string(),
  selectedAt: z.string(),
  status: documentStatusSchema,
  error: z.string().nullable(),
  chunkCount: z.number(),
  metadata: documentIndexSchema.nullable(),
  chunkConfig: chunkConfigSchema.nullable(),
  /** 构建时走到哪一步：queued/parsing/chunking/enhancing/embedding/done */
  stage: z.string(),
  progress: z.number(),
});
export type DocumentMetadata = z.infer<typeof documentSchema>;

export const knowledgeBaseSettingsSchema = z.object({
  ocrEnabled: z.boolean(),
  tableRecognition: z.boolean(),
  imageTextRecognition: z.boolean(),
  embeddingModelId: z.string().nullable(),
  rerankModelId: z.string().nullable(),
  chunkSize: z.number(),
  chunkOverlap: z.number(),
  chunkMethod: chunkMethodSchema,
  childChunkSize: z.number(),
  rowsPerChunk: z.number(),
  headerAsContext: z.boolean(),
  retrievalMode: z.enum(['hybrid', 'semantic', 'keyword']),
  retrievalCount: z.number(),
  scoreThreshold: z.number(),
  maxContextTokens: z.number(),
  queryOptimization: z.boolean(),
  rerankEnabled: z.boolean(),
});
export type KnowledgeBaseSettings = z.infer<typeof knowledgeBaseSettingsSchema>;

export const knowledgeBaseTypeSchema = z.enum(['general', 'policy', 'product', 'faq', 'contract']);
export type KnowledgeBaseType = z.infer<typeof knowledgeBaseTypeSchema>;

export const knowledgeBaseHealthSchema = z.enum(['empty', 'pending', 'building', 'failed', 'healthy']);
export type KnowledgeBaseHealth = z.infer<typeof knowledgeBaseHealthSchema>;

export const knowledgeBaseSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  status: knowledgeBaseStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  embeddingLocked: z.boolean(),
  documents: z.array(documentSchema),
  settings: knowledgeBaseSettingsSchema,
  type: knowledgeBaseTypeSchema,
  color: z.string(),
  typeLabel: z.string(),
  documentCount: z.number(),
  chunkCount: z.number(),
  embeddingModelName: z.string().nullable(),
  health: knowledgeBaseHealthSchema,
  healthLabel: z.string(),
  /** 哪些应用绑定了这个知识库（删除前提醒用） */
  usedByApps: z.array(z.object({ id: z.string(), name: z.string() })),
  /** 我对它的权限：edit 可编辑 / read 只读 / app 仅通过应用使用（企业化后由后端补上） */
  myPerm: z.enum(['edit', 'read', 'app']).optional(),
  myPermLabel: z.string().optional(),
  ownerName: z.string().optional(),
  deptName: z.string().optional(),
});
export type KnowledgeBase = z.infer<typeof knowledgeBaseSchema>;

export const providerSchema = z.object({
  id: z.string(),
  kind: providerKindSchema,
  name: z.string(),
  baseUrl: z.string(),
  hasApiKey: z.boolean(),
  connectionStatus: z.enum(['unknown', 'connected', 'failed']),
  connectionMessage: z.string(),
  createdAt: z.string(),
});
export type Provider = z.infer<typeof providerSchema>;

export const modelConfigSchema = z.object({
  id: z.string(),
  providerId: z.string(),
  displayName: z.string(),
  modelId: z.string(),
  capability: modelCapabilitySchema,
  supportsVision: z.boolean(),
  contextWindow: z.number().nullable(),
  tags: z.array(z.string()),
  dims: z.number().nullable(),
  supportsTools: z.boolean(),
  isDefault: z.boolean(),
  createdAt: z.string(),
});
export type ModelConfig = z.infer<typeof modelConfigSchema>;

export const visionConfigSchema = z.object({
  modelConfigId: z.string().nullable(),
  savedAt: z.string().nullable(),
});
export type VisionConfig = z.infer<typeof visionConfigSchema>;

export interface HubData {
  role: Role | null;
  /** 当前登录的人（未登录为 null） */
  user: CurrentUser | null;
  knowledgeBases: KnowledgeBase[];
  providers: Provider[];
  models: ModelConfig[];
  vision: VisionConfig;
}

export const roleLabels: Record<Role, string> = {
  admin: '平台管理员',
  developer: '应用开发者',
  manager: '知识库管理员',
  user: '业务使用者',
};

/** 当前登录用户（GET /api/me） */
export interface CurrentUser {
  id: string;
  account: string;
  name: string;
  role: Role;
  roleLabel: string;
  deptId: string | null;
  deptName: string;
  /** 还在用初始密码：必须先改密码才能继续使用 */
  mustChangePassword?: boolean;
  /** 能进「人工接管台」（人工客服或管理员） */
  handoffStaff?: boolean;
}

export const providerLabels: Record<ProviderKind, string> = {
  aihubmix: 'AIHubMix',
  tongyi: '通义百炼',
  deepseek: 'DeepSeek',
  custom: '自定义地址',
  local: '本机部署',
};

export const providerDefaultUrls: Record<ProviderKind, string> = {
  aihubmix: 'https://aihubmix.com/v1',
  tongyi: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  deepseek: 'https://api.deepseek.com',
  custom: '',
  local: 'http://127.0.0.1:11434/v1',
};

export const chunkMethodLabels: Record<ChunkMethod, string> = {
  recursive: '递归切分',
  fixed: '固定长度',
  parent_child: '父子切分',
  semantic: '语义切分',
  heading: '按标题',
  page: '按页',
  table_row: '表格按行',
};

export const chunkMethodHints: Record<ChunkMethod, string> = {
  recursive: '按段落、句号等边界拼到目标长度，最常用。',
  fixed: '按设定的 Token 数连续切开，不照顾句子边界。',
  parent_child: '用较小的子块检索，回答时附上对应的父块。',
  semantic: '按相邻句子的语义接近程度分组，不使用重叠长度。',
  heading: '每个标题下的内容为一块，太长再细分，片段会带上标题路径。适合 Markdown、Word、网页。',
  page: '每一页（或每张幻灯片）为一块，太长再细分。适合 PDF、PPTX。',
  table_row: '每一行（或几行）为一块，可选是否带上列名。适合 CSV、Excel。',
};

/** 构建的各个步骤，顺序固定，页面用它画进度。 */
export const stageLabels: Record<string, string> = {
  queued: '排队中',
  parsing: '解析文件',
  chunking: '切块',
  enhancing: '抽取标签',
  embedding: '生成向量',
  done: '完成',
};

export const knowledgeBaseTypeLabels: Record<KnowledgeBaseType, string> = {
  general: '通用',
  policy: '制度',
  product: '产品',
  faq: '问答',
  contract: '合同',
};

export const knowledgeBaseHealthColors: Record<KnowledgeBaseHealth, string> = {
  empty: 'default',
  pending: 'gold',
  building: 'blue',
  failed: 'red',
  healthy: 'green',
};

/** 上传支持的格式和大小上限（与后端 limits.py 保持一致）。 */
export const supportedExtensions = [
  'pdf', 'docx', 'pptx', 'md', 'txt', 'html', 'htm', 'csv', 'xlsx',
  // 旧版格式也允许选择，后端会给出「请另存为新格式」的友好提示
  'doc', 'ppt', 'xls',
  'png', 'jpg', 'jpeg', 'webp', 'tiff', 'tif',
];
export const uploadHint = 'PDF、Word（docx）、PPT（pptx）、Markdown、TXT、网页（html）、CSV、Excel（xlsx）、图片。PDF/Word/PPT 单个最大 100 MB，其他 20 MB，图片 10 MB，一次最多 50 个。';

export const modelCapabilityLabels: Record<ModelCapability, string> = {
  llm: 'LLM',
  embedding: 'Embedding',
  rerank: 'Rerank',
};

export const documentStatusLabels: Record<DocumentStatus, string> = {
  uploaded: '待构建',
  building: '构建中',
  ready: '可检索',
  failed: '构建失败',
};

export const knowledgeBaseStatusLabels: Record<KnowledgeBaseStatus, string> = {
  draft: '待构建',
  building: '构建中',
  ready: '可检索',
  failed: '构建失败',
};

export const emptyVision: VisionConfig = {
  modelConfigId: null,
  savedAt: null,
};

export const emptyHubData: HubData = {
  role: null,
  user: null,
  knowledgeBases: [],
  providers: [],
  models: [],
  vision: emptyVision,
};

export interface RetrievalHit {
  /** 引用的分块和所属文件编号（以后用于「在知识库中打开」） */
  chunkId?: string;
  documentId?: string;
  documentName: string;
  knowledgeBaseName: string;
  location: string;
  content: string;
  metadata?: DocumentIndex | null;
  semanticScore: number | null;
  rerankScore: number | null;
  /** 检索测试里展示各路成绩：名次从 1 开始，没上榜为 null */
  semanticRank?: number | null;
  keywordRank?: number | null;
  rrfScore?: number | null;
  titlePath?: string;
}

/** 过程条里的一步，例如「知识库搜索」。 */
export interface ProcessStep {
  id: string;
  name: string;
  status: 'running' | 'done' | 'failed';
  detail: string;
  durationMs: number | null;
  /** Agent 的步骤：plan = 规划，tool = 一次工具调用（args 是传给工具的参数，output 是返回内容摘要） */
  kind?: 'plan' | 'tool';
  args?: Record<string, unknown>;
  output?: string;
  /** Chat Flow 的步骤：对应画布上哪个节点、什么类型、第几次尝试 */
  nodeId?: string;
  nodeType?: string;
  attempt?: number;
}

/** 对话停下来等用户答复的内容：Agent 的工具确认，或 Chat Flow 的「表单 / 选择 / 工具确认」 */
export interface PendingConfirm {
  runId: string;
  callId: string;
  toolName: string;
  description: string;
  args: Record<string, unknown>;
  /** Chat Flow 才有：confirm（默认，工具确认）、form（填表）、choice（选一项） */
  kind?: 'confirm' | 'form' | 'choice';
  nodeId?: string;
  title?: string;
  prompt?: string;
  fields?: FormField[];
  options?: { id: string; label: string }[];
  allowNote?: boolean;
  round?: number;
}

/** 对一条回答的评价：up=👍，down=👎，空字符串=还没评价。 */
export type Feedback = 'up' | 'down' | '';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** Chat Flow 的 AI 节点正在写的草稿：只在运行中显示，不落库；有了正式回答就不再显示 */
  preview?: string;
  citations: RetrievalHit[];
  promptTokens: number;
  completionTokens: number;
  durationMs: number;
  status: string;
  /** 过程条的步骤；旧消息可能没有 */
  steps?: ProcessStep[];
  /** 已转人工 */
  handoff?: boolean;
  /** 人工客服的回复：回复人姓名（AI 的回答没有） */
  author?: string;
  /** 等待用户确认的工具调用（status 为 waiting 时有） */
  pending?: PendingConfirm | null;
  feedback?: Feedback;
  feedbackReason?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  knowledgeBaseIds: string[];
  modelConfigId: string | null;
  routeMode: 'manual';
  /** 属于哪个应用；普通「在线对话」为 null */
  appId?: string | null;
  createdAt: string;
  updatedAt: string;
  messages?: ChatMessage[];
  /** 最近一次转人工的处理进度（没转过为空）。只在读取单个对话时有 */
  handoff?: ConversationHandoff | null;
}

/** 提问人看到的转人工进度 */
export interface ConversationHandoff {
  id: string;
  status: 'pending' | 'claimed' | 'closed';
  assigneeName: string;
  /** 待接单时排第几 */
  position: number;
  closeNote: string;
}

export interface LogQuery {
  id: string;
  kind: 'chat' | 'retrieval' | 'app';
  query: string;
  knowledgeBaseNames: string;
  modelName: string;
  promptTokens: number;
  completionTokens: number;
  durationMs: number;
  status: string;
  error: string | null;
  role: Role;
  createdAt: string;
}

export interface LogSummary {
  queries: number;
  tokens: number;
  averageDurationMs: number;
  errors: number;
  daily: Array<{ date: string; queries: number; tokens: number }>;
}
