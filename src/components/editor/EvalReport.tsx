import { CheckCircleFilled, CloseCircleFilled } from '@ant-design/icons';
import { Alert, Card, Progress, Table, Tag, Typography } from 'antd';
import { shortTime } from '../../appDomain';
import { versionLabel, type EvalReportData, type EvalResult } from '../../opsDomain';

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="ops-stat">
      <span className="ops-stat-label">{label}</span>
      <strong className="ops-stat-value">{value}</strong>
      {hint ? <span className="ops-stat-hint">{hint}</span> : null}
    </div>
  );
}

function change(now: number | null, before: number | null, unit: string, lowerIsBetter = false) {
  if (now === null || before === null) {
    return null;
  }
  const diff = Math.round((now - before) * 100) / 100;
  if (diff === 0) {
    return <span className="ops-delta">和上一版一样</span>;
  }
  const good = lowerIsBetter ? diff < 0 : diff > 0;
  return (
    <span className={good ? 'ops-delta ops-delta-good' : 'ops-delta ops-delta-bad'}>
      {diff > 0 ? '+' : ''}
      {diff}
      {unit}
    </span>
  );
}

/** 一次评测的报告：总分、和上一版的对比、逐题明细（点开一行看回答、每条检查和裁判理由）。 */
export default function EvalReport({ report }: { report: EvalReportData }) {
  const { run, results, previous } = report;
  const names = Object.fromEntries(results.map((item) => [item.caseId, item.caseName]));
  return (
    <div className="eval-report">
      <Typography.Paragraph type="secondary">
        评测对象：{versionLabel(run.versionNo)} · {shortTime(run.createdAt)} · {run.startedByName || '系统'} 发起
        {run.judgeMode === 'off' ? ' · 只跑自动检查（没请模型裁判）' : ''}
      </Typography.Paragraph>
      {run.status === 'failed' ? <Alert showIcon type="error" title={run.error || '这次评测没有跑完'} className="page-alert" /> : null}
      {run.status === 'running' ? (
        <Progress percent={run.total ? Math.round((100 * run.done) / run.total) : 0} format={() => `${run.done}/${run.total}`} />
      ) : (
        <div className="ops-stat-row">
          <Metric label="通过率" value={run.passRate === null ? '—' : `${run.passRate}%`} hint={`${run.passed}/${run.total} 题通过`} />
          <Metric
            label="模型平均分"
            value={run.score === null ? '—' : `${run.score} / 5`}
            hint={run.judged ? `${run.judged} 题请了模型裁判` : '没有请模型裁判'}
          />
          <Metric label="平均耗时" value={run.avgMs ? `${(run.avgMs / 1000).toFixed(1)} 秒` : '—'} hint="每题" />
          <Metric label="消耗 Token" value={run.tokens.toLocaleString('zh-CN')} hint="回答 + 打分" />
        </div>
      )}
      {previous ? (
        <Card size="small" className="eval-compare" title={`和上一版对比（${versionLabel(previous.run.versionNo)}，${shortTime(previous.run.createdAt)}）`}>
          <div className="eval-compare-grid">
            <span>
              通过率 {previous.run.passRate ?? '—'}% → {run.passRate ?? '—'}% {change(run.passRate, previous.run.passRate, ' 个百分点')}
            </span>
            <span>
              模型平均分 {previous.run.score ?? '—'} → {run.score ?? '—'} {change(run.score, previous.run.score, ' 分')}
            </span>
            <span>
              平均耗时 {previous.run.avgMs} → {run.avgMs} 毫秒 {change(run.avgMs, previous.run.avgMs, ' 毫秒', true)}
            </span>
          </div>
          <div className="eval-compare-lists">
            <div>
              <Tag color="success">修好了 {previous.fixed.length}</Tag>
              {previous.fixed.map((id) => names[id]).filter(Boolean).join('、') || '没有'}
            </div>
            <div>
              <Tag color="error">退步了 {previous.regressed.length}</Tag>
              {previous.regressed.map((id) => names[id]).filter(Boolean).join('、') || '没有'}
            </div>
          </div>
        </Card>
      ) : (
        <Alert showIcon type="info" className="page-alert" title="这是这个应用的第一次评测，还没有可以对比的上一版。" />
      )}
      <Table<EvalResult>
        rowKey="caseId"
        size="middle"
        dataSource={results}
        pagination={false}
        expandable={{ expandRowByClick: true, expandedRowRender: (row) => <ResultDetail result={row} /> }}
        columns={[
          { title: '题目', dataIndex: 'caseName', ellipsis: true },
          { title: '问题', dataIndex: 'input', ellipsis: true },
          {
            title: '结果',
            width: 90,
            render: (_, row) =>
              row.passed ? (
                <Tag color="success" icon={<CheckCircleFilled />}>通过</Tag>
              ) : (
                <Tag color="error" icon={<CloseCircleFilled />}>未通过</Tag>
              ),
          },
          { title: '模型分', width: 80, render: (_, row) => (row.score === null ? '—' : `${row.score} / 5`) },
          { title: '耗时', width: 90, render: (_, row) => (row.durationMs ? `${row.durationMs} 毫秒` : '—') },
        ]}
      />
    </div>
  );
}

function ResultDetail({ result }: { result: EvalResult }) {
  return (
    <div className="eval-detail">
      {result.error ? <Alert showIcon type="error" title={`回答出错：${result.error}`} className="page-alert" /> : null}
      <Typography.Text strong>应用的回答</Typography.Text>
      <div className="log-answer">{result.output || '（没有回答内容）'}</div>
      {result.expected ? (
        <>
          <Typography.Text strong>期望要点</Typography.Text>
          <div className="eval-expected">{result.expected}</div>
        </>
      ) : null}
      {result.judge ? (
        <div className="eval-judge">
          <Typography.Text strong>模型裁判：</Typography.Text>{' '}
          {result.judge.score !== null ? (
            <Tag color={result.judge.passed ? 'success' : 'error'}>{result.judge.score} / 5 分</Tag>
          ) : (
            <Tag>没有打分</Tag>
          )}
          <span>{result.judge.reason || result.judge.error}</span>
        </div>
      ) : null}
      {result.checks.length ? (
        <div className="eval-checks">
          <Typography.Text strong>自动检查</Typography.Text>
          {result.checks.map((check, index) => (
            <div key={`${check.type}-${index}`} className="eval-check">
              {check.passed ? <CheckCircleFilled className="eval-ok" /> : <CloseCircleFilled className="eval-bad" />}
              <span>{check.label}</span>
              <span className="eval-check-detail">{check.detail}</span>
            </div>
          ))}
        </div>
      ) : null}
      <div className="eval-meta">
        引用：{result.citations.length ? result.citations.map((item) => `${item.documentName} · ${item.location}`).join('；') : '无'}
        {result.tools.length ? ` ｜ 调用工具：${result.tools.join('、')}` : ''}
        {result.handoff ? ' ｜ 触发了转人工' : ''}
      </div>
    </div>
  );
}
