/** Chat Flow 的数据类型。和后端 flow_schema.py / flow_nodes.py 的格式一一对应（键用驼峰）。 */

import type { FormField } from '../appDomain';

export type NodeType =
  | 'start' | 'form' | 'choice' | 'knowledge' | 'doc_parse' | 'llm' | 'classify' | 'extract'
  | 'tool' | 'branch' | 'text_join' | 'reply' | 'handoff' | 'end' | 'loop' | 'parallel' | 'join';

/** 节点库里的分类 */
export type NodeCategory = 'basic' | 'ai' | 'knowledge' | 'logic' | 'interact' | 'external';

export interface ChoiceOption { id: string; label: string }
export interface Category { id: string; label: string; hint: string }
export interface ParallelBranch { id: string; label: string }
export type LoopSplit = 'files' | 'lines' | 'blocks' | 'separator' | 'json';
export interface ExtractField { key: string; hint: string }

export type Operator = 'eq' | 'ne' | 'contains' | 'not_contains' | 'starts_with' | 'gt' | 'lt' | 'empty' | 'not_empty';
export interface Rule { left: string; op: Operator; right: string }
export interface Condition { id: string; label: string; match: 'all' | 'any'; rules: Rule[] }

/** 每种节点的配置；用宽松的字典类型承载，具体字段由各节点的表单读写。 */
export type NodeConfig = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export interface FlowNode {
  id: string;
  type: NodeType;
  title: string;
  desc: string;
  position: { x: number; y: number };
  config: NodeConfig;
  onError: 'stop' | 'retry';
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle: string;
}

export interface GlobalVariable { key: string; label: string; defaultValue: string }

export interface FlowGraph {
  schemaVersion: number;
  nodes: FlowNode[];
  edges: FlowEdge[];
  settings: { variables: GlobalVariable[] };
}

export interface FlowIssue {
  level: 'error' | 'warning';
  nodeId: string | null;
  edgeId: string | null;
  message: string;
}

export type { FormField };
