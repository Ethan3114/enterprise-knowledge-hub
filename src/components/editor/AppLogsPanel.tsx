import { useEffect, useState } from 'react';
import { DislikeFilled, LikeFilled } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import { Alert, App, Button, Descriptions, Drawer, Input, Segmented, Select, Table, Tag, Typography } from 'antd';
import { ApiError, api } from '../../api';
import { shortTime } from '../../appDomain';
import { handoffStatusLabels } from '../../handoffDomain';
import type { AppLog, AppLogDetail, LogOutcome } from '../../enterprise';

const outcomeColors: Record<string, string> = { ok: 'success', nohit: 'warning', failed: 'error', handoff: 'processing' };

type FilterKey = '' | 'bad' | 'nohit' | 'failed';

/** 「对话日志」标签：这个应用被谁在哪个渠道问过什么、答得怎么样；点一行看完整的执行过程。 */
export default function AppLogsPanel({ appId }: { appId: string }) {
  const [filter, setFilter] = useState<FilterKey>('');
  const [channel, setChannel] = useState('');
  const [range, setRange] = useState('30d');
  const [keyword, setKeyword] = useState('');
  const [items, setItems] = useState<AppLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [detail, setDetail] = useState<AppLogDetail | null>(null);
  // 从人工接管台点「查看运行日志」进来时，地址里带着 log=编号，直接打开那一条。
  const [searchParams] = useSearchParams();
  const wantedLog = searchParams.get('log');

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ range });
      if (filter) {
        params.set('filter', filter);
      }
      if (channel) {
        params.set('channel', channel);
      }
      if (keyword.trim()) {
        params.set('q', keyword.trim());
      }
      setLoading(true);
      void api<{ items: AppLog[] }>(`/apps/${appId}/logs?${params.toString()}`)
        .then((result) => {
          if (active) {
            setItems(result.items);
            setError(false);
          }
        })
        .catch(() => active && setError(true))
        .finally(() => active && setLoading(false));
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [appId, filter, channel, range, keyword]);

  useEffect(() => {
    if (wantedLog) {
      void api<AppLogDetail>(`/logs/${wantedLog}`).then(setDetail).catch(() => setDetail(null));
    }
  }, [wantedLog]);

  const openDetail = async (id: string) => {
    try {
      setDetail(await api<AppLogDetail>(`/logs/${id}`));
    } catch {
      setDetail(null);
    }
  };

  return (
    <>
      <div className="log-filters">
        <Segmented<FilterKey>
          value={filter}
          onChange={setFilter}
          options={[
            { value: '', label: '全部' },
            { value: 'bad', label: '点踩' },
            { value: 'nohit', label: '未命中' },
            { value: 'failed', label: '出错' },
          ]}
        />
        <Select
          value={channel}
          onChange={setChannel}
          aria-label="按渠道筛选"
          style={{ width: 130 }}
          options={[
            { value: '', label: '全部渠道' },
            { value: 'workbench', label: '工作台' },
            { value: 'chat', label: '在线对话' },
            { value: 'debug', label: '调试' },
            { value: 'api', label: 'API 调用' },
            { value: 'share', label: '分享链接' },
            { value: 'eval', label: '评测' },
          ]}
        />
        <Select
          value={range}
          onChange={setRange}
          aria-label="时间范围"
          style={{ width: 130 }}
          options={[
            { value: 'today', label: '今天' },
            { value: '7d', label: '近 7 天' },
            { value: '30d', label: '近 30 天' },
            { value: '90d', label: '近 90 天' },
            { value: 'all', label: '全部时间' },
          ]}
        />
        <Input.Search allowClear placeholder="搜索提问内容" aria-label="搜索日志" style={{ maxWidth: 260 }} value={keyword} onChange={(event) => setKeyword(event.target.value)} />
      </div>
      {error ? <Alert showIcon type="error" title="暂时没有读到日志" className="page-alert" /> : null}
      <Table<AppLog>
        rowKey="id"
        size="middle"
        loading={loading}
        dataSource={items}
        pagination={{ pageSize: 10, hideOnSinglePage: true }}
        locale={{ emptyText: '这个范围内还没有对话记录' }}
        onRow={(row) => ({ onClick: () => void openDetail(row.id), style: { cursor: 'pointer' } })}
        columns={[
          { title: '时间', width: 120, render: (_, row) => shortTime(row.createdAt) },
          { title: '提问', dataIndex: 'question', ellipsis: true },
          { title: '用户', dataIndex: 'userName', width: 100, render: (value: string) => value || '—' },
          { title: '渠道', dataIndex: 'channelLabel', width: 90 },
          { title: '版本', width: 70, render: (_, row) => (row.appVersion ? `v${row.appVersion}` : '草稿') },
          { title: '轮次', dataIndex: 'turns', width: 70 },
          { title: 'Token', dataIndex: 'tokens', width: 80 },
          {
            title: '结果',
            width: 110,
            render: (_, row) => (row.outcome ? <Tag color={outcomeColors[row.outcome]}>{row.outcomeLabel}</Tag> : '—'),
          },
          {
            title: '反馈',
            width: 70,
            render: (_, row) =>
              row.feedback === 'up' ? <LikeFilled style={{ color: '#1b9a6c' }} aria-label="点赞" /> : row.feedback === 'down' ? <DislikeFilled style={{ color: '#d14343' }} aria-label="点踩" /> : '—',
          },
        ]}
      />
      <Drawer open={detail !== null} title="执行详情" size={520} onClose={() => setDetail(null)} destroyOnHidden>
        {detail ? <LogDetail detail={detail} /> : null}
      </Drawer>
    </>
  );
}

/** 把这条对话加进评测集：问题原样带过去，期望要点可以现在写，也可以以后到「评测」标签再补。 */
function AddToEval({ detail }: { detail: AppLogDetail }) {
  const { message: messageApi } = App.useApp();
  const [expected, setExpected] = useState('');
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  const add = async () => {
    setAdding(true);
    try {
      const result = await api<{ created: boolean }>(`/logs/${detail.id}/add-to-eval`, {
        method: 'POST',
        body: JSON.stringify({ expected: expected.trim() }),
      });
      setAdded(true);
      messageApi.success(result.created ? '已加入评测集，记得到「评测」标签补上期望要点' : '评测集里已经有这道题了');
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '加入失败');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="log-add-eval">
      <Typography.Title level={5}>加入评测集</Typography.Title>
      <Input.TextArea
        value={expected}
        onChange={(event) => setExpected(event.target.value)}
        autoSize={{ minRows: 2, maxRows: 4 }}
        maxLength={1000}
        aria-label="期望要点"
        placeholder="好的回答应该说到什么？（可不填，以后再补）"
      />
      <Button type="primary" loading={adding} disabled={added} onClick={() => void add()} style={{ marginTop: 8 }}>
        {added ? '已加入评测集' : '加入评测集'}
      </Button>
    </div>
  );
}

function LogDetail({ detail }: { detail: AppLogDetail }) {
  const outcome = detail.outcome as LogOutcome;
  return (
    <>
      <Descriptions
        column={1}
        size="small"
        items={[
          { key: 'q', label: '提问', children: detail.question },
          { key: 'u', label: '用户', children: detail.userName || '—' },
          { key: 'c', label: '渠道 / 版本', children: `${detail.channelLabel} · ${detail.appVersion ? `v${detail.appVersion}` : '草稿'}` },
          { key: 'm', label: '模型', children: detail.modelName || '—' },
          { key: 'k', label: '知识库', children: detail.knowledgeBaseNames || '—' },
          { key: 'o', label: '结果', children: outcome ? detail.outcomeLabel : '—' },
          ...(detail.handoff
            ? [{
                key: 'h',
                label: '转人工进度',
                children: `${handoffStatusLabels[detail.handoff.status]}${detail.handoff.assigneeName ? ` · ${detail.handoff.assigneeName}` : ''}`,
              }]
            : []),
          { key: 't', label: 'Token', children: `${detail.promptTokens} 输入 + ${detail.completionTokens} 输出` },
          { key: 'd', label: '耗时', children: `${detail.durationMs} 毫秒` },
          { key: 'i', label: 'Trace 编号', children: <Typography.Text copyable>{detail.traceId}</Typography.Text> },
        ]}
      />
      {detail.error ? <Alert showIcon type="error" title={detail.error} style={{ margin: '12px 0' }} /> : null}
      {detail.trace ? (
        <>
          <Typography.Title level={5}>执行步骤</Typography.Title>
          {detail.trace.steps.length ? (
            detail.trace.steps.map((step) => (
              <div key={step.id} className="log-trace-step">
                <Tag color={step.status === 'done' ? 'success' : step.status === 'failed' ? 'error' : 'processing'}>{step.name}</Tag>
                <span>{step.detail}{step.durationMs !== null ? `（${step.durationMs} 毫秒）` : ''}</span>
              </div>
            ))
          ) : (
            <Typography.Text type="secondary">这次没有检索知识库</Typography.Text>
          )}
          {detail.trace.citations.length ? (
            <>
              <Typography.Title level={5}>命中的资料</Typography.Title>
              {detail.trace.citations.map((citation, index) => (
                <div key={`${citation.documentName}-${index}`} className="log-trace-step">
                  <span>
                    {citation.documentName} · {citation.location}
                    {citation.semanticScore !== null ? `（相似度 ${citation.semanticScore.toFixed(2)}）` : ''}
                  </span>
                </div>
              ))}
            </>
          ) : null}
          <Typography.Title level={5}>回答</Typography.Title>
          <div className="log-answer">{detail.trace.answer || '（没有回答内容）'}</div>
        </>
      ) : (
        <Typography.Text type="secondary">这条日志没有保存执行明细。</Typography.Text>
      )}
      {detail.channel !== 'eval' ? <AddToEval detail={detail} /> : null}
    </>
  );
}
