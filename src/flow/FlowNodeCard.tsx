/** 画布上的节点卡片：图标 + 名称 + 摘要；需要多个出口的节点（分支、选择、分类）每个出口一行。 */

import { memo, useEffect } from 'react';
import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react';
import { WarningFilled } from '@ant-design/icons';
import type { FlowNode } from './flowTypes';
import { nodeHandles, nodeMeta } from './nodeCatalog';

export interface FlowNodeData extends Record<string, unknown> {
  node: FlowNode;
  issues: number;
  summary: string[];
}

export type FlowRFNode = Node<FlowNodeData, 'flow'>;

function FlowNodeCard({ id, data, selected }: NodeProps<FlowRFNode>) {
  const { node, issues, summary } = data;
  const meta = nodeMeta(node.type);
  const handles = nodeHandles(node);
  const first = handles[0];
  const multi = handles.length > 1 || (first !== undefined && first.id !== 'out');
  const updateInternals = useUpdateNodeInternals();
  const handleKey = handles.map((item) => item.id).join('|');

  useEffect(() => {
    updateInternals(id);
  }, [id, handleKey, updateInternals]);

  const className = ['flow-node', selected ? 'flow-node-selected' : '', issues ? 'flow-node-error' : ''].filter(Boolean).join(' ');
  return (
    <div className={className} data-testid={`flow-node-${node.type}`} aria-label={`节点：${node.title}`}>
      {node.type === 'start' ? null : <Handle type="target" position={Position.Left} id="in" className="flow-handle" />}
      <div className="flow-node-head">
        <span className="flow-node-icon" style={{ background: meta.color }}>{meta.icon}</span>
        <div className="flow-node-title">
          <strong>{node.title || meta.label}</strong>
          <span>{meta.label}</span>
        </div>
        {issues ? (
          <span className="flow-node-badge" title={`${issues} 处需要处理`}>
            <WarningFilled /> {issues}
          </span>
        ) : null}
      </div>
      {summary.length ? (
        <div className="flow-node-body">
          {summary.map((line, index) => (
            <div key={index} className="flow-node-line">{line}</div>
          ))}
        </div>
      ) : null}
      {multi ? (
        <div className="flow-node-outs">
          {handles.map((item) => (
            <div key={item.id} className="flow-node-out">
              <span>{item.label}</span>
              <Handle type="source" position={Position.Right} id={item.id} className="flow-handle" />
            </div>
          ))}
        </div>
      ) : first ? (
        <Handle type="source" position={Position.Right} id={first.id} className="flow-handle" />
      ) : null}
    </div>
  );
}

export default memo(FlowNodeCard);
