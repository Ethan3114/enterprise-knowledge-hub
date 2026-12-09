/** 「运行记录」：这个应用最近的运行（对话、调试、评测都在）。点一条回看那一次的每一步，不替换正在进行的调试。 */

import { useCallback, useEffect, useState } from 'react';
import { ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Empty, Spin, Tag, Typography } from 'antd';
import { ApiError, api } from '../api';
import type { RunSummary } from './flowRun';

const modeLabels: Record<RunSummary['mode'], string> = { chat: '对话', debug: '调试', eval: '评测', node: '单节点' };
const statusLabels: Record<RunSummary['status'], { text: string; color: string }> = {
  running: { text: '运行中', color: 'processing' },
  waiting: { text: '等待中', color: 'warning' },
  done: { text: '完成', color: 'success' },
  failed: { text: '失败', color: 'error' },
  cancelled: { text: '已取消', color: 'default' },
};

function clock(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

interface Props {
  appId: string;
  /** 每次运行结束后 +1，列表跟着刷新 */
  refreshKey: number;
  activeId: string | null;
  onOpen: (runId: string) => void;
}

export default function RunRecords({ appId, refreshKey, activeId, onOpen }: Props) {
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setRuns(await api<RunSummary[]>(`/apps/${appId}/flow-runs?limit=30`));
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : '读取失败');
    }
  }, [appId]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  if (error) {
    return <Alert type="error" showIcon title={error} />;
  }
  if (!runs) {
    return <Spin />;
  }
  return (
    <div className="run-records" data-testid="run-records">
      <div className="run-records-head">
        <Typography.Text type="secondary">最近 {runs.length} 次运行</Typography.Text>
        <Button size="small" type="text" icon={<ReloadOutlined />} onClick={() => void load()} aria-label="刷新记录" />
      </div>
      {runs.length ? (
        runs.map((run) => (
          <button key={run.id} type="button" className={run.id === activeId ? 'run-record run-record-active' : 'run-record'} onClick={() => onOpen(run.id)}>
            <div className="run-record-top">
              <Tag>{modeLabels[run.mode] ?? run.mode}</Tag>
              <Tag color={statusLabels[run.status]?.color}>{statusLabels[run.status]?.text ?? run.status}</Tag>
              <span className="run-record-time">{clock(run.createdAt)}</span>
            </div>
            <div className="run-record-question">{run.question || '（没有输入问题）'}</div>
            <div className="run-record-meta">
              {run.nodeCount} 步 · {(run.durationMs / 1000).toFixed(1)} 秒{run.error ? ` · ${run.error}` : ''}
            </div>
          </button>
        ))
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有运行记录" />
      )}
    </div>
  );
}
