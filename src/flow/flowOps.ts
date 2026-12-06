/** 对流程做修改的纯函数（不碰界面）：连线是否允许、删节点、复制节点、改节点。画布组件只负责调用它们。 */

import type { FlowGraph, FlowNode, NodeConfig } from './flowTypes';
import { nodeHandles, nodeMeta, shortId, uniqueTitle } from './nodeCatalog';
import { renameFieldRefs, renameNodeRefs } from './flowVariables';

/** 从 from 出发顺着连线能不能走到 to。 */
function reaches(flow: FlowGraph, from: string, to: string): boolean {
  const seen = new Set<string>([from]);
  const todo = [from];
  while (todo.length) {
    const current = todo.pop() as string;
    if (current === to) {
      return true;
    }
    for (const edge of flow.edges) {
      if (edge.source === current && !seen.has(edge.target)) {
        seen.add(edge.target);
        todo.push(edge.target);
      }
    }
  }
  return false;
}

/** 这条连线能不能连？不能的话返回中文原因。skipLoop=true 时不检查绕圈（拖线过程中只做轻量检查）。 */
export function connectionProblem(flow: FlowGraph, source: string, handle: string, target: string, skipLoop = false): string | null {
  const from = flow.nodes.find((node) => node.id === source);
  const to = flow.nodes.find((node) => node.id === target);
  if (!from || !to) {
    return '找不到要连的节点';
  }
  if (source === target) {
    return '节点不能连到它自己';
  }
  if (to.type === 'start') {
    return '「开始」是流程的入口，不能有连线连进来';
  }
  if (!nodeHandles(from).some((item) => item.id === handle)) {
    return `「${from.title}」是流程的终点，后面不能再接节点`;
  }
  if (flow.edges.some((edge) => edge.source === source && edge.sourceHandle === handle && edge.target === target)) {
    return '这两个节点之间已经有一条同样的连线了';
  }
  // 连回「循环」节点是受控的回头路（循环自己数着项数），和「用户选择」重来一样不算绕圈。
  if (!skipLoop && from.type !== 'choice' && to.type !== 'loop' && reaches(flow, target, source)) {
    return `这条连线会让流程绕圈（「${to.title}」后面又走回「${from.title}」），运行起来会死循环。想「不满意就重来」，请用「用户选择」节点连回去；想「每一项都处理一遍」，请用「循环」节点`;
  }
  return null;
}

/** 删掉一些节点以及和它们相连的线。「开始」不能删。 */
export function removeNodes(flow: FlowGraph, ids: string[]): FlowGraph {
  const doomed = new Set(ids.filter((id) => flow.nodes.find((node) => node.id === id)?.type !== 'start'));
  return {
    ...flow,
    nodes: flow.nodes.filter((node) => !doomed.has(node.id)),
    edges: flow.edges.filter((edge) => !doomed.has(edge.source) && !doomed.has(edge.target)),
  };
}

/** 复制一个节点（连线不复制），名称自动避开重名。 */
export function duplicateNode(flow: FlowGraph, id: string): { flow: FlowGraph; newId: string } | null {
  const node = flow.nodes.find((item) => item.id === id);
  if (!node || nodeMeta(node.type).singleton) {
    return null;
  }
  const config: NodeConfig = JSON.parse(JSON.stringify(node.config));
  // 选项、分支、类别带有各自的编号，复制后要换新的，免得和原节点混淆。
  for (const key of ['options', 'categories', 'conditions', 'branches']) {
    if (Array.isArray(config[key])) {
      config[key] = config[key].map((item: { id: string }) => ({ ...item, id: `${item.id.slice(0, 1)}${shortId()}` }));
    }
  }
  const copy: FlowNode = {
    ...node,
    id: `n${shortId()}${shortId()}`,
    title: uniqueTitle(node.title, flow.nodes.map((item) => item.title)),
    position: { x: node.position.x + 40, y: node.position.y + 60 },
    config,
  };
  return { flow: { ...flow, nodes: [...flow.nodes, copy] }, newId: copy.id };
}

export interface NodeChange {
  title?: string;
  desc?: string;
  onError?: FlowNode['onError'];
  config?: NodeConfig;
  rename?: [string, string];
}

/** 改一个节点：改名时同步更新别处的变量引用；输出字段改名同理；出口减少时删掉悬空的连线。 */
export function updateNode(flow: FlowGraph, id: string, change: NodeChange): FlowGraph {
  const before = flow.nodes.find((node) => node.id === id);
  if (!before) {
    return flow;
  }
  const after: FlowNode = {
    ...before,
    title: change.title ?? before.title,
    desc: change.desc ?? before.desc,
    onError: change.onError ?? before.onError,
    config: change.config ?? before.config,
  };
  let next: FlowGraph = { ...flow, nodes: flow.nodes.map((node) => (node.id === id ? after : node)) };
  if (after.title !== before.title) {
    next = renameNodeRefs(next, before.title, after.title);
  }
  if (change.rename) {
    next = renameFieldRefs(next, after.title, change.rename[0], change.rename[1]);
  }
  const handles = new Set(nodeHandles(after).map((item) => item.id));
  return { ...next, edges: next.edges.filter((edge) => edge.source !== id || handles.has(edge.sourceHandle)) };
}

/** 循环体连回「循环」节点的那些连线（画布上用虚线表示「回头路」）。 */
export function loopBackEdgeIds(flow: FlowGraph): Set<string> {
  const result = new Set<string>();
  for (const loop of flow.nodes.filter((node) => node.type === 'loop')) {
    const body = new Set<string>();
    const todo = flow.edges.filter((edge) => edge.source === loop.id && edge.sourceHandle === 'body').map((edge) => edge.target);
    while (todo.length) {
      const current = todo.pop() as string;
      if (current === loop.id || body.has(current)) {
        continue;
      }
      body.add(current);
      todo.push(...flow.edges.filter((edge) => edge.source === current).map((edge) => edge.target));
    }
    flow.edges.filter((edge) => edge.target === loop.id && body.has(edge.source)).forEach((edge) => result.add(edge.id));
  }
  return result;
}
