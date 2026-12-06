/** 变量相关的工具：哪些变量能在某个节点里用、改名时同步更新引用、找出变量引用。 */

import type { FlowGraph, FlowNode } from './flowTypes';
import { loopItemFields, nodeMeta, nodeOutputs, systemVariables } from './nodeCatalog';

export const REF_PATTERN = /\{\{\s*([^{}.]+?)\s*\.\s*([^{}]+?)\s*\}\}/g;

export interface VariableGroup {
  /** 分组名：节点名称，或「系统」「全局」 */
  label: string;
  nodeType?: FlowNode['type'];
  options: Array<{ value: string; field: string }>;
}

export function refText(namespace: string, field: string) {
  return `{{${namespace}.${field}}}`;
}

/** 沿连线往回找，得到一个节点上游的所有节点编号。 */
export function upstreamIds(flow: FlowGraph, nodeId: string): Set<string> {
  const seen = new Set<string>();
  const todo = [nodeId];
  while (todo.length) {
    const current = todo.pop() as string;
    for (const edge of flow.edges) {
      if (edge.target === current && !seen.has(edge.source)) {
        seen.add(edge.source);
        todo.push(edge.source);
      }
    }
  }
  return seen;
}

/** 循环的「循环体」：从循环的「循环体」出口走到的所有节点（走回循环就停）。 */
export function loopBodyIds(flow: FlowGraph, loopId: string): Set<string> {
  const body = new Set<string>();
  const todo = flow.edges.filter((edge) => edge.source === loopId && edge.sourceHandle === 'body').map((edge) => edge.target);
  while (todo.length) {
    const current = todo.pop() as string;
    if (current === loopId || body.has(current)) {
      continue;
    }
    body.add(current);
    todo.push(...flow.edges.filter((edge) => edge.source === current).map((edge) => edge.target));
  }
  return body;
}

/** 某个节点里能引用的变量（下拉选择用）：上游节点的产出 + 系统变量 + 全局变量。 */
export function availableVariables(flow: FlowGraph, nodeId: string): VariableGroup[] {
  const upstream = upstreamIds(flow, nodeId);
  const groups: VariableGroup[] = [];
  for (const node of flow.nodes) {
    // 循环自己的「每一项收集什么」可以用到本项的变量（当前项、序号……），所以循环节点能引用自己。
    const ownLoop = node.id === nodeId && node.type === 'loop';
    if ((node.id === nodeId && !ownLoop) || (!ownLoop && !upstream.has(node.id)) || !node.title) {
      continue;
    }
    let fields = nodeOutputs(node);
    if (node.type === 'loop') {
      // 每一项自己的变量只能在循环体里用；「结果」要等循环结束后才有。
      const inBody = loopBodyIds(flow, node.id).has(nodeId);
      fields = ownLoop ? fields.filter((field) => loopItemFields.includes(field)) : fields.filter((field) => (inBody ? field !== '结果' : !loopItemFields.includes(field)));
    }
    if (fields.length) {
      groups.push({
        label: node.title,
        nodeType: node.type,
        options: fields.map((field) => ({ value: refText(node.title, field), field })),
      });
    }
  }
  groups.push({ label: '系统', options: systemVariables.map((field) => ({ value: refText('系统', field), field })) });
  if (flow.settings.variables.length) {
    groups.push({
      label: '全局',
      options: flow.settings.variables.map((item) => ({ value: refText('全局', item.key), field: item.key })),
    });
  }
  return groups;
}

/** 递归替换配置里所有文字。 */
function mapStrings<T>(value: T, convert: (text: string) => string): T {
  if (typeof value === 'string') {
    return convert(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => mapStrings(item, convert)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, mapStrings(item, convert)])) as T;
  }
  return value;
}

/** 节点改名后，把所有节点配置里的 {{旧名.xxx}} 同步改成 {{新名.xxx}}。 */
export function renameNodeRefs(flow: FlowGraph, oldTitle: string, newTitle: string): FlowGraph {
  if (!oldTitle || oldTitle === newTitle) {
    return flow;
  }
  const convert = (text: string) =>
    text.replace(REF_PATTERN, (whole, namespace: string, field: string) => (namespace === oldTitle ? refText(newTitle, field) : whole));
  return { ...flow, nodes: flow.nodes.map((node) => ({ ...node, config: mapStrings(node.config, convert) })) };
}

/** 某个节点的输出字段改名（比如表单字段的变量名）后，同步更新引用。 */
export function renameFieldRefs(flow: FlowGraph, nodeTitle: string, oldField: string, newField: string): FlowGraph {
  if (!oldField || oldField === newField) {
    return flow;
  }
  const convert = (text: string) =>
    text.replace(REF_PATTERN, (whole, namespace: string, field: string) =>
      namespace === nodeTitle && field === oldField ? refText(nodeTitle, newField) : whole);
  return { ...flow, nodes: flow.nodes.map((node) => ({ ...node, config: mapStrings(node.config, convert) })) };
}

/** 节点类型对应的显示名（变量下拉里用）。 */
export function groupTypeLabel(type?: FlowNode['type']) {
  return type ? nodeMeta(type).label : '';
}
