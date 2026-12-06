import { useEffect, useRef, useState } from 'react';
import { CheckOutlined, CloseOutlined, CustomerServiceOutlined, PaperClipOutlined, RobotOutlined, SendOutlined } from '@ant-design/icons';
import { App, Button, Checkbox, Collapse, Drawer, Input, Select, Space, Tag, Typography } from 'antd';
import type { FormField } from '../appDomain';
import type { ChatMessage, RetrievalHit } from '../domain';
import type { UploadedFile } from '../uploads';
import ChunkTags from './ChunkTags';
import FeedbackButtons from './FeedbackButtons';
import StepBar from './StepBar';

interface AppChatProps {
  /** 应用的表单字段；没有字段就是纯对话应用 */
  fields: FormField[];
  opening: string;
  suggestions: string[];
  messages: ChatMessage[];
  streaming: boolean;
  /** 发送：question 是输入框里的话（表单应用可以为空），fields 是表单当前的填写内容，uploadIds 是这次附上的文件 */
  onSend: (question: string, fields: Record<string, string>, uploadIds: string[]) => void;
  /** Agent 在等确认时，用户点「确认」或「取消」 */
  onConfirm?: (message: ChatMessage, approve: boolean) => void;
  /** 传了它，输入框旁边就会出现「附件」按钮 */
  onUpload?: (file: File) => Promise<UploadedFile>;
  /** 传了它就会显示 👍👎；调试预览里的消息没有存库，所以不传 */
  onMessageChange?: (message: ChatMessage) => void;
  /** 不能发送时给用户看的原因，例如「请先选择对话模型」 */
  blockedReason?: string;
}

/** 多选的值在表单里用「、」连成一段文字，和后端约定一致。 */
const MULTI_SEPARATOR = '、';

function FieldInput({ field, value, onChange }: { field: FormField; value: string; onChange: (value: string) => void }) {
  if (field.type === 'textarea') {
    return (
      <Input.TextArea
        value={value}
        placeholder={field.placeholder}
        aria-label={field.label}
        autoSize={{ minRows: 3, maxRows: 8 }}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  if (field.type === 'select') {
    return (
      <Select
        value={value || undefined}
        allowClear
        placeholder={field.placeholder || '请选择'}
        aria-label={field.label}
        options={field.options.map((option) => ({ value: option, label: option }))}
        onChange={(next) => onChange(next ?? '')}
      />
    );
  }
  if (field.type === 'multiselect') {
    const selected = value ? value.split(MULTI_SEPARATOR) : [];
    return (
      <Checkbox.Group
        value={selected}
        options={field.options}
        onChange={(next) => onChange(next.join(MULTI_SEPARATOR))}
      />
    );
  }
  return (
    <Input value={value} placeholder={field.placeholder} aria-label={field.label} onChange={(event) => onChange(event.target.value)} />
  );
}

/**
 * 应用对话区：开场白、推荐问题、（可选）开始前的表单、消息列表、输入框。
 * 「应用使用页」和「编排页的调试预览」共用它，只是数据来源不同。
 */
export default function AppChat({
  fields,
  opening,
  suggestions,
  messages,
  streaming,
  onSend,
  onConfirm,
  onUpload,
  onMessageChange,
  blockedReason,
}: AppChatProps) {
  const { message: messageApi } = App.useApp();
  const [attachments, setAttachments] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState('');
  const [citation, setCitation] = useState<RetrievalHit | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const hasForm = fields.length > 0;
  const requiredReady = fields.filter((field) => field.required).every((field) => values[field.key]?.trim());
  const started = messages.length > 0;
  // 有一条操作在等用户确认时，先确认或取消，不让继续发新消息
  const waitingConfirm = messages.some((item) => item.role === 'assistant' && item.status === 'waiting' && item.pending);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [messages]);

  const submitForm = () => {
    if (requiredReady && !streaming && !blockedReason) {
      onSend('', values, []);
    }
  };

  const pickFile = async (file: File | undefined) => {
    if (!file || !onUpload) {
      return;
    }
    setUploading(true);
    try {
      const uploaded = await onUpload(file);
      setAttachments((current) => [...current, uploaded]);
    } catch (error) {
      messageApi.error(error instanceof Error ? error.message : '上传失败');
    } finally {
      setUploading(false);
      if (fileInput.current) {
        fileInput.current.value = '';
      }
    }
  };

  const submitQuestion = (text: string) => {
    const question = text.trim();
    if (!question || streaming || waitingConfirm || blockedReason || (hasForm && !requiredReady)) {
      return;
    }
    setDraft('');
    onSend(question, values, attachments.map((item) => item.id));
    setAttachments([]);
  };

  const formPanel = hasForm ? (
    <div className="app-form-panel">
      <Space orientation="vertical" size={12} className="full-width">
        {fields.map((field) => (
          <div key={field.key}>
            <Typography.Text strong>
              {field.label}
              {field.required ? <span className="app-required">*</span> : <span className="app-optional">（可选）</span>}
            </Typography.Text>
            <div className="app-form-input">
              <FieldInput
                field={field}
                value={values[field.key] ?? ''}
                onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))}
              />
            </div>
          </div>
        ))}
        {!started ? (
          <Button type="primary" icon={<SendOutlined />} disabled={!requiredReady || Boolean(blockedReason)} loading={streaming} onClick={submitForm}>
            开始生成
          </Button>
        ) : null}
      </Space>
    </div>
  ) : null;

  return (
    <div className="app-chat">
      <div className="app-chat-body" role="log" aria-live="polite">
        {opening ? (
          <div className="app-msg app-msg-assistant">
            <span className="app-avatar"><RobotOutlined /></span>
            <div className="app-bubble app-bubble-assistant">{opening}</div>
          </div>
        ) : null}
        {!started && !hasForm && suggestions.length ? (
          <div className="app-suggestions">
            {suggestions.map((suggestion) => (
              <Button key={suggestion} size="small" shape="round" disabled={streaming || Boolean(blockedReason)} onClick={() => submitQuestion(suggestion)}>
                {suggestion}
              </Button>
            ))}
          </div>
        ) : null}
        {hasForm ? (
          started ? (
            <Collapse
              size="small"
              className="app-form-collapse"
              items={[{ key: 'form', label: '开始前填写的内容（可修改后补充要求）', children: formPanel }]}
            />
          ) : (
            formPanel
          )
        ) : null}
        {messages.map((message, index) => {
          const isLast = index === messages.length - 1;
          if (message.role === 'user') {
            return (
              <div key={message.id} className="app-msg app-msg-user">
                <div className="app-bubble app-bubble-user">{message.content}</div>
              </div>
            );
          }
          return (
            <div key={message.id} className="app-msg app-msg-assistant">
              <span className="app-avatar"><RobotOutlined /></span>
              <div className="app-assistant-column">
                <StepBar steps={message.steps} />
                {message.content || (streaming && isLast) || !message.pending ? (
                  <div className="app-bubble app-bubble-assistant">
                    {message.content || (streaming && isLast ? '正在组织回答' : '')}
                  </div>
                ) : null}
                {message.pending && message.status === 'waiting' ? (
                  <div className="confirm-card" role="group" aria-label="需要你确认">
                    <div className="confirm-card-title">需要你确认：{message.pending.toolName}</div>
                    {message.pending.description ? <div className="confirm-card-desc">{message.pending.description}</div> : null}
                    <dl className="confirm-card-args">
                      {Object.entries(message.pending.args).map(([key, value]) => (
                        <div key={key}>
                          <dt>{key}</dt>
                          <dd>{String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="confirm-card-actions">
                      <Button type="primary" size="small" icon={<CheckOutlined />} disabled={streaming} onClick={() => onConfirm?.(message, true)}>
                        确认执行
                      </Button>
                      <Button size="small" icon={<CloseOutlined />} disabled={streaming} onClick={() => onConfirm?.(message, false)}>
                        取消
                      </Button>
                    </div>
                  </div>
                ) : null}
                {message.handoff ? (
                  <div className="handoff-tag">
                    <CustomerServiceOutlined /> 已转接人工客服
                  </div>
                ) : null}
                {message.status === 'success' && message.citations.length ? (
                  <div className="app-citations">
                    <Typography.Text type="secondary" className="small-text">引用</Typography.Text>
                    {message.citations.map((item, citationIndex) => (
                      <Tag
                        key={`${item.documentName}-${item.location}-${citationIndex}`}
                        className="app-citation-chip"
                        onClick={() => setCitation(item)}
                      >
                        [{citationIndex + 1}] {item.documentName}
                      </Tag>
                    ))}
                  </div>
                ) : null}
                {onMessageChange && message.status === 'success' && !message.id.startsWith('local-') ? (
                  <FeedbackButtons message={message} onChange={onMessageChange} />
                ) : null}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {blockedReason ? <div className="chat-requirement app-blocked">{blockedReason}</div> : null}
      {attachments.length ? (
        <div className="app-attachments" aria-label="已附上的文件">
          {attachments.map((item) => (
            <Tag key={item.id} closable onClose={() => setAttachments((current) => current.filter((file) => file.id !== item.id))}>
              <PaperClipOutlined /> {item.name}
            </Tag>
          ))}
        </div>
      ) : null}
      {!hasForm || started ? (
        <div className="chat-composer app-composer">
          {onUpload ? (
            <>
              <input
                ref={fileInput}
                type="file"
                hidden
                accept=".txt,.md,.csv,.json,.pdf,.docx,.xlsx"
                aria-label="选择要上传的文件"
                onChange={(event) => void pickFile(event.target.files?.[0])}
              />
              <Button
                shape="circle"
                icon={<PaperClipOutlined />}
                aria-label="上传文件"
                loading={uploading}
                disabled={streaming || waitingConfirm}
                onClick={() => fileInput.current?.click()}
              />
            </>
          ) : null}
          <Input.TextArea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            autoSize={{ minRows: 1, maxRows: 5 }}
            placeholder={waitingConfirm ? '请先确认或取消上面的操作' : hasForm ? '补充要求，例如：再简短一点' : '输入问题，按 Enter 发送'}
            aria-label="输入问题"
            disabled={streaming || waitingConfirm}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submitQuestion(draft);
              }
            }}
          />
          <Button
            type="primary"
            shape="circle"
            icon={<SendOutlined />}
            aria-label="发送"
            disabled={!draft.trim() || streaming || waitingConfirm || Boolean(blockedReason) || (hasForm && !requiredReady)}
            onClick={() => submitQuestion(draft)}
          />
        </div>
      ) : null}

      <Drawer title="引用资料" open={Boolean(citation)} onClose={() => setCitation(null)} size={420}>
        {citation ? (
          <Space orientation="vertical" size={10} className="full-width">
            <Typography.Text strong>{citation.documentName}</Typography.Text>
            <Typography.Text type="secondary">
              {citation.knowledgeBaseName} · {citation.location}
            </Typography.Text>
            {citation.semanticScore !== null ? <Tag color="purple">相关度 {citation.semanticScore}</Tag> : null}
            <ChunkTags metadata={citation.metadata} />
            <Typography.Paragraph className="hit-content">{citation.content}</Typography.Paragraph>
          </Space>
        ) : null}
      </Drawer>
    </div>
  );
}
