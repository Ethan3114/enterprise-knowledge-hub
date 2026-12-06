import { useEffect, useRef, useState } from 'react';
import { StopOutlined } from '@ant-design/icons';
import { App, Result, Spin, Typography } from 'antd';
import { useParams } from 'react-router-dom';
import { ApiError, api, apiStream } from '../api';
import { applyStreamEvent, describeRequest, startLocalExchange } from '../appStream';
import AppChat from '../components/AppChat';
import AppIcon from '../components/AppIcon';
import type { ChatMessage } from '../domain';
import type { ShareInfo } from '../opsDomain';
import type { ResumeBody } from '../components/PendingCard';
import { readEvents, type StreamEvent } from '../sse';

/** 分享链接打开的页面：不用登录，只有一个应用的对话框。看不到提示词和任何后台功能。 */
export default function SharePage() {
  const { token = '' } = useParams();
  const { message: messageApi } = App.useApp();
  const [info, setInfo] = useState<ShareInfo | null>(null);
  const [failure, setFailure] = useState<{ status: number; message: string } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  // 续答凭证：流程 / Agent 停下来等访客时，后端发一张只能续答这次运行的凭证。只放在内存里，刷新页面就没了。
  const credential = useRef<{ runId: string; token: string } | null>(null);

  useEffect(() => {
    void api<ShareInfo>(`/share/${encodeURIComponent(token)}`)
      .then(setInfo)
      .catch((error) => setFailure({ status: error instanceof ApiError ? error.status : 0, message: error instanceof ApiError ? error.message : '暂时打不开，请稍后再试' }));
  }, [token]);

  if (failure) {
    return (
      <main className="share-page share-page-center">
        <Result
          icon={<StopOutlined />}
          status={failure.status === 404 || failure.status === 410 ? 'warning' : 'error'}
          title={failure.message}
          subTitle="如果你觉得这是个错误，请联系把链接发给你的人。"
        />
      </main>
    );
  }
  if (!info) {
    return (
      <main className="share-page share-page-center" role="status">
        <Spin size="large" />
      </main>
    );
  }

  const fieldLabels = Object.fromEntries(info.fields.map((field) => [field.key, field.label]));

  const send = async (question: string, fields: Record<string, string>) => {
    if (streaming) {
      return;
    }
    // 只把已经答完的文字对话带给后端当上下文
    const history = messages
      .filter((item) => item.status === 'success' && item.content)
      .map((item) => ({ role: item.role, content: item.content }));
    setStreaming(true);
    setMessages((current) => startLocalExchange(current, describeRequest(question, fields, fieldLabels)));
    try {
      const body = await apiStream(`/share/${encodeURIComponent(token)}/ask`, { question, fields, history });
      await readEvents(body, handleEvent);
      setInfo((current) => (current && current.remainingUses !== null ? { ...current, remainingUses: Math.max(0, current.remainingUses - 1) } : current));
    } catch (error) {
      setMessages((current) => current.slice(0, -2));
      messageApi.error(error instanceof ApiError ? error.message : '发送失败');
    } finally {
      setStreaming(false);
    }
  };

  /** 处理一个流式事件：更新消息，并记下续答凭证。 */
  const handleEvent = (event: StreamEvent) => {
    if (event.type === 'paused' && event.runId && event.resumeToken) {
      credential.current = { runId: event.runId, token: event.resumeToken };
    }
    setMessages((current) => applyStreamEvent(current, event));
    if (event.type === 'error') {
      messageApi.error(event.message || '回答失败');
    }
  };

  /** 访客答复了表单 / 选择 / 确认卡片：带上凭证，让这次运行从暂停处继续。 */
  const resume = async (message: ChatMessage, answer: ResumeBody) => {
    const held = credential.current;
    if (!message.pending || !held || held.runId !== message.pending.runId || streaming) {
      return;
    }
    setStreaming(true);
    try {
      const body = await apiStream(`/share/${encodeURIComponent(token)}/resume`, { runId: held.runId, resumeToken: held.token, ...answer });
      await readEvents(body, handleEvent);
    } catch (error) {
      const text = error instanceof ApiError ? error.message : '操作失败';
      messageApi.error(text);
      // 凭证无效、过期或这次运行已经结束：卡片不能再用了，换成一句说明，访客可以重新提问。
      if (error instanceof ApiError && [403, 409, 410].includes(error.status)) {
        credential.current = null;
        setMessages((current) =>
          current.map((item) => (item.id === message.id ? { ...item, status: 'failed', pending: null, content: item.content || `${text}。请重新提问。` } : item)),
        );
      }
    } finally {
      setStreaming(false);
    }
  };

  const usedUp = info.remainingUses === 0;

  return (
    <main className="share-page">
      <header className="share-header">
        <AppIcon icon={info.icon} color={info.color} size={44} />
        <div>
          <Typography.Title level={3}>{info.name}</Typography.Title>
          <Typography.Text type="secondary">{info.description}</Typography.Text>
        </div>
      </header>
      <div className="share-body">
        <AppChat
          fields={info.fields}
          opening={info.opening}
          suggestions={info.suggestions}
          messages={messages}
          streaming={streaming}
          onSend={(question, fields) => void send(question, fields)}
          onResume={(message, answer) => void resume(message, answer)}
          blockedReason={usedUp ? '这个链接的使用次数已用完' : undefined}
          outputFormat={info.outputFormat}
        />
      </div>
      <footer className="share-footer">
        {info.remainingUses !== null ? `还可以提问 ${info.remainingUses} 次 · ` : ''}
        {info.expiresAt ? `链接有效期至 ${info.expiresAt.slice(0, 10)} · ` : ''}AI 生成的内容可能有误，请核对重要信息
      </footer>
    </main>
  );
}
