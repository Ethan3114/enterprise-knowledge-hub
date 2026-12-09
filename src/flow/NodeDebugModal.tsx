/**
 * 「只测这一步」：只跑选中的这一个节点，看输入和输出。
 * 这个节点引用了别的节点的结果（上游没有真的跑），所以先让用户给每个引用填一份输入，再运行。
 */

import { useEffect, useState } from 'react';
import { Alert, Button, Input, Modal, Spin, Tag, Typography } from 'antd';
import { ApiError, api } from '../api';
import type { FlowGraph, FlowNode } from './flowTypes';

interface Need { title: string; field: string; key: string }
interface DebugResult {
  needs: Need[];
  ok: boolean;
  error: string;
  outputs: Record<string, string>;
  handle: string;
  detail: string;
  output: string;
  reply: string;
  durationMs: number;
}

interface Props {
  appId: string;
  flow: FlowGraph;
  node: FlowNode | null;
  onClose: () => void;
}

export default function NodeDebugModal({ appId, flow, node, onClose }: Props) {
  const [needs, setNeeds] = useState<Need[] | null>(null);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [result, setResult] = useState<DebugResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const call = async (values: Record<string, string>) => {
    return api<DebugResult>(`/apps/${appId}/flow/debug-node`, { method: 'POST', body: JSON.stringify({ flow, nodeId: node?.id, inputs: values }) });
  };

  useEffect(() => {
    if (!node) {
      return;
    }
    setNeeds(null);
    setInputs({});
    setResult(null);
    setError('');
    // 先问后端这个节点引用了哪些上游变量（needsOnly 不会真的运行节点）。
    api<{ needs: Need[] }>(`/apps/${appId}/flow/debug-node`, { method: 'POST', body: JSON.stringify({ flow, nodeId: node.id, needsOnly: true }) })
      .then((response) => setNeeds(response.needs))
      .catch((failure) => setError(failure instanceof ApiError ? failure.message : '读取失败'));
  }, [node?.id, appId]);

  const run = async () => {
    setRunning(true);
    setError('');
    try {
      setResult(await call(inputs));
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : '运行失败');
    } finally {
      setRunning(false);
    }
  };

  return (
    <Modal open={Boolean(node)} title={node ? `只测这一步：${node.title}` : ''} onCancel={onClose} footer={null} width={520} destroyOnHidden>
      {error ? <Alert type="error" showIcon title={error} /> : null}
      {needs === null && !error ? <Spin /> : null}
      {needs ? (
        <>
          <Typography.Paragraph type="secondary" className="small-text">
            只跑这一个节点，看它的输入和输出，不会跑整张图。
            {needs.length ? '它引用了上游的结果，请先填一份输入：' : '这一步没有要填的输入，可以直接运行。'}
          </Typography.Paragraph>
          <Typography.Text strong>输入</Typography.Text>
          <div className="node-debug-needs">
            {needs.length ? needs.map((item) => (
              <div key={item.key}>
                <Typography.Text strong className="small-text">{item.title} 的「{item.field}」</Typography.Text>
                <Input.TextArea
                  value={inputs[item.key] ?? ''}
                  onChange={(event) => setInputs((current) => ({ ...current, [item.key]: event.target.value }))}
                  aria-label={`${item.title}.${item.field}`}
                  autoSize={{ minRows: 1, maxRows: 5 }}
                />
              </div>
            )) : <Typography.Text type="secondary" className="small-text">没有引用上游节点。</Typography.Text>}
          </div>
          <Button type="primary" loading={running} onClick={() => void run()} data-testid="node-debug-run">运行这一步</Button>
        </>
      ) : null}
      {result ? (
        <div className="node-debug-result" data-testid="node-debug-result">
          <div>
            <Tag color={result.ok ? 'success' : 'error'}>{result.ok ? '运行成功' : '运行失败'}</Tag>
            <Typography.Text type="secondary" className="small-text">用时 {(result.durationMs / 1000).toFixed(1)} 秒</Typography.Text>
            {result.handle && result.handle !== 'out' ? <Tag color="blue">走出口：{result.handle}</Tag> : null}
          </div>
          {result.error ? <Alert type="error" showIcon title={result.error} /> : null}
          {result.ok ? (
            <>
              <Typography.Text strong>输出</Typography.Text>
              {Object.keys(result.outputs).length ? (
                <dl className="node-debug-outputs">
                  {Object.entries(result.outputs).map(([key, value]) => (
                    <div key={key}>
                      <dt>{key}</dt>
                      <dd>{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              ) : <Typography.Paragraph type="secondary">{result.output || result.detail || '这一步没有产出文字'}</Typography.Paragraph>}
              {result.reply ? <Typography.Text>回复内容：{result.reply}</Typography.Text> : null}
            </>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
