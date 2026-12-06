import { useEffect, useState } from 'react';
import { StopOutlined } from '@ant-design/icons';
import { App, Result, Spin, Typography } from 'antd';
import { useParams } from 'react-router-dom';
import { ApiError, api, apiStream } from '../api';
import { applyStreamEvent, describeRequest, startLocalExchange } from '../appStream';
import AppChat from '../components/AppChat';
import AppIcon from '../components/AppIcon';
import type { ChatMessage } from '../domain';
import type { ShareInfo } from '../opsDomain';
import { readEvents } from '../sse';

/** 分享链接打开的页面：不用登录，只有一个应用的对话框。看不到提示词和任何后台功能。 */
export default function SharePage() {
  const { token = '' } = useParams();
  const { message: messageApi } = App.useApp();
  const [info, setInfo] = useState<ShareInfo | null>(null);
  const [failure, setFailure] = useState<{ status: number; message: string } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);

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
      await readEvents(body, (event) => {
        setMessages((current) => applyStreamEvent(current, event));
        if (event.type === 'error') {
          messageApi.error(event.message || '回答失败');
        }
      });
      setInfo((current) => (current && current.remainingUses !== null ? { ...current, remainingUses: Math.max(0, current.remainingUses - 1) } : current));
    } catch (error) {
      setMessages((current) => current.slice(0, -2));
      messageApi.error(error instanceof ApiError ? error.message : '发送失败');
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
          blockedReason={usedUp ? '这个链接的使用次数已用完' : undefined}
        />
      </div>
      <footer className="share-footer">
        {info.remainingUses !== null ? `还可以提问 ${info.remainingUses} 次 · ` : ''}
        {info.expiresAt ? `链接有效期至 ${info.expiresAt.slice(0, 10)} · ` : ''}AI 生成的内容可能有误，请核对重要信息
      </footer>
    </main>
  );
}
