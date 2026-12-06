/** 自动整理：把节点按「从左到右一层一层」排开，连线尽量不交叉。不依赖任何布局库。 */

import type { FlowGraph } from './flowTypes';
import { nodeHandles } from './nodeCatalog';

const COLUMN_GAP = 340;
const ROW_GAP = 36;

/** 估算节点卡片高度：每多一个出口多一行。 */
export function estimateHeight(handles: number): number {
  return 96 + Math.max(handles - 1, 0) * 30;
}

/** 从「开始」深度优先走一遍，找出「回头路」连线（用户选择连回前面）。 */
function backEdgeIds(flow: FlowGraph, startId: string): Set<string> {
  const back = new Set<string>();
  const state = new Map<string, number>();
  const stack: Array<[string, number]> = [[startId, 0]];
  state.set(startId, 1);
  while (stack.length) {
    const [id, index] = stack.pop() as [string, number];
    const edges = flow.edges.filter((edge) => edge.source === id);
    if (index < edges.length) {
      stack.push([id, index + 1]);
      const edge = edges[index];
      if (!edge) {
        continue;
      }
      if (state.get(edge.target) === 1) {
        back.add(edge.id);
      } else if (!state.has(edge.target)) {
        state.set(edge.target, 1);
        stack.push([edge.target, 0]);
      }
    } else {
      state.set(id, 2);
    }
  }
  return back;
}

/** 返回整理后的流程（只改节点位置）。 */
export function autoLayout(flow: FlowGraph): FlowGraph {
  const start = flow.nodes.find((node) => node.type === 'start') ?? flow.nodes[0];
  if (!start) {
    return flow;
  }
  const skip = backEdgeIds(flow, start.id);
  const edges = flow.edges.filter((edge) => !skip.has(edge.id));
  const layer = new Map<string, number>();
  const indegree = new Map<string, number>(flow.nodes.map((node) => [node.id, 0]));
  edges.forEach((edge) => indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1));
  const queue = flow.nodes.filter((node) => (indegree.get(node.id) ?? 0) === 0).map((node) => node.id);
  queue.forEach((id) => layer.set(id, 0));
  while (queue.length) {
    const id = queue.shift() as string;
    for (const edge of edges.filter((item) => item.source === id)) {
      layer.set(edge.target, Math.max(layer.get(edge.target) ?? 0, (layer.get(id) ?? 0) + 1));
      indegree.set(edge.target, (indegree.get(edge.target) ?? 0) - 1);
      if (indegree.get(edge.target) === 0) {
        queue.push(edge.target);
      }
    }
  }
  const columns = new Map<number, string[]>();
  flow.nodes.forEach((node) => {
    const index = layer.get(node.id) ?? 0;
    columns.set(index, [...(columns.get(index) ?? []), node.id]);
  });
  const rowOf = new Map<string, number>();
  const position = new Map<string, { x: number; y: number }>();
  [...columns.keys()].sort((a, b) => a - b).forEach((index) => {
    const ids = columns.get(index) as string[];
    // 同一列里按「上游节点的平均高低」排序，减少连线交叉。
    const weight = (id: string) => {
      const parents = edges.filter((edge) => edge.target === id).map((edge) => rowOf.get(edge.source) ?? 0);
      return parents.length ? parents.reduce((sum, item) => sum + item, 0) / parents.length : 0;
    };
    ids.sort((a, b) => weight(a) - weight(b));
    const heights = ids.map((id) => {
      const node = flow.nodes.find((item) => item.id === id);
      return estimateHeight(node ? nodeHandles(node).length : 1);
    });
    const total = heights.reduce((sum, item) => sum + item, 0) + ROW_GAP * (ids.length - 1);
    let y = -total / 2;
    ids.forEach((id, row) => {
      const height = heights[row] ?? 0;
      position.set(id, { x: index * COLUMN_GAP, y: Math.round(y) });
      rowOf.set(id, y + height / 2);
      y += height + ROW_GAP;
    });
  });
  return { ...flow, nodes: flow.nodes.map((node) => ({ ...node, position: position.get(node.id) ?? node.position })) };
}

/** 让选中的节点按某个方向对齐（左对齐 / 顶对齐 / 水平居中 / 垂直居中）。 */
export function alignNodes(flow: FlowGraph, ids: string[], mode: 'left' | 'top' | 'centerX' | 'centerY'): FlowGraph {
  const picked = flow.nodes.filter((node) => ids.includes(node.id));
  if (picked.length < 2) {
    return flow;
  }
  const average = (values: number[]) => values.reduce((sum, item) => sum + item, 0) / values.length;
  const target =
    mode === 'left' ? Math.min(...picked.map((node) => node.position.x))
    : mode === 'top' ? Math.min(...picked.map((node) => node.position.y))
    : mode === 'centerX' ? average(picked.map((node) => node.position.x))
    : average(picked.map((node) => node.position.y));
  return {
    ...flow,
    nodes: flow.nodes.map((node) => {
      if (!ids.includes(node.id)) {
        return node;
      }
      const x = mode === 'left' || mode === 'centerX' ? Math.round(target) : node.position.x;
      const y = mode === 'top' || mode === 'centerY' ? Math.round(target) : node.position.y;
      return { ...node, position: { x, y } };
    }),
  };
}
