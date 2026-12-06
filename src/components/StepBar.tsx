import { useState } from 'react';
import { CheckCircleFilled, CloseCircleFilled, DownOutlined, LoadingOutlined, RightOutlined } from '@ant-design/icons';
import { ToolOutlined } from '@ant-design/icons';
import type { ProcessStep } from '../domain';

/** 把传给工具的参数写成一行人话，例如 order_no：SO20261001 */
function describeArgs(args?: Record<string, unknown>) {
  const entries = Object.entries(args ?? {});
  return entries.length ? entries.map(([key, value]) => `${key}：${String(value)}`).join('，') : '';
}

function seconds(ms: number | null) {
  return ms === null ? '' : ` · ${(ms / 1000).toFixed(1)}s`;
}

function StepIcon({ status }: { status: ProcessStep['status'] }) {
  if (status === 'running') {
    return <LoadingOutlined className="step-icon step-running" />;
  }
  if (status === 'failed') {
    return <CloseCircleFilled className="step-icon step-failed" />;
  }
  return <CheckCircleFilled className="step-icon step-done" />;
}

/**
 * 回答上方的「过程条」：这一次回答做了哪几步、各花了多久。
 * 默认只显示一行摘要，点开可以看每一步的说明。
 */
export default function StepBar({ steps }: { steps?: ProcessStep[] }) {
  const [open, setOpen] = useState(false);
  if (!steps?.length) {
    return null;
  }
  return (
    <div className="step-bar" aria-label="回答过程">
      <button type="button" className="step-bar-summary" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? <DownOutlined className="step-caret" /> : <RightOutlined className="step-caret" />}
        {steps.map((step, index) => (
          <span key={step.id} className="step-chip">
            {index > 0 ? <span className="step-arrow">→</span> : null}
            {step.kind === 'tool' && step.status !== 'running' && step.status !== 'failed' ? <ToolOutlined className="step-icon step-tool" /> : <StepIcon status={step.status} />}
            {step.name}
            {seconds(step.durationMs)}
          </span>
        ))}
      </button>
      {open ? (
        <ul className="step-detail-list">
          {steps.map((step) => (
            <li key={step.id}>
              <strong>{step.name}</strong>
              <span>{step.detail || (step.status === 'running' ? '进行中…' : '完成')}</span>
              {describeArgs(step.args) ? <span className="step-extra">参数　{describeArgs(step.args)}</span> : null}
              {step.output ? <span className="step-extra step-output">返回　{step.output}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
