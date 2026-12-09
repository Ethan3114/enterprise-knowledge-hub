import { useState } from 'react';
import { CheckOutlined, CloseOutlined, SendOutlined } from '@ant-design/icons';
import { Button, Input, Typography } from 'antd';
import type { PendingConfirm } from '../domain';
import FieldInput from './FieldInput';

/** 用户的答复：确认工具（approve）、填表（answer）或选一项（choice + note）。和后端 /runs/{id}/resume 的请求体一致。 */
export interface ResumeBody {
  approve?: boolean;
  answer?: Record<string, string>;
  choice?: string;
  note?: string;
}

/** 填到一半的内容。访客关掉页面再打开时，用它把格子里的字填回去。 */
export interface GuestDraft {
  values?: Record<string, string>;
  note?: string;
}

interface Props {
  pending: PendingConfirm;
  disabled?: boolean;
  onResume: (body: ResumeBody) => void;
  draft?: GuestDraft;
  onDraftChange?: (draft: GuestDraft) => void;
}

/** 填表卡片：流程里的「表单」节点停下来向用户要信息。 */
function FormCard({ pending, disabled, onResume, draft, onDraftChange }: Props) {
  const fields = pending.fields ?? [];
  const [values, setValues] = useState<Record<string, string>>(draft?.values ?? {});
  const ready = fields.filter((field) => field.required).every((field) => values[field.key]?.trim());
  const change = (key: string, value: string) => {
    const next = { ...values, [key]: value };
    setValues(next);
    onDraftChange?.({ ...draft, values: next });
  };
  return (
    <div className="confirm-card pending-card" role="group" aria-label="需要你填写">
      <div className="confirm-card-title">{pending.title || '需要你补充信息'}</div>
      {pending.prompt ? <div className="pending-prompt">{pending.prompt}</div> : null}
      <div className="pending-fields">
        {fields.map((field) => (
          <div key={field.key}>
            <Typography.Text strong>
              {field.label}
              {field.required ? <span className="app-required">*</span> : <span className="app-optional">（可选）</span>}
            </Typography.Text>
            <div className="app-form-input">
              <FieldInput field={field} value={values[field.key] ?? ''} onChange={(value) => change(field.key, value)} />
            </div>
          </div>
        ))}
      </div>
      <div className="confirm-card-actions">
        <Button type="primary" size="small" icon={<SendOutlined />} disabled={disabled || !ready} onClick={() => onResume({ answer: values })}>
          提交
        </Button>
      </div>
    </div>
  );
}

/** 选择卡片：流程里的「选择」节点让用户挑一项（比如「确认大纲」或「重新生成」），还可以补一句说明。 */
function ChoiceCard({ pending, disabled, onResume, draft, onDraftChange }: Props) {
  const [note, setNote] = useState(draft?.note ?? '');
  const options = pending.options ?? [];
  return (
    <div className="confirm-card pending-card" role="group" aria-label="需要你选择">
      <div className="confirm-card-title">
        {pending.title || '请选择'}
        {pending.round && pending.round > 1 ? <span className="pending-round">第 {pending.round} 轮</span> : null}
      </div>
      {pending.prompt ? <div className="pending-prompt">{pending.prompt}</div> : null}
      {pending.allowNote ? (
        <Input.TextArea
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            onDraftChange?.({ ...draft, note: event.target.value });
          }}
          placeholder="补充说明（可选），例如：多写一章风险分析"
          aria-label="补充说明"
          autoSize={{ minRows: 2, maxRows: 5 }}
          maxLength={500}
          className="pending-note"
        />
      ) : null}
      <div className="confirm-card-actions pending-options">
        {options.map((option, index) => (
          <Button
            key={option.id}
            type={index === 0 ? 'primary' : 'default'}
            size="small"
            disabled={disabled}
            onClick={() => onResume({ choice: option.id, note })}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** 对话停下来等用户时显示的卡片：按类型分发到工具确认、填表、选择三种。Agent 和 Chat Flow 共用。 */
export default function PendingCard({ pending, disabled, onResume, draft, onDraftChange }: Props) {
  if (pending.kind === 'form') {
    return <FormCard pending={pending} disabled={disabled} onResume={onResume} draft={draft} onDraftChange={onDraftChange} />;
  }
  if (pending.kind === 'choice') {
    return <ChoiceCard pending={pending} disabled={disabled} onResume={onResume} draft={draft} onDraftChange={onDraftChange} />;
  }
  return (
    <div className="confirm-card" role="group" aria-label="需要你确认">
      <div className="confirm-card-title">需要你确认：{pending.toolName}</div>
      {pending.description ? <div className="confirm-card-desc">{pending.description}</div> : null}
      <dl className="confirm-card-args">
        {Object.entries(pending.args).map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{String(value)}</dd>
          </div>
        ))}
      </dl>
      <div className="confirm-card-actions">
        <Button type="primary" size="small" icon={<CheckOutlined />} disabled={disabled} onClick={() => onResume({ approve: true })}>
          确认执行
        </Button>
        <Button size="small" icon={<CloseOutlined />} disabled={disabled} onClick={() => onResume({ approve: false })}>
          取消
        </Button>
      </div>
    </div>
  );
}
