import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Modal, Progress, Result, Space, Steps, Tag, Typography } from 'antd';
import { CheckCircleFilled, CloseCircleFilled, LoadingOutlined } from '@ant-design/icons';
import { ApiError, api } from '../../api';
import {
  chunkMethodLabels,
  stageLabels,
  type ChunkConfig,
  type DocumentMetadata,
  type KnowledgeBase,
} from '../../domain';
import ChunkPreviewPanel from './ChunkPreviewPanel';
import ChunkSettingsEditor from './ChunkSettingsEditor';
import { defaultsOf, effectiveOf, summarizeConfig } from './chunkConfigUtils';

interface JobDocument {
  id: string;
  name: string;
  status: DocumentMetadata['status'];
  stage: string;
  progress: number;
  error: string | null;
  chunkCount: number;
}

interface Job {
  id: string;
  status: 'running' | 'done' | 'partial' | 'failed';
  progress: number;
  documents: JobDocument[];
}

interface Props {
  open: boolean;
  knowledgeBase: KnowledgeBase;
  /** 向导里要处理的文件；平时是「还没构建」的文件，也可以只传某一个文件来重新切块 */
  documents: DocumentMetadata[];
  onClose: () => void;
  /** 导入开始或结束时刷新外面的数据 */
  onRefresh: () => Promise<void>;
}

/**
 * 导入向导三步走：
 * 1. 逐个文件设置切块方式（默认沿用知识库）并看预览；
 * 2. 点「开始导入」后按文件展示进度；
 * 3. 完成后给出结果。
 */
export default function ImportWizard({ open, knowledgeBase, documents, onClose, onRefresh }: Props) {
  const [step, setStep] = useState(0);
  const [focusId, setFocusId] = useState('');
  const [overrides, setOverrides] = useState<Record<string, ChunkConfig | null>>({});
  const [job, setJob] = useState<Job | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;
  const defaults = defaultsOf(knowledgeBase.settings);

  // 每次打开向导都从头开始：已有的单文件设置作为起点
  useEffect(() => {
    if (!open) {
      return;
    }
    setStep(0);
    setJob(null);
    setError('');
    setOverrides(Object.fromEntries(documents.map((document) => [document.id, document.chunkConfig])));
    setFocusId(documents[0]?.id ?? '');
    // 只在打开的那一刻初始化
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 导入开始后，每秒问一次进度，结束就停
  const jobId = job?.id;
  const jobRunning = job?.status === 'running';
  useEffect(() => {
    if (!jobId || !jobRunning) {
      return;
    }
    const timer = window.setInterval(() => {
      void api<Job>(`/imports/${jobId}`)
        .then((value) => {
          setJob(value);
          if (value.status !== 'running') {
            void refreshRef.current();
          }
        })
        .catch(() => undefined);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [jobId, jobRunning]);

  const focused = documents.find((document) => document.id === focusId) ?? documents[0];
  const focusedOverride = focused ? overrides[focused.id] ?? null : null;
  const customCount = useMemo(
    () => Object.values(overrides).filter((value) => value !== null).length,
    [overrides],
  );

  const startImport = async () => {
    setStarting(true);
    setError('');
    try {
      const result = await api<{ jobId: string }>(`/knowledge-bases/${knowledgeBase.id}/imports`, {
        method: 'POST',
        body: JSON.stringify({
          items: documents.map((document) => ({
            documentId: document.id,
            chunkConfig: overrides[document.id] ?? null,
          })),
        }),
      });
      const first = await api<Job>(`/imports/${result.jobId}`);
      setJob(first);
      setStep(1);
      void onRefresh();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : '启动导入失败');
    } finally {
      setStarting(false);
    }
  };

  const finished = job !== null && job.status !== 'running';

  return (
    <Modal
      title="导入向导"
      open={open}
      width={1080}
      onCancel={onClose}
      mask={{ closable: false }}
      destroyOnHidden
      footer={
        step === 0 ? (
          <Space>
            <Button onClick={onClose}>取消</Button>
            <Button type="primary" loading={starting} disabled={!documents.length} onClick={() => void startImport()}>
              开始导入（{documents.length} 个文件）
            </Button>
          </Space>
        ) : (
          <Button type="primary" disabled={!finished} onClick={onClose}>
            {finished ? '完成' : '导入中…'}
          </Button>
        )
      }
    >
      <Steps
        size="small"
        current={step === 0 ? 0 : finished ? 2 : 1}
        items={[{ title: '切块设置与预览' }, { title: '导入进度' }, { title: '完成' }]}
        className="wizard-steps"
      />
      {step === 0 ? (
        <div className="wizard-body">
          <div className="wizard-files">
            <Typography.Text type="secondary" className="small-text">
              每个文件可以单独设置，没改的沿用知识库默认。{customCount ? `已单独设置 ${customCount} 个。` : ''}
            </Typography.Text>
            {documents.map((document) => {
              const config = effectiveOf(knowledgeBase.settings, overrides[document.id] ?? null);
              return (
                <div
                  key={document.id}
                  className={document.id === focused?.id ? 'wizard-file is-active' : 'wizard-file'}
                  onClick={() => setFocusId(document.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      setFocusId(document.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`选择${document.name}`}
                >
                  <div className="wizard-file-name">
                    <Typography.Text strong ellipsis>{document.name}</Typography.Text>
                    <Tag color={overrides[document.id] ? 'purple' : 'default'}>
                      {overrides[document.id] ? '单独设置' : '默认'} · {summarizeConfig(config, chunkMethodLabels)}
                    </Tag>
                  </div>
                </div>
              );
            })}
          </div>
          {focused ? (
            <div className="wizard-detail">
              <Typography.Title level={5}>{focused.name}</Typography.Title>
              <ChunkSettingsEditor
                fileName={focused.name}
                override={focusedOverride}
                defaults={defaults}
                onChange={(value) => setOverrides((current) => ({ ...current, [focused.id]: value }))}
              />
              <Typography.Title level={5} className="wizard-preview-title">分块预览</Typography.Title>
              <ChunkPreviewPanel
                knowledgeBaseId={knowledgeBase.id}
                documentId={focused.id}
                override={focusedOverride}
              />
            </div>
          ) : (
            <Alert showIcon type="info" title="没有需要导入的文件" />
          )}
          {error ? <Alert showIcon type="error" title={error} className="wizard-error" /> : null}
        </div>
      ) : (
        <div className="wizard-progress">
          <Progress percent={job?.progress ?? 0} status={finished ? (job?.status === 'failed' ? 'exception' : 'success') : 'active'} />
          <div className="progress-list">
            {(job?.documents ?? []).map((document) => (
              <div key={document.id} className="progress-row">
                <Space>
                  {document.status === 'ready' ? (
                    <CheckCircleFilled style={{ color: '#34c759' }} />
                  ) : document.status === 'failed' ? (
                    <CloseCircleFilled style={{ color: '#ff3b30' }} />
                  ) : (
                    <LoadingOutlined />
                  )}
                  <Typography.Text strong>{document.name}</Typography.Text>
                  <Tag>
                    {document.status === 'failed'
                      ? '失败'
                      : document.status === 'ready'
                        ? `完成 · ${document.chunkCount} 个片段`
                        : stageLabels[document.stage] ?? document.stage}
                  </Tag>
                </Space>
                <Progress
                  percent={document.progress}
                  size="small"
                  status={document.status === 'failed' ? 'exception' : document.status === 'ready' ? 'success' : 'active'}
                />
                {document.error ? <Typography.Text type="danger" className="small-text">{document.error}</Typography.Text> : null}
              </div>
            ))}
          </div>
          {finished ? (
            <Result
              status={job?.status === 'done' ? 'success' : job?.status === 'partial' ? 'warning' : 'error'}
              title={
                job?.status === 'done'
                  ? '全部导入完成'
                  : job?.status === 'partial'
                    ? '部分文件导入失败'
                    : '导入失败'
              }
              subTitle="可以到「知识片段」里查看、修改每个分块，或在「检索测试」里试一试。"
            />
          ) : null}
        </div>
      )}
    </Modal>
  );
}
