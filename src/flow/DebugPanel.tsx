/**
 * 右侧调试面板。工具条的「运行调试」打开后，标题是「调试运行」：这里看正在进行的这一次。
 * 标题旁边的「运行记录」看以前跑过的列表；点一条只回看那一次的每一步，不替换正在进行的调试。
 * 节点的颜色画在画布上：正在看一条已经结束的记录时，画布跟着那一次；这次还在跑或等你填写时，画布仍跟着这次。
 */

import { useRef, useState } from 'react';
import {
  CheckCircleFilled, CloseCircleFilled, ClockCircleFilled, CloseOutlined, LoadingOutlined, PaperClipOutlined, PlayCircleOutlined,
} from '@ant-design/icons';
import { Alert, App, Button, Input, Spin, Tag, Tooltip, Typography } from 'antd';
import type { AppDraft } from '../appDomain';
import FieldInput from '../components/FieldInput';
import PendingCard, { type ResumeBody } from '../components/PendingCard';
import type { ProcessStep } from '../domain';
import { uploadChatFile, type UploadedFile } from '../uploads';
import type { RunView } from './flowRun';
import RunRecords from './RunRecords';

interface Props {
  appId: string;
  draft: AppDraft;
  /** 正在进行的这一次（调试运行） */
  view: RunView;
  /** 从运行记录点开的那一次；没有就还没点过 */
  review: RunView | null;
  /** 流程里还有几处错误；有错误时不让运行 */
  errorCount: number;
  refreshKey: number;
  onStart: (question: string, fields: Record<string, string>, uploadIds: string[]) => void;
  onResume: (body: ResumeBody) => void;
  onOpenRun: (runId: string) => Promise<void>;
  /** 画布要不要跟着正在回看的那条记录上色 */
  onReviewing: (active: boolean) => void;
  /** 把一条还停着的调试放回「调试运行」里接着填。放不进去时返回 false。 */
  onAdoptReview: () => boolean;
  onReset: () => void;
  onClose: () => void;
  onFocusNode: (nodeId: string) => void;
}

function StepIcon({ step, waiting }: { step: ProcessStep; waiting: boolean }) {
  if (waiting) {
    return <ClockCircleFilled className="step-icon step-waiting" />;
  }
  if (step.status === 'running') {
    return <LoadingOutlined className="step-icon step-running" />;
  }
  return step.status === 'failed' ? <CloseCircleFilled className="step-icon step-failed" /> : <CheckCircleFilled className="step-icon step-done" />;
}

const statusText: Record<RunView['status'], string> = { idle: '', running: '运行中…', waiting: '等你答复', done: '运行完成', failed: '运行失败' };
const statusColor: Record<RunView['status'], string> = { idle: 'default', running: 'processing', waiting: 'warning', done: 'success', failed: 'error' };

function StepList({ view, onFocusNode }: { view: RunView; onFocusNode: (nodeId: string) => void }) {
  return (
    <ol className="debug-steps" aria-label="节点运行情况">
      {view.steps.map((step) => {
        const waiting = view.status === 'waiting' && step.status === 'running' && step.nodeId === view.pending?.nodeId;
        return (
          <li key={step.id} className="debug-step">
            <button type="button" className="debug-step-head" onClick={() => step.nodeId && onFocusNode(step.nodeId)} disabled={!step.nodeId}>
              <StepIcon step={step} waiting={waiting} />
              <strong>{step.name}</strong>
              {step.durationMs !== null ? <span className="debug-step-time">{(step.durationMs / 1000).toFixed(1)}s</span> : null}
            </button>
            {step.detail ? <div className="debug-step-detail">{step.detail}</div> : null}
            {step.output ? <div className="debug-step-output">{step.output}</div> : null}
          </li>
        );
      })}
    </ol>
  );
}

export default function DebugPanel({
  appId, draft, view, review, errorCount, refreshKey, onStart, onResume, onOpenRun, onReviewing, onAdoptReview, onReset, onClose, onFocusNode,
}: Props) {
  const { message: messageApi } = App.useApp();
  const [mode, setMode] = useState<'live' | 'list' | 'detail'>('live');
  const [question, setQuestion] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const fields = draft.fields;
  const running = view.status === 'running';
  const readOnly = view.mode !== 'debug' && view.status === 'waiting';
  const missing = fields.filter((field) => field.required && !values[field.key]?.trim());
  const blocked = errorCount > 0 ? `流程里还有 ${errorCount} 处错误，先改好再运行` : missing.length ? `请先填写：${missing.map((item) => item.label).join('、')}` : '';

  const showLive = () => {
    setMode('live');
    onReviewing(false);
  };

  const showList = () => {
    setMode('list');
    onReviewing(false);
  };

  const openRecord = async (runId: string) => {
    try {
      await onOpenRun(runId);
      setMode('detail');
      onReviewing(true);
    } catch (error) {
      messageApi.error(error instanceof Error ? error.message : '读取这次运行失败');
    }
  };

  const pick = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadChatFile(file);
      setFiles((current) => [...current, uploaded]);
    } catch (error) {
      messageApi.error(error instanceof Error ? error.message : '上传失败');
    } finally {
      setUploading(false);
      if (picker.current) {
        picker.current.value = '';
      }
    }
  };

  const runPane = (
    <div className="debug-run" data-testid="debug-run">
      <div className="debug-inputs">
        <Input.TextArea
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="输入一个问题，模拟用户提问"
          aria-label="调试问题"
          autoSize={{ minRows: 2, maxRows: 5 }}
          disabled={running}
        />
        {fields.map((field) => (
          <div key={field.key}>
            <Typography.Text strong className="small-text">
              {field.label}{field.required ? <span className="app-required">*</span> : null}
            </Typography.Text>
            <div className="app-form-input">
              <FieldInput field={field} value={values[field.key] ?? ''} onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))} />
            </div>
          </div>
        ))}
        {draft.experience.allowUpload ? (
          <div className="debug-files">
            <input ref={picker} type="file" hidden accept=".txt,.md,.csv,.json,.pdf,.docx,.xlsx" aria-label="选择调试文件" onChange={(event) => void pick(event.target.files?.[0])} />
            <Button size="small" icon={<PaperClipOutlined />} loading={uploading} disabled={running} onClick={() => picker.current?.click()}>
              上传文件
            </Button>
            {files.map((item) => (
              <Tag key={item.id} closable onClose={() => setFiles((current) => current.filter((file) => file.id !== item.id))}>{item.name}</Tag>
            ))}
          </div>
        ) : null}
        <div className="debug-actions">
          <Tooltip title={blocked}>
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              loading={running}
              disabled={Boolean(blocked)}
              onClick={() => onStart(question.trim(), values, files.map((item) => item.id))}
              data-testid="debug-start"
            >
              {view.status === 'idle' ? '开始运行' : '重新运行'}
            </Button>
          </Tooltip>
          {view.status !== 'idle' && !running ? <Button onClick={onReset}>清除结果</Button> : null}
        </div>
      </div>

      {view.status !== 'idle' ? (
        <div className="debug-result">
          <div className="debug-result-head">
            <Tag color={statusColor[view.status]} data-testid="debug-status">{statusText[view.status]}</Tag>
            {view.mode !== 'debug' ? <Tag>来自「{view.mode === 'chat' ? '对话' : view.mode === 'eval' ? '评测' : view.mode}」</Tag> : null}
          </div>
          <StepList view={view} onFocusNode={onFocusNode} />
          {view.error ? <Alert type="error" showIcon title={view.error} data-testid="debug-error" /> : null}
          {view.pending && view.status === 'waiting' ? (
            readOnly ? (
              <Alert type="info" showIcon title="这次运行在对话里停着，请回到对话里继续" />
            ) : (
              <PendingCard key={`${view.pending.nodeId}-${view.pending.round ?? 0}`} pending={view.pending} onResume={onResume} />
            )
          ) : null}
          {view.handoff ? <Tag color="orange">已转人工</Tag> : null}
          {view.answer ? (
            <div className="debug-answer" data-testid="debug-answer">
              <Typography.Text type="secondary" className="small-text">最终回复</Typography.Text>
              <div className="debug-answer-text">{view.answer}</div>
            </div>
          ) : null}
        </div>
      ) : (
        <Typography.Paragraph type="secondary" className="debug-hint">
          点「开始运行」，流程会按画布上的样子从「开始」跑起。每个节点跑到哪一步，画布上都会实时变色；遇到「表单」或「选择」，会停在这里等你填写。
        </Typography.Paragraph>
      )}
    </div>
  );

  const sameAsLive = Boolean(review && view.runId && review.runId === view.runId && (view.status === 'running' || view.status === 'waiting'));
  const canContinue = Boolean(
    review && review.mode === 'debug' && review.status === 'waiting' && !sameAsLive
    && view.status !== 'running' && !(view.status === 'waiting' && view.runId !== review.runId),
  );

  return (
    <aside className="flow-side debug-panel" aria-label={mode === 'live' ? '调试运行' : '运行记录'} data-testid="debug-panel">
      <div className="debug-panel-head">
        <div className="debug-switch">
          <button type="button" className={mode === 'live' ? 'debug-switch-btn debug-switch-on' : 'debug-switch-btn'} aria-pressed={mode === 'live'} onClick={showLive}>
            调试运行
          </button>
          <button type="button" className={mode !== 'live' ? 'debug-switch-btn debug-switch-on' : 'debug-switch-btn'} aria-pressed={mode !== 'live'} onClick={showList}>
            运行记录
          </button>
        </div>
        <Button type="text" size="small" icon={<CloseOutlined />} onClick={onClose} aria-label="关闭调试" className="debug-panel-close" />
      </div>
      <div className="debug-panel-body">
        {mode === 'live' ? runPane : null}
        {mode === 'list' ? (
          <RunRecords appId={appId} refreshKey={refreshKey} activeId={review?.runId ?? null} onOpen={(runId) => void openRecord(runId)} />
        ) : null}
        {mode === 'detail' ? (
          review ? (
            <div className="debug-result" data-testid="run-review">
              <Button type="link" size="small" className="run-review-back" onClick={showList}>返回列表</Button>
              <div className="debug-result-head">
                <Tag color={statusColor[review.status]}>{statusText[review.status]}</Tag>
                {review.mode !== 'debug' ? <Tag>来自「{review.mode === 'chat' ? '对话' : review.mode === 'eval' ? '评测' : review.mode}」</Tag> : null}
              </div>
              {review.question ? <div className="run-review-question">{review.question}</div> : null}
              <StepList view={review} onFocusNode={onFocusNode} />
              {review.error ? <Alert type="error" showIcon title={review.error} /> : null}
              {sameAsLive ? <Alert type="info" showIcon title="这次还在进行，请回到「调试运行」里看，并在那里继续填写。" /> : null}
              {review.mode !== 'debug' && review.status === 'waiting' ? <Alert type="info" showIcon title="这次运行在对话里停着，请回到对话里继续" /> : null}
              {canContinue ? (
                <Button
                  onClick={() => {
                    if (onAdoptReview()) {
                      showLive();
                    } else {
                      messageApi.warning('当前这次调试还没结束，不能把另一条记录换进来');
                    }
                  }}
                >
                  在调试运行里继续
                </Button>
              ) : null}
              {review.handoff ? <Tag color="orange">已转人工</Tag> : null}
              {review.answer ? (
                <div className="debug-answer">
                  <Typography.Text type="secondary" className="small-text">最终回复</Typography.Text>
                  <div className="debug-answer-text">{review.answer}</div>
                </div>
              ) : null}
            </div>
          ) : <Spin />
        ) : null}
      </div>
    </aside>
  );
}
