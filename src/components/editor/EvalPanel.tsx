import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DeleteOutlined, DownloadOutlined, EditOutlined, PlayCircleOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Empty, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag, Typography, Upload } from 'antd';
import { ApiError, api } from '../../api';
import { shortTime, type AppDetail } from '../../appDomain';
import type { AppVersion } from '../../enterprise';
import {
  assertionLabel,
  caseSourceLabels,
  versionLabel,
  type EvalCase,
  type EvalReportData,
  type EvalRun,
} from '../../opsDomain';
import EvalCaseModal from './EvalCaseModal';
import EvalReport from './EvalReport';

interface Props {
  app: AppDetail;
  /** 从别处（版本页的「查看评测」、发布弹窗）跳过来时，要直接打开的评测报告 */
  openRunId: string | null;
  onOpenRunHandled: () => void;
}

/** CSV 模板：第一行是表头，只有「问题」是必须的。 */
const CSV_TEMPLATE =
  '\ufeff名称,问题,期望要点,必须包含,不得包含,期望来源,必须有引用,调用工具,转人工\n' +
  '年假天数,年假有几天？,员工入职满一年享有十个工作日年假,十个工作日,,员工手册,是,,否\n';

/** 文件可能是 UTF-8（带或不带 BOM），也可能是 Excel 另存的 GBK，先按 UTF-8 严格解码，不行再按 GBK。 */
async function readCsv(file: File) {
  const buffer = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('gbk').decode(buffer);
  }
}

/** 「评测」标签：评测集（题目）、运行评测、评测报告、发布拦截开关。 */
export default function EvalPanel({ app, openRunId, onOpenRunHandled }: Props) {
  const { message: messageApi } = App.useApp();
  const [cases, setCases] = useState<EvalCase[]>([]);
  const [runs, setRuns] = useState<EvalRun[]>([]);
  const [versions, setVersions] = useState<AppVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [gate, setGate] = useState({ enabled: false, minPassRate: 80 });
  const [editing, setEditing] = useState<EvalCase | null>(null);
  const [caseModalOpen, setCaseModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [target, setTarget] = useState(0);
  const [useJudge, setUseJudge] = useState(true);
  const [starting, setStarting] = useState(false);
  const [report, setReport] = useState<EvalReportData | null>(null);
  const reportId = useRef<string | null>(null);

  const load = useCallback(async () => {
    const [caseResult, runResult, gateResult, versionResult] = await Promise.all([
      api<{ items: EvalCase[] }>(`/apps/${app.id}/eval-cases`),
      api<{ items: EvalRun[] }>(`/apps/${app.id}/eval-runs`),
      api<{ enabled: boolean; minPassRate: number }>(`/apps/${app.id}/eval-settings`),
      api<AppVersion[]>(`/apps/${app.id}/versions`),
    ]);
    setCases(caseResult.items);
    setRuns(runResult.items);
    setGate(gateResult);
    setVersions(versionResult);
  }, [app.id]);

  useEffect(() => {
    void load()
      .catch(() => messageApi.error('读取评测数据失败'))
      .finally(() => setLoading(false));
  }, [load, messageApi]);

  const openReport = useCallback(async (runId: string) => {
    reportId.current = runId;
    try {
      setReport(await api<EvalReportData>(`/eval-runs/${runId}`));
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '读取报告失败');
    }
  }, [messageApi]);

  useEffect(() => {
    if (openRunId) {
      void openReport(openRunId);
      onOpenRunHandled();
    }
  }, [openRunId, openReport, onOpenRunHandled]);

  // 评测在后台跑，打开着报告或者有「运行中」的记录时，每 1.2 秒问一次进度。
  const runningId = report?.run.status === 'running' ? report.run.id : runs.find((item) => item.status === 'running')?.id;
  useEffect(() => {
    if (!runningId) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      void api<EvalReportData>(`/eval-runs/${runningId}`)
        .then((result) => {
          if (reportId.current === runningId) {
            setReport(result);
          }
          if (result.run.status !== 'running') {
            void load();
            messageApi[result.run.status === 'done' ? 'success' : 'error'](
              result.run.status === 'done' ? `评测完成：${result.run.passed}/${result.run.total} 题通过` : result.run.error || '评测失败',
            );
          }
        })
        .catch(() => undefined);
    }, 1200);
    return () => window.clearInterval(timer);
  }, [runningId, load, messageApi]);

  const latest = useMemo(() => runs.find((item) => item.status === 'done') ?? null, [runs]);

  const saveCase = async (values: { name: string; input: string; fields: Record<string, string>; expected: string; assertions: unknown[] }) => {
    setSaving(true);
    try {
      await api(editing ? `/apps/${app.id}/eval-cases/${editing.id}` : `/apps/${app.id}/eval-cases`, {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(values),
      });
      setCaseModalOpen(false);
      await load();
      messageApi.success(editing ? '已保存' : '已添加到评测集');
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const removeCase = async (item: EvalCase) => {
    try {
      await api(`/apps/${app.id}/eval-cases/${item.id}`, { method: 'DELETE' });
      await load();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '删除失败');
    }
  };

  const importCsv = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.xls') || lower.endsWith('.xlsx')) {
      messageApi.error('请先在表格软件里另存为 CSV，再上传');
      return false;
    }
    try {
      const text = await readCsv(file);
      const result = await api<{ created: number; errors: string[] }>(`/apps/${app.id}/eval-cases/import`, {
        method: 'POST',
        body: JSON.stringify({ csv: text }),
      });
      await load();
      if (result.errors.length) {
        Modal.warning({
          title: `导入了 ${result.created} 道题，有些行没有导入`,
          content: <ul className="eval-import-errors">{result.errors.map((line) => <li key={line}>{line}</li>)}</ul>,
          okText: '知道了',
        });
      } else {
        messageApi.success(`已导入 ${result.created} 道题`);
      }
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '导入失败');
    }
    return false;
  };

  const downloadTemplate = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' }));
    link.download = '评测题模板.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const startRun = async () => {
    setStarting(true);
    try {
      const run = await api<EvalRun>(`/apps/${app.id}/eval-runs`, {
        method: 'POST',
        body: JSON.stringify({ versionNo: target, judge: useJudge ? 'auto' : 'off' }),
      });
      await load();
      await openReport(run.id);
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '启动评测失败');
    } finally {
      setStarting(false);
    }
  };

  const saveGate = async (next: { enabled: boolean; minPassRate: number }) => {
    const before = gate;
    setGate(next);
    try {
      setGate(await api(`/apps/${app.id}/eval-settings`, { method: 'PUT', body: JSON.stringify(next) }));
    } catch (error) {
      setGate(before);
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    }
  };

  const versionOptions = [
    { value: 0, label: '当前草稿（发布前先试一遍）' },
    ...versions.map((item) => ({ value: item.versionNo, label: `v${item.versionNo}${item.isLive ? '（线上版本）' : ''}` })),
  ];

  return (
    <div className="eval-panel">
      <div className="eval-page-head">
        <div className="eval-page-head-copy">
          <Typography.Title level={4} className="eval-page-title">评测</Typography.Title>
          <Typography.Paragraph type="secondary" className="eval-page-desc">
            发布前自动运行。支持关键词规则、工具调用断言、引用要求和 LLM 评分。
          </Typography.Paragraph>
          <div className="eval-gate">
            <Switch checked={gate.enabled} onChange={(enabled) => void saveGate({ ...gate, enabled })} aria-label="没达标就不能发布" />
            <span>没达标就不能发布</span>
            <span className="eval-gate-rate">
              <InputNumber
                min={1}
                max={100}
                value={gate.minPassRate}
                disabled={!gate.enabled}
                aria-label="达标线"
                suffix="%"
                onChange={(value) => value && setGate((current) => ({ ...current, minPassRate: value }))}
                onBlur={() => void saveGate(gate)}
                style={{ width: 96 }}
              />
            </span>
            <Typography.Text type="secondary" className="small-text eval-gate-note">
              开关先关着。关着时，结果不理想也可以发布。打开后，没跑过评测、题目是空的，或通过率低于这条线，就不能发布；管理员仍可以强制发布。草稿再改过要重新评测。
            </Typography.Text>
          </div>
        </div>
        <Space wrap className="eval-page-actions">
          <Button type="text" icon={<DownloadOutlined />} onClick={downloadTemplate}>下载表格模板</Button>
          <Upload accept=".csv,.txt,.tsv" showUploadList={false} beforeUpload={(file) => importCsv(file)}>
            <Button icon={<UploadOutlined />}>上传表格</Button>
          </Upload>
          <Button icon={<PlusOutlined />} onClick={() => { setEditing(null); setCaseModalOpen(true); }}>
            新增用例
          </Button>
          <Button type="primary" icon={<PlayCircleOutlined />} loading={starting} disabled={!cases.length} onClick={() => void startRun()}>
            运行评测
          </Button>
        </Space>
      </div>

      <div className="ops-stat-row">
        <Card className="ops-stat-card"><span className="ops-stat-label">评测题</span><strong className="ops-stat-value">{cases.length}</strong><span className="ops-stat-hint">道</span></Card>
        <Card className="ops-stat-card"><span className="ops-stat-label">最近通过率</span><strong className="ops-stat-value">{latest?.passRate == null ? '—' : `${latest.passRate}%`}</strong><span className="ops-stat-hint">{latest ? `${latest.passed}/${latest.total} · ${versionLabel(latest.versionNo)}` : '还没跑过评测'}</span></Card>
        <Card className="ops-stat-card"><span className="ops-stat-label">平均耗时</span><strong className="ops-stat-value">{latest?.avgMs ? `${(latest.avgMs / 1000).toFixed(1)} 秒` : '—'}</strong><span className="ops-stat-hint">每题</span></Card>
        <Card className="ops-stat-card"><span className="ops-stat-label">模型平均分</span><strong className="ops-stat-value">{latest?.score == null ? '—' : `${latest.score} / 5`}</strong><span className="ops-stat-hint">{latest?.judged ? `${latest.judged} 题请了裁判` : '没有裁判打分'}</span></Card>
      </div>

      <Card className="eval-toolbar" title="这次评什么">
        <Space wrap size={12}>
          <Select aria-label="评测对象" value={target} onChange={setTarget} options={versionOptions} style={{ width: 280 }} />
          <Space size={6}>
            <Switch checked={useJudge} onChange={setUseJudge} aria-label="请模型当裁判" />
            <span>请模型当裁判打分</span>
          </Space>
          {!cases.length ? <Typography.Text type="secondary">先添加几道评测题，再点右上角的「运行评测」</Typography.Text> : null}
        </Space>
      </Card>

      <Card title="评测集" className="eval-cases-card">
        <Table<EvalCase>
          rowKey="id"
          size="middle"
          loading={loading}
          dataSource={cases}
          pagination={{ pageSize: 8, hideOnSinglePage: true }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有评测题。可以新增用例、上传表格，或在「对话日志」里把点踩的问题加进来。" /> }}
          columns={[
            { title: '名称', dataIndex: 'name', width: 160, ellipsis: true },
            {
              title: '问题',
              ellipsis: true,
              render: (_, row) => row.input || Object.values(row.fields).join('；'),
            },
            {
              title: '检查',
              render: (_, row) => (
                <Space size={[4, 4]} wrap>
                  {row.expected ? <Tag color="purple">模型裁判</Tag> : null}
                  {row.assertions.map((item, index) => <Tag key={`${item.type}-${index}`}>{assertionLabel(item)}</Tag>)}
                  {!row.expected && !row.assertions.length ? <Typography.Text type="secondary">只要能答出来就算通过</Typography.Text> : null}
                </Space>
              ),
            },
            { title: '来源', width: 100, render: (_, row) => caseSourceLabels[row.source] },
            {
              title: '操作',
              width: 100,
              render: (_, row) => (
                <Space size={0}>
                  <Button type="text" aria-label={`编辑 ${row.name}`} icon={<EditOutlined />} onClick={() => { setEditing(row); setCaseModalOpen(true); }} />
                  <Popconfirm title="删除这道题？" okText="删除" cancelText="取消" onConfirm={() => void removeCase(row)}>
                    <Button type="text" danger aria-label={`删除 ${row.name}`} icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <Card title="评测记录" className="eval-runs-card">
        <Table<EvalRun>
          rowKey="id"
          size="middle"
          dataSource={runs}
          pagination={{ pageSize: 5, hideOnSinglePage: true }}
          locale={{ emptyText: '还没有跑过评测' }}
          columns={[
            { title: '时间', width: 120, render: (_, row) => shortTime(row.createdAt) },
            { title: '评测对象', width: 120, render: (_, row) => versionLabel(row.versionNo) },
            {
              title: '结果',
              render: (_, row) =>
                row.status === 'running' ? (
                  <Tag color="processing">运行中 {row.done}/{row.total}</Tag>
                ) : row.status === 'failed' ? (
                  <Tag color="error">失败</Tag>
                ) : (
                  <Tag color={row.passRate === 100 ? 'success' : 'warning'}>{row.passed}/{row.total} 通过（{row.passRate}%）</Tag>
                ),
            },
            { title: '模型分', width: 90, render: (_, row) => (row.score === null ? '—' : `${row.score} / 5`) },
            { title: '发起人', dataIndex: 'startedByName', width: 100 },
            { title: '', width: 100, render: (_, row) => <Button type="link" onClick={() => void openReport(row.id)}>查看报告</Button> },
          ]}
        />
      </Card>

      <EvalCaseModal
        open={caseModalOpen}
        editing={editing}
        formFields={app.draft.fields}
        saving={saving}
        onCancel={() => setCaseModalOpen(false)}
        onSubmit={(values) => void saveCase(values)}
      />
      <Modal
        open={report !== null}
        title="评测报告"
        footer={null}
        width={960}
        onCancel={() => { setReport(null); reportId.current = null; }}
        destroyOnHidden
      >
        {report ? <EvalReport report={report} /> : null}
      </Modal>
      {gate.enabled && !cases.length ? (
        <Alert showIcon type="warning" className="page-alert" title="已打开「没达标就不能发布」，但评测集是空的，发布会被拦住。请先添加评测题。" />
      ) : null}
    </div>
  );
}
