/** 右侧属性面板：选中一个节点后，用表单改它的名称、说明和各项设置（不用写 JSON）。 */

import { BugOutlined, CopyOutlined, DeleteOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Select, Tag, Typography } from 'antd';
import type { KnowledgeBase, ModelConfig } from '../domain';
import type { Tool } from '../toolsDomain';
import type { FlowGraph, FlowIssue, FlowNode, NodeConfig } from './flowTypes';
import { availableVariables, refText } from './flowVariables';
import { nodeMeta, nodeOutputs } from './nodeCatalog';
import { ClassifyForm, ExtractForm, KnowledgeForm, LlmForm } from './forms/aiForms';
import { ChoiceForm, DocParseForm, EndForm, FormNodeForm, HandoffForm, ReplyForm, StartForm, TextJoinForm } from './forms/basicForms';
import { BranchForm, ToolForm } from './forms/logicForms';
import { JoinForm, LoopForm, ParallelForm } from './forms/flowControlForms';
import { FieldRow, type FormCtx } from './forms/shared';

export interface NodePatch {
  title?: string;
  desc?: string;
  onError?: FlowNode['onError'];
  config?: NodeConfig;
  /** 节点某个输出字段改名：[旧名, 新名] */
  rename?: [string, string];
}

interface Props {
  node: FlowNode;
  flow: FlowGraph;
  issues: FlowIssue[];
  models: ModelConfig[];
  knowledgeBases: KnowledgeBase[];
  tools: Tool[];
  onPatch: (patch: NodePatch) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDebug: () => void;
}

/** 需要真人填写、或只是起止标记的节点，单独跑没有意义 */
const notSingle = new Set(['start', 'end', 'form', 'choice', 'loop', 'parallel', 'join']);
const retryable = new Set(['knowledge', 'doc_parse', 'llm', 'classify', 'extract', 'tool']);

function renderForm(node: FlowNode, ctx: FormCtx) {
  switch (node.type) {
    case 'start': return <StartForm ctx={ctx} />;
    case 'form': return <FormNodeForm ctx={ctx} />;
    case 'choice': return <ChoiceForm ctx={ctx} />;
    case 'knowledge': return <KnowledgeForm ctx={ctx} />;
    case 'doc_parse': return <DocParseForm ctx={ctx} />;
    case 'llm': return <LlmForm ctx={ctx} />;
    case 'classify': return <ClassifyForm ctx={ctx} />;
    case 'extract': return <ExtractForm ctx={ctx} />;
    case 'tool': return <ToolForm ctx={ctx} />;
    case 'branch': return <BranchForm ctx={ctx} />;
    case 'text_join': return <TextJoinForm ctx={ctx} />;
    case 'reply': return <ReplyForm ctx={ctx} />;
    case 'handoff': return <HandoffForm ctx={ctx} />;
    case 'loop': return <LoopForm ctx={ctx} />;
    case 'parallel': return <ParallelForm ctx={ctx} />;
    case 'join': return <JoinForm ctx={ctx} />;
    default: return <EndForm />;
  }
}

export default function NodeConfigPanel({ node, flow, issues, models, knowledgeBases, tools, onPatch, onDuplicate, onDelete, onDebug }: Props) {
  const meta = nodeMeta(node.type);
  const mine = issues.filter((item) => item.nodeId === node.id);
  const outputs = nodeOutputs(node);
  const ctx: FormCtx = {
    node,
    flow,
    groups: availableVariables(flow, node.id),
    models,
    knowledgeBases,
    tools,
    setConfig: (patch, rename) => onPatch({ config: { ...node.config, ...patch }, rename }),
  };
  return (
    <aside className="flow-side node-panel" aria-label="节点设置" data-testid="node-panel">
      <div className="flow-side-head">
        <span className="flow-node-icon" style={{ background: meta.color }}>{meta.icon}</span>
        <strong>{meta.label}</strong>
      </div>
      <div className="node-panel-body">
      <Typography.Paragraph type="secondary" className="small-text">{meta.description}</Typography.Paragraph>
      {mine.length ? (
        <Alert
          showIcon
          type={mine.some((item) => item.level === 'error') ? 'error' : 'warning'}
          className="flow-gap"
          title={<div>{mine.map((item, index) => <div key={index}>{item.message}</div>)}</div>}
        />
      ) : null}
      <FieldRow label="节点名称" hint="别的节点用这个名字引用它的输出；改名后引用会自动跟着改">
        <Input
          value={node.title}
          maxLength={30}
          aria-label="节点名称"
          status={node.title.trim() ? undefined : 'error'}
          onChange={(event) => onPatch({ title: event.target.value })}
        />
      </FieldRow>
      <FieldRow label="备注" hint="给同事看的说明（选填）">
        <Input value={node.desc} maxLength={100} aria-label="备注" onChange={(event) => onPatch({ desc: event.target.value })} />
      </FieldRow>
      {renderForm(node, ctx)}
      {outputs.length ? (
        <FieldRow label="这个节点会产出" hint="在后面的节点里点「插入变量」就能选到">
          <div className="flow-chips">
            {outputs.map((field) => <Tag key={field}>{refText(node.title, field)}</Tag>)}
          </div>
        </FieldRow>
      ) : null}
      {retryable.has(node.type) ? (
        <FieldRow label="出错时" hint="比如模型超时、工具调用失败">
          <Select
            value={node.onError}
            aria-label="出错时"
            className="full-width"
            options={[{ value: 'stop', label: '终止流程并提示' }, { value: 'retry', label: '自动重试 2 次，仍失败再终止' }]}
            onChange={(onError) => onPatch({ onError })}
          />
        </FieldRow>
      ) : null}
      </div>
      <div className="node-panel-foot">
        <Button size="small" icon={<CopyOutlined />} aria-label="复制" disabled={meta.singleton} onClick={onDuplicate}>复制</Button>
        {notSingle.has(node.type) ? null : (
          <Button size="small" icon={<BugOutlined />} onClick={onDebug} data-testid="node-step-test">只测这一步</Button>
        )}
        <Button size="small" danger icon={<DeleteOutlined />} aria-label="删除节点" className="node-panel-delete" disabled={node.type === 'start'} onClick={onDelete}>
          删除节点
        </Button>
      </div>
    </aside>
  );
}
