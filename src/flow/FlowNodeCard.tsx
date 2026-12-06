/** 画布上的节点卡片：图标 + 名称 + 摘要；需要多个出口的节点（分支、选择、分类）每个出口一行。 */

import { memo, useEffect } from 'react';
import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react';
import { CheckCircleFilled, ClockCircleFilled, CloseCircleFilled, LoadingOutlined, WarningFilled } from '@ant-design/icons';
import type { FlowNode } from './flowTypes';
import type { NodeRunInfo } from './flowRun';
import { nodeHandles, nodeMeta } from './nodeCatalog';

export interface FlowNodeData extends Record<string, unknown> {
  node: FlowNode;
  issues: number;
  summary: string[];
  /** 运行调试时这个节点的状态和输出摘要；没运行就没有 */
  run?: NodeRunInfo;
}

const runIcons = {
  running: <LoadingOutlined />,
  done: <CheckCircleFilled style={{ color: '#34c759' }} />,
  failed: <CloseCircleFilled style={{ color: '#ff3b30' }} />,
  waiting: <ClockCircleFilled style={{ color: '#ff9500' }} />,
};
const runLabels = { running: '运行中…', done: '已完成', failed: '出错了', waiting: '等你答复' };

export type FlowRFNode = Node<FlowNodeData, 'flow'>;

function FlowNodeCard({ id, data, selected }: NodeProps<FlowRFNode>) {
  const { node, issues, summary, run } = data;
  const meta = nodeMeta(node.type);
  const handles = nodeHandles(node);
  const first = handles[0];
  const multi = handles.length > 1 || (first !== undefined && first.id !== 'out');
  const updateInternals = useUpdateNodeInternals();
  const handleKey = handles.map((item) => item.id).join('|');

  useEffect(() => {
    updateInternals(id);
  }, [id, handleKey, updateInternals]);

  const className = ['flow-node', selected ? 'flow-node-selected' : '', issues ? 'flow-node-error' : '', run ? `flow-node-run-${run.status}` : ''].filter(Boolean).join(' ');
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
      {run ? (
        <div className="flow-node-runinfo" data-testid={`flow-node-run-${run.status}`}>
          {runIcons[run.status]}
          <span className="flow-node-runinfo-text">{run.status === 'running' && run.detail ? run.detail : (run.output || run.detail || runLabels[run.status])}</span>
          {run.runs > 1 ? <span className="flow-node-runcount" data-testid="flow-node-runcount">×{run.runs}</span> : null}
          {run.durationMs !== null && run.status !== 'running' ? <span className="flow-node-runtime">{(run.durationMs / 1000).toFixed(1)}s</span> : null}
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
