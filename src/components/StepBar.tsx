import { useState } from 'react';
import { CheckCircleFilled, CloseCircleFilled, DownOutlined, LoadingOutlined, RightOutlined } from '@ant-design/icons';
import type { ProcessStep } from '../domain';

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
            <StepIcon status={step.status} />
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
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
