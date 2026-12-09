import { useEffect, useState } from 'react';
import { StopOutlined } from '@ant-design/icons';
import { App, Result, Spin, Typography } from 'antd';
import { useParams } from 'react-router-dom';
import { ApiError, api, apiStream } from '../api';
import { applyStreamEvent, describeRequest, startLocalExchange } from '../appStream';
import AppChat from '../components/AppChat';
import AppIcon from '../components/AppIcon';
import type { GuestDraft } from '../components/PendingCard';
import type { ChatMessage } from '../domain';
import type { ShareInfo } from '../opsDomain';
import type { ResumeBody } from '../components/PendingCard';
import {
  cancelWaiting,
  expireShareResume,
  GUEST_STEP_EXPIRED,
  loadShareResume,
  saveShareResume,
  type ShareCredential,
} from '../shareResume';
import { readEvents, type StreamEvent } from '../sse';

/**
 * 分享链接打开的页面：不用登录，只有一个应用的对话框，没有左侧的工作台和设置。
 * 填到一半关掉再打开同一个链接，可以接着填；等太久没填，页面请访客重新问。
 * 续答凭证只在第一次暂停时从服务器拿到明文，所以记在这台浏览器里。
 */
function ShareChat({ token }: { token: string }) {
  const { message: messageApi } = App.useApp();
  const restored = expireShareResume(loadShareResume(token));
  const [info, setInfo] = useState<ShareInfo | null>(null);
  const [failure, setFailure] = useState<{ status: number; message: string } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(restored.messages);
  const [credential, setCredential] = useState<ShareCredential | null>(restored.credential);
  const [expiresAt, setExpiresAt] = useState<string | null>(restored.expiresAt);
  const [draft, setDraft] = useState<GuestDraft>(restored.draft);
  const [streaming, setStreaming] = useState(false);

  useEffect(() => {
    saveShareResume(token, { messages, credential, expiresAt, draft });
  }, [token, messages, credential, expiresAt, draft]);

  useEffect(() => {
    if (!credential || !expiresAt) {
      return undefined;
    }
    const delay = Date.parse(expiresAt) - Date.now();
    const apply = () => {
      setCredential(null);
      setExpiresAt(null);
      setDraft({});
      setMessages((current) => cancelWaiting(current, GUEST_STEP_EXPIRED));
    };
    if (!Number.isFinite(delay) || delay <= 0) {
      apply();
      return undefined;
    }
    const timer = window.setTimeout(apply, delay + 300);
    return () => window.clearTimeout(timer);
  }, [credential, expiresAt]);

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
    const history = messages
      .filter((item) => item.status === 'success' && item.content)
      .map((item) => ({ role: item.role, content: item.content }));
    setStreaming(true);
    setDraft({});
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

  /** 处理一个流式事件：更新消息，并记下续答凭证和它的过期时间。 */
  const handleEvent = (event: StreamEvent) => {
    if (event.type === 'paused' && event.runId && event.resumeToken) {
      setCredential({ runId: event.runId, token: event.resumeToken });
      setExpiresAt(event.expiresAt ?? null);
      setDraft({});
    }
    setMessages((current) => applyStreamEvent(current, event));
    if (event.type === 'done' || event.type === 'error') {
      setCredential(null);
      setExpiresAt(null);
      setDraft({});
    }
    if (event.type === 'error') {
      messageApi.error(event.message || '回答失败');
    }
  };

  /** 访客答复了表单 / 选择 / 确认卡片：带上凭证，让这次运行从暂停处继续。 */
  const resume = async (message: ChatMessage, answer: ResumeBody) => {
    if (!message.pending || !credential || credential.runId !== message.pending.runId || streaming) {
      return;
    }
    if (expiresAt && Date.parse(expiresAt) <= Date.now()) {
      setCredential(null);
      setExpiresAt(null);
      setDraft({});
      setMessages((current) => cancelWaiting(current, GUEST_STEP_EXPIRED));
      return;
    }
    setStreaming(true);
    try {
      const body = await apiStream(`/share/${encodeURIComponent(token)}/resume`, {
        runId: credential.runId,
        resumeToken: credential.token,
        ...answer,
      });
      await readEvents(body, handleEvent);
    } catch (error) {
      const text = error instanceof ApiError ? error.message : '操作失败';
      messageApi.error(text);
      if (error instanceof ApiError && [403, 409, 410].includes(error.status)) {
        const notice = error.status === 410 ? GUEST_STEP_EXPIRED : `${text}。请重新提问。`;
        setCredential(null);
        setExpiresAt(null);
        setDraft({});
        setMessages((current) => cancelWaiting(current, notice));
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
          guestDraft={draft}
          onGuestDraft={(next) => {
            setDraft(next);
            // 填字的当下就记下，关掉页面也不用等下一次渲染。
            saveShareResume(token, { messages, credential, expiresAt, draft: next });
          }}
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

export default function SharePage() {
  const { token = '' } = useParams();
  return <ShareChat key={token} token={token} />;
}
