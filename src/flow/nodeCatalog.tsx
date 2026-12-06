/**
 * 节点目录：每种节点叫什么、归哪一组、长什么样、新建时的默认配置、有哪些出口、会产出哪些变量。
 * 出口和产出变量的规则必须和后端 flow_nodes.py 一致（后端校验是最终标准，这里用来让页面即时响应）。
 */

import type { ReactNode } from 'react';
import {
  ApartmentOutlined, CheckCircleOutlined, CustomerServiceOutlined, DatabaseOutlined, FileSearchOutlined,
  ForkOutlined, FormOutlined, MergeCellsOutlined, MergeOutlined, MessageOutlined, PlayCircleOutlined, RobotOutlined, ScissorOutlined,
  SelectOutlined, SyncOutlined, TagsOutlined, ToolOutlined,
} from '@ant-design/icons';
import type { FlowNode, NodeCategory, NodeConfig, NodeType } from './flowTypes';

export interface NodeMeta {
  type: NodeType;
  label: string;
  category: NodeCategory;
  icon: ReactNode;
  color: string;
  description: string;
  /** 流程里只能有一个（开始） */
  singleton?: boolean;
  /** 流程的终点：后面不能再接节点 */
  terminal?: boolean;
  defaultConfig: () => NodeConfig;
}

export const categoryOrder: Array<{ key: NodeCategory; label: string }> = [
  { key: 'basic', label: '基础' },
  { key: 'ai', label: 'AI 能力' },
  { key: 'knowledge', label: '知识' },
  { key: 'logic', label: '逻辑' },
  { key: 'interact', label: '用户交互' },
  { key: 'external', label: '外部协作' },
];

const uid = () => Math.random().toString(36).slice(2, 8);

export const nodeCatalog: NodeMeta[] = [
  {
    type: 'start', label: '开始', category: 'basic', icon: <PlayCircleOutlined />, color: '#34c759', singleton: true,
    description: '流程的入口。可以设置用户开始前要填的表单、是否允许上传文件。',
    defaultConfig: () => ({ fields: [], allowUpload: false }),
  },
  {
    type: 'reply', label: '指定回复', category: 'basic', icon: <MessageOutlined />, color: '#007aff',
    description: '把一段文字（可以带变量）回复给用户。',
    defaultConfig: () => ({ content: '' }),
  },
  {
    type: 'end', label: '结束', category: 'basic', icon: <CheckCircleOutlined />, color: '#8e8e93', terminal: true,
    description: '流程在这里结束。',
    defaultConfig: () => ({}),
  },
  {
    type: 'llm', label: 'AI 对话', category: 'ai', icon: <RobotOutlined />, color: '#5e5ce6',
    description: '用选定的模型，按你写的提示词生成一段文字。',
    defaultConfig: () => ({
      modelConfigId: null, temperature: 0.3, maxTokens: 1500,
      system: '你是企业知识库助手，使用简体中文，只依据给定资料回答。', prompt: '{{开始.用户问题}}', historyTurns: 0,
    }),
  },
  {
    type: 'classify', label: '问题分类', category: 'ai', icon: <TagsOutlined />, color: '#af52de',
    description: '让模型把一段文字归到某个类别，每个类别走不同的路。',
    defaultConfig: () => ({
      modelConfigId: null, input: '{{开始.用户问题}}',
      categories: [
        { id: `c${uid()}`, label: '类别一', hint: '' },
        { id: `c${uid()}`, label: '类别二', hint: '' },
      ],
    }),
  },
  {
    type: 'extract', label: '信息提取', category: 'ai', icon: <ScissorOutlined />, color: '#ff9500',
    description: '让模型从一段文字里找出指定的几项信息，供后面使用。',
    defaultConfig: () => ({ modelConfigId: null, input: '', fields: [{ key: '要提取的项', hint: '' }] }),
  },
  {
    type: 'knowledge', label: '知识库检索', category: 'knowledge', icon: <DatabaseOutlined />, color: '#007aff',
    description: '按问题在知识库里找资料，产出「引用内容」。',
    defaultConfig: () => ({ knowledgeBaseIds: [], query: '{{开始.用户问题}}', mode: 'hybrid', topK: 5, threshold: 0 }),
  },
  {
    type: 'doc_parse', label: '文档解析', category: 'knowledge', icon: <FileSearchOutlined />, color: '#32ade6',
    description: '把用户上传的文件读成文字（需要在「开始」里打开允许上传）。',
    defaultConfig: () => ({}),
  },
  {
    type: 'branch', label: '条件分支', category: 'logic', icon: <ApartmentOutlined />, color: '#ff9f0a',
    description: '按条件判断走哪条路，都不满足走「否则」。',
    defaultConfig: () => ({
      conditions: [{ id: `b${uid()}`, label: '条件一', match: 'all', rules: [{ left: '', op: 'contains', right: '' }] }],
    }),
  },
  {
    type: 'text_join', label: '文本拼接', category: 'logic', icon: <MergeCellsOutlined />, color: '#30b0c7',
    description: '把几个变量和文字拼成一段新文本。',
    defaultConfig: () => ({ template: '' }),
  },
  {
    type: 'loop', label: '循环', category: 'logic', icon: <SyncOutlined />, color: '#00a8a0',
    description: '把一份内容拆成多项（比如多份合同），每一项都把「循环体」里的节点跑一遍，最后汇总每一项的结果。循环体最后一个节点要连回这个循环。',
    defaultConfig: () => ({ source: '', split: 'files', separator: '', maxItems: 10, collect: '' }),
  },
  {
    type: 'parallel', label: '并行', category: 'logic', icon: <ForkOutlined />, color: '#a2845e',
    description: '同时跑几个分支（每个分支是一个出口），都跑完后在「汇合」节点碰头。分支里只能放检索、AI 对话、提取这类节点。',
    defaultConfig: () => ({ branches: [{ id: `p${uid()}`, label: '分支一' }, { id: `p${uid()}`, label: '分支二' }] }),
  },
  {
    type: 'join', label: '汇合', category: 'logic', icon: <MergeOutlined />, color: '#a2845e',
    description: '等并行的每个分支都跑完，把各分支的结果拼成一段「汇总」。',
    defaultConfig: () => ({ template: '' }),
  },
  {
    type: 'form', label: '表单确认', category: 'interact', icon: <FormOutlined />, color: '#ff375f',
    description: '流程停下来，请用户填写或核对一组信息，填完后继续。',
    defaultConfig: () => ({ prompt: '', fields: [{ key: '字段1', label: '字段1', type: 'text', required: true, placeholder: '', options: [] }] }),
  },
  {
    type: 'choice', label: '用户选择', category: 'interact', icon: <SelectOutlined />, color: '#ff375f',
    description: '流程停下来，让用户点选一个选项；不同选项走不同的路，也可以连回前面重来。',
    defaultConfig: () => ({
      prompt: '', allowNote: false, maxRounds: 3,
      options: [{ id: `o${uid()}`, label: '确认' }, { id: `o${uid()}`, label: '修改' }],
    }),
  },
  {
    type: 'tool', label: '调用工具', category: 'external', icon: <ToolOutlined />, color: '#64d2ff',
    description: '调用工具库里的工具（查订单、发通知等），产出「结果」。',
    defaultConfig: () => ({ toolId: null, args: {}, confirm: false }),
  },
  {
    type: 'handoff', label: '转人工', category: 'external', icon: <CustomerServiceOutlined />, color: '#ff453a', terminal: true,
    description: '结束流程并转给人工客服。',
    defaultConfig: () => ({ reason: '' }),
  },
];

const metaMap = new Map(nodeCatalog.map((item) => [item.type, item]));

export function nodeMeta(type: NodeType): NodeMeta {
  return metaMap.get(type) as NodeMeta;
}

export const operatorLabels: Record<string, string> = {
  eq: '等于', ne: '不等于', contains: '包含', not_contains: '不包含', starts_with: '开头是',
  gt: '大于', lt: '小于', empty: '为空', not_empty: '不为空',
};
export const noRightOperators = new Set(['empty', 'not_empty']);

export interface HandleInfo { id: string; label: string }

/** 节点的出口：多数节点一个，分支/选择/分类每个选项一个，终点没有。 */
export function nodeHandles(node: Pick<FlowNode, 'type' | 'config'>): HandleInfo[] {
  const { type, config } = node;
  if (type === 'end' || type === 'handoff') {
    return [];
  }
  if (type === 'branch') {
    return [...config.conditions.map((item: { id: string; label: string }) => ({ id: item.id, label: item.label })), { id: 'else', label: '否则' }];
  }
  if (type === 'choice') {
    return config.options.map((item: { id: string; label: string }) => ({ id: item.id, label: item.label }));
  }
  if (type === 'classify') {
    return config.categories.map((item: { id: string; label: string }) => ({ id: item.id, label: item.label }));
  }
  if (type === 'parallel') {
    return config.branches.map((item: { id: string; label: string }) => ({ id: item.id, label: item.label }));
  }
  if (type === 'loop') {
    return [{ id: 'body', label: '循环体' }, { id: 'done', label: '完成后' }];
  }
  return [{ id: 'out', label: '' }];
}

/** 节点会产出哪些变量字段（别的节点用 {{节点名.字段}} 引用）。 */
export function nodeOutputs(node: Pick<FlowNode, 'type' | 'config'>): string[] {
  const { type, config } = node;
  switch (type) {
    case 'start':
      return ['用户问题', ...config.fields.map((item: { key: string }) => item.key), ...(config.allowUpload ? ['文件内容', '文件名'] : [])];
    case 'form':
      return config.fields.map((item: { key: string }) => item.key);
    case 'choice':
      return ['选择', '补充说明'];
    case 'knowledge':
      return ['引用内容', '引用数量'];
    case 'doc_parse':
      return ['文档内容', '文件名'];
    case 'llm':
      return ['回答'];
    case 'classify':
      return ['分类'];
    case 'extract':
      return config.fields.map((item: { key: string }) => item.key);
    case 'tool':
      return ['结果'];
    case 'branch':
      return ['命中分支'];
    case 'text_join':
      return ['文本'];
    case 'loop':
      return [...loopItemFields, ...loopResultFields];
    case 'join':
      return ['汇总'];
    default:
      return [];
  }
}

/** 循环里每一项自己的变量（只能在循环体里用）和汇总类变量（循环结束后才完整），和后端 flow_nodes.py 一致。 */
export const loopItemFields = ['当前项', '当前项名称', '序号'];
export const loopResultFields = ['总数', '结果', '已处理数'];

export const systemVariables = ['当前日期', '当前时间', '用户名'];

/** 新建节点时取一个不重复的名称：AI 对话、AI 对话 2、AI 对话 3…… */
export function uniqueTitle(base: string, taken: string[]): string {
  if (!taken.includes(base)) {
    return base;
  }
  let index = 2;
  while (taken.includes(`${base} ${index}`)) {
    index += 1;
  }
  return `${base} ${index}`;
}

export function newNodeId(): string {
  return `n${uid()}${uid()}`;
}

/** 新建一个节点（带默认配置和不重复的名称）。 */
export function createNode(type: NodeType, position: { x: number; y: number }, takenTitles: string[]): FlowNode {
  const meta = nodeMeta(type);
  return {
    id: newNodeId(), type, title: uniqueTitle(meta.label, takenTitles), desc: '',
    position, config: meta.defaultConfig(), onError: 'stop',
  };
}

export { uid as shortId };
