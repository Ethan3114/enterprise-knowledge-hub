import { useEffect, useState } from 'react';
import { Alert, Button, Card, Empty, Segmented, Skeleton, Table, Tag, Tooltip, Typography } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import DailyChart from '../components/DailyChart';
import PageFrame from '../components/PageFrame';
import {
  formatCount,
  formatDelta,
  type InsightMetrics,
  type InsightsOverview,
  type KnowledgeGap,
  type RecentIssue,
} from '../opsDomain';
import { shortTime } from '../appDomain';
import { useAppState } from '../state/AppState';

type Range = '7d' | '30d' | '90d';

interface StatCardProps {
  label: string;
  value: string;
  hint: string;
  delta?: number | null;
  /** 数字变大是好事还是坏事（决定涨跌的颜色） */
  higherIsBetter?: boolean;
  ratio?: boolean;
  /** 为 false 时不显示和上一段的对比 */
  compare?: boolean;
}

function StatCard({ label, value, hint, delta, higherIsBetter = true, ratio = false, compare = true }: StatCardProps) {
  const good = delta === null || delta === undefined || delta === 0 ? null : higherIsBetter ? delta > 0 : delta < 0;
  return (
    <Card className="ops-stat-card" data-testid={`stat-${label}`}>
      <span className="ops-stat-label">{label}</span>
      <strong className="ops-stat-value">{value}</strong>
      <span className="ops-stat-hint">{hint}</span>
      {!compare ? null : delta !== undefined ? (
        <span className={good === null ? 'ops-delta' : good ? 'ops-delta ops-delta-good' : 'ops-delta ops-delta-bad'}>
          比上一段 {formatDelta(delta, ratio)}
        </span>
      ) : (
        <span className="ops-delta">上一段没有数据可比</span>
      )}
    </Card>
  );
}

const percent = (value: number | null) => (value === null ? '—' : `${value}%`);

/** 运营看板：近 7/30/90 天的使用情况，和「知识缺口」（大家反复问、却答不上来的问题）。 */
export default function InsightsPage() {
  const { data } = useAppState();
  const navigate = useNavigate();
  const [range, setRange] = useState<Range>('7d');
  const [overview, setOverview] = useState<InsightsOverview | null>(null);
  const [gaps, setGaps] = useState<KnowledgeGap[]>([]);
  const [issues, setIssues] = useState<RecentIssue[]>([]);
  const [error, setError] = useState(false);
  const canEditKnowledge = data.role === 'admin' || data.role === 'manager';

  useEffect(() => {
    let active = true;
    setError(false);
    void Promise.all([
      api<InsightsOverview>(`/insights/overview?range=${range}`),
      api<{ items: KnowledgeGap[] }>(`/insights/knowledge-gaps?range=${range}`),
      api<{ items: RecentIssue[] }>(`/insights/recent-issues?range=${range}`),
    ])
      .then(([overviewResult, gapResult, issueResult]) => {
        if (active) {
          setOverview(overviewResult);
          setGaps(gapResult.items);
          setIssues(issueResult.items);
        }
      })
      .catch(() => active && setError(true));
    return () => {
      active = false;
    };
  }, [range]);

  const metrics: InsightMetrics | null = overview?.metrics ?? null;
  // 上一段时间完全没有调用时，涨跌百分比没有意义，卡片上改显示「上一段没有数据」
  const comparable = (overview?.previous.runs ?? 0) > 0;
  const deltas = comparable ? (overview?.deltas ?? {}) : {};

  const isAdmin = data.role === 'admin';
  const canHandleHandoff = Boolean(data.user?.handoffStaff);

  return (
    <PageFrame
      title="运营看板"
      description="应用被用得怎么样、答得好不好、哪些问题需要补资料。数据来自真实对话日志（不含调试和评测）。"
      titleExtra={
        isAdmin ? (
          <Link to="/insights/queries">
            <Button>每一次提问</Button>
          </Link>
        ) : null
      }
      actions={
        <Segmented<Range>
          value={range}
          onChange={setRange}
          options={[
            { value: '7d', label: '近 7 天' },
            { value: '30d', label: '近 30 天' },
            { value: '90d', label: '近 90 天' },
          ]}
        />
      }
    >
      {error ? <Alert showIcon type="error" className="page-alert" title="暂时没有读到统计数据，请稍后刷新。" /> : null}
      {!overview || !metrics ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <>
          <div className="ops-stat-grid">
            <StatCard label="调用量" value={formatCount(metrics.runs)} hint="次提问" delta={deltas.runs} />
            <StatCard label="活跃用户" value={formatCount(metrics.users)} hint="位登录用户" delta={deltas.users} />
            <StatCard label="满意度" value={percent(metrics.satisfaction)} hint={metrics.rated ? `${metrics.rated} 人评价过` : '还没有人评价'} delta={deltas.satisfaction} ratio />
            <StatCard label="资料命中率" value={percent(metrics.hitRate)} hint="用到知识库的回答里，找到资料的比例" delta={deltas.hitRate} ratio />
            <StatCard label="转人工率" value={percent(metrics.handoffRate)} hint={`${metrics.handoffs} 次转人工`} delta={deltas.handoffRate} higherIsBetter={false} ratio />
            <StatCard label="Token 消耗" value={formatCount(metrics.tokens)} hint={`平均每次 ${metrics.avgTokens}`} delta={deltas.tokens} higherIsBetter={false} />
            <StatCard label="平均耗时" value={`${(metrics.avgMs / 1000).toFixed(1)} 秒`} hint={`95% 的提问在 ${(metrics.p95Ms / 1000).toFixed(1)} 秒内答完`} delta={deltas.avgMs} higherIsBetter={false} />
            <StatCard label="出错次数" value={String(metrics.failed)} hint="回答失败的次数" compare={false} />
          </div>

          <Card title="每日调用量" className="ops-section">
            {metrics.runs ? <DailyChart daily={overview.daily} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="这段时间还没有人用过应用" />}
          </Card>

          <div className="ops-two-col">
            <Card title="热门应用" className="ops-section">
              <Table
                rowKey="appId"
                size="small"
                pagination={false}
                dataSource={overview.topApps}
                locale={{ emptyText: '暂无数据' }}
                columns={[
                  { title: '应用', dataIndex: 'name', ellipsis: true },
                  { title: '调用', dataIndex: 'runs', width: 70 },
                  { title: 'Token', dataIndex: 'tokens', width: 90, render: (value: number) => formatCount(value) },
                  { title: '满意度', width: 80, render: (_, row) => percent(row.satisfaction) },
                ]}
              />
            </Card>
            <Card title="热门问题" className="ops-section">
              <Table
                rowKey="question"
                size="small"
                pagination={false}
                dataSource={overview.hotQuestions}
                locale={{ emptyText: '暂无数据' }}
                columns={[
                  { title: '问题', dataIndex: 'question', ellipsis: true },
                  { title: '次数', dataIndex: 'count', width: 70 },
                ]}
              />
            </Card>
          </div>

          <Card
            title="知识缺口"
            className="ops-section"
            extra={<Typography.Text type="secondary">没找到资料或被点踩的问题，相同问题合并统计，多的排前面</Typography.Text>}
          >
            <Table<KnowledgeGap>
              rowKey="question"
              size="middle"
              dataSource={gaps}
              pagination={{ pageSize: 6, hideOnSinglePage: true }}
              locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="这段时间没有发现知识缺口，资料够用。" /> }}
              columns={[
                {
                  title: '问题',
                  render: (_, row) => (
                    <span>
                      {row.question} {row.repeated ? <Tag color="volcano">反复被问</Tag> : null}
                    </span>
                  ),
                },
                { title: '次数', dataIndex: 'count', width: 70 },
                { title: '没找到资料', dataIndex: 'nohit', width: 100 },
                { title: '被点踩', dataIndex: 'down', width: 80 },
                { title: '涉及应用', width: 160, ellipsis: true, render: (_, row) => row.apps.map((item) => item.name).join('、') },
                { title: '最近一次', width: 120, render: (_, row) => shortTime(row.lastAt) },
                {
                  title: '操作',
                  width: 130,
                  render: (_, row) => {
                    const target = row.suggestedKnowledgeBases[0];
                    if (!canEditKnowledge) {
                      return <Typography.Text type="secondary">请联系知识库管理员</Typography.Text>;
                    }
                    return target ? (
                      <Tooltip title={`去「${target.name}」上传资料`}>
                        <Button type="link" onClick={() => navigate(`/knowledge-bases/${target.id}?gap=${encodeURIComponent(row.question)}`)}>
                          补充知识
                        </Button>
                      </Tooltip>
                    ) : (
                      <Link to="/knowledge-bases">去知识库</Link>
                    );
                  },
                },
              ]}
            />
          </Card>

          <Card
            title="最新差评与转人工"
            className="ops-section"
            extra={
              canHandleHandoff ? (
                <Link to="/insights/handoffs">
                  <Button>去处理</Button>
                </Link>
              ) : null
            }
          >
            <Table<RecentIssue>
              rowKey="logId"
              size="small"
              dataSource={issues}
              pagination={{ pageSize: 6, hideOnSinglePage: true }}
              locale={{ emptyText: '最近没有点踩或转人工的对话' }}
              columns={[
                { title: '时间', width: 120, render: (_, row) => shortTime(row.createdAt) },
                { title: '应用', dataIndex: 'appName', width: 160, ellipsis: true },
                { title: '问题', dataIndex: 'question', ellipsis: true },
                { title: '类型', width: 90, render: (_, row) => <Tag color={row.kind === 'down' ? 'error' : 'processing'}>{row.kind === 'down' ? '点踩' : '转人工'}</Tag> },
                {
                  title: '',
                  width: 90,
                  render: (_, row) => (overview.canOpenLogs ? <Link to={`/apps/${row.appId}/edit?tab=logs`}>去看日志</Link> : null),
                },
              ]}
            />
          </Card>
        </>
      )}
    </PageFrame>
  );
}
