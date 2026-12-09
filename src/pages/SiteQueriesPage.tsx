import { useEffect, useState } from 'react';
import { Alert, Button, Card, DatePicker, Empty, Select, Space, Table, Typography } from 'antd';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api';
import PageFrame from '../components/PageFrame';
import type { LogQuery } from '../domain';
import { useAppState } from '../state/AppState';

const { RangePicker } = DatePicker;

/** 把后端的时间收成「哪一天」。这张表不显示钟点。 */
function dayLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value.slice(0, 10);
  }
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 耗时：不到一秒用毫秒，其余用秒。 */
function durationLabel(ms: number) {
  if (ms < 1000) {
    return `${ms} 毫秒`;
  }
  const seconds = ms / 1000;
  return `${seconds >= 10 ? Math.round(seconds) : seconds.toFixed(1)} 秒`;
}

function queryString(filters: { from?: string; to?: string; knowledgeBaseId?: string }) {
  const params = new URLSearchParams();
  if (filters.from) {
    params.set('from', filters.from);
  }
  if (filters.to) {
    params.set('to', filters.to);
  }
  if (filters.knowledgeBaseId) {
    params.set('knowledgeBaseId', filters.knowledgeBaseId);
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

/**
 * 全站每一次提问。只给管理员。
 * 日期和知识库是这张表自己的，不写进看板的「近 7 天 / 近 30 天」。
 * 数据来自 GET /api/logs/queries（最多 200 条）。
 */
export default function SiteQueriesPage() {
  const { data } = useAppState();
  const [from, setFrom] = useState<string>();
  const [to, setTo] = useState<string>();
  const [knowledgeBaseId, setKnowledgeBaseId] = useState<string>();
  const [queries, setQueries] = useState<LogQuery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void api<LogQuery[]>(`/logs/queries${queryString({ from, to, knowledgeBaseId })}`)
      .then((rows) => {
        if (active) {
          setQueries(rows);
        }
      })
      .catch((reason: unknown) => {
        if (!active) {
          return;
        }
        setQueries([]);
        setError(reason instanceof ApiError ? reason.message : '暂时没有读到提问记录');
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [from, to, knowledgeBaseId]);

  return (
    <PageFrame
      title="每一次提问"
      description="全站每一次提问：哪天、哪个知识库、问了什么、用了多少字、花了多久。这里的筛选不影响看板上的图。"
      titleExtra={
        <Link to="/insights">
          <Button>返回看板</Button>
        </Link>
      }
    >
      {error ? <Alert showIcon type="error" className="page-alert" title={error} /> : null}
      <Card className="filter-card site-query-filters">
        <Space wrap size={12}>
          <RangePicker
            aria-label="筛选提问日期"
            onChange={(values) => {
              const start = values?.[0];
              const end = values?.[1];
              setFrom(start ? start.format('YYYY-MM-DD') : undefined);
              setTo(end ? end.format('YYYY-MM-DD') : undefined);
            }}
          />
          <Select
            allowClear
            className="site-query-kb"
            placeholder="全部知识库"
            aria-label="按知识库筛选"
            options={data.knowledgeBases.map((knowledgeBase) => ({ value: knowledgeBase.id, label: knowledgeBase.name }))}
            onChange={(value) => setKnowledgeBaseId(value || undefined)}
          />
        </Space>
      </Card>
      <Table<LogQuery>
        rowKey="id"
        loading={loading}
        dataSource={queries}
        pagination={{ pageSize: 20, hideOnSinglePage: true, showTotal: (total) => `共 ${total} 条` }}
        scroll={{ x: 880 }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={loading ? '正在读取' : '这段日期里还没有提问'}
            />
          ),
        }}
        columns={[
          { title: '哪天', width: 130, render: (_, row) => dayLabel(row.createdAt) },
          {
            title: '知识库',
            width: 180,
            ellipsis: true,
            render: (_, row) => row.knowledgeBaseNames || '—',
          },
          { title: '问了什么', dataIndex: 'query', ellipsis: true },
          {
            title: '字数',
            width: 100,
            render: (_, row) => (row.promptTokens + row.completionTokens).toLocaleString('zh-CN'),
          },
          { title: '花了多久', width: 120, render: (_, row) => durationLabel(row.durationMs) },
        ]}
      />
      <Typography.Paragraph type="secondary" className="site-query-note">
        某个应用里的「对话日志」仍然只看那一个应用。这里最多列出最近 200 条。
      </Typography.Paragraph>
    </PageFrame>
  );
}
