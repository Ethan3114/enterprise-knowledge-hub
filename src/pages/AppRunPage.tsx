import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftOutlined, BookOutlined, EditOutlined, PlusOutlined, RobotOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Empty, Select, Tag, Typography } from 'antd';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError, api, apiStream } from '../api';
import { appStatusLabels, type AppDetail } from '../appDomain';
import { applyStreamEvent, carryPreview, describeRequest, startLocalExchange } from '../appStream';
import AppChat from '../components/AppChat';
import type { ResumeBody } from '../components/PendingCard';
import AppIcon from '../components/AppIcon';
import PageFrame from '../components/PageFrame';
import { canEditApps } from '../enterprise';
import type { ChatMessage, Conversation, ConversationHandoff } from '../domain';
import { readEvents } from '../sse';
import { uploadChatFile } from '../uploads';
import { useAppState } from '../state/AppState';

/** 应用使用页：左边是这个应用下的历史对话，中间是对话（或表单 + 结果）。 */
export default function AppRunPage() {
  const { appId = '' } = useParams();
  const { data } = useAppState();
  const { message: messageApi } = App.useApp();
  const navigate = useNavigate();
  const [app, setApp] = useState<AppDetail | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [knowledgeBaseIds, setKnowledgeBaseIds] = useState<string[]>([]);
  const [modelId, setModelId] = useState<string>();
  const [streaming, setStreaming] = useState(false);
  const [handoff, setHandoff] = useState<ConversationHandoff | null>(null);
  const [searchParams] = useSearchParams();
  // 通知、工作台「最近使用」会带 ?conversation=编号 进来，直接打开那一次对话。
  const wantedConversation = searchParams.get('conversation');
  // 手动换对话（新对话 / 点历史）时 +1，让对话区重新开始；发送消息过程中保持不变，表单内容才不会丢。
  const [chatKey, setChatKey] = useState(0);
  // 开发者和管理员能看到并调整知识库、模型；业务使用者只用应用，配置由应用自己决定。
  const canEdit = canEditApps(data.role);
  const llmModels = data.models.filter((model) => model.capability === 'llm');
  const defaultLlmId = llmModels.find((model) => model.isDefault)?.id;
  const readyKnowledgeBases = data.knowledgeBases.filter((knowledgeBase) =>
    knowledgeBase.documents.some((document) => document.status === 'ready'),
  );
  const fieldLabels = useMemo(
    () => Object.fromEntries((app?.draft.fields ?? []).map((field) => [field.key, field.label])),
    [app],
  );

  const loadConversations = useCallback(async () => {
    const list = await api<Conversation[]>(`/apps/${appId}/conversations`);
    setConversations(list);
    return list;
  }, [appId]);

  useEffect(() => {
    let active = true;
    setApp(null);
    setMissing(null);
    setActiveId(undefined);
    setMessages([]);
    setHandoff(null);
    void api<AppDetail>(`/apps/${appId}`)
      .then((result) => {
        if (!active) {
          return;
        }
        setApp(result);
        setKnowledgeBaseIds(result.draft.knowledgeBaseIds);
        setModelId(result.draft.model.modelConfigId ?? undefined);
        void loadConversations().catch(() => setConversations([]));
      })
      .catch((error) => {
        if (active) {
          setMissing(error instanceof ApiError ? error.message : '这个应用不存在。');
        }
      });
    return () => {
      active = false;
    };
  }, [appId, loadConversations]);

  // 应用自己没指定模型、这次也还没选时，用全站默认对话模型。
  useEffect(() => {
    if (!modelId && defaultLlmId) {
      setModelId(defaultLlmId);
    }
  }, [modelId, defaultLlmId]);

  useEffect(() => {
    if (app && wantedConversation) {
      setChatKey((value) => value + 1);
      void openConversation(wantedConversation).catch(() => undefined);
    }
    // 只在应用读好、或地址里的对话编号变了时打开
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app?.id, wantedConversation]);

  // 对话已转人工、还没结案时，每 4 秒读一次：人工的回复和处理进度会自己出现，不用手动刷新。
  useEffect(() => {
    if (!activeId || streaming || !handoff || handoff.status === 'closed') {
      return undefined;
    }
    const timer = window.setInterval(() => {
      void api<Conversation>(`/conversations/${activeId}`)
        .then((detail) => {
          setMessages(detail.messages ?? []);
          setHandoff(detail.handoff ?? null);
        })
        .catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [activeId, streaming, handoff]);

  const openConversation = async (conversationId: string) => {
    const detail = await api<Conversation>(`/conversations/${conversationId}`);
    setActiveId(detail.id);
    setMessages((current) => carryPreview(current, detail.messages ?? []));
    setHandoff(detail.handoff ?? null);
    if (detail.knowledgeBaseIds.length) {
      setKnowledgeBaseIds(detail.knowledgeBaseIds);
    }
    if (detail.modelConfigId) {
      setModelId(detail.modelConfigId);
    }
  };

  const startNewConversation = () => {
    setChatKey((value) => value + 1);
    setActiveId(undefined);
    setMessages([]);
    setHandoff(null);
  };

  const send = async (question: string, fields: Record<string, string>, uploadIds: string[] = []) => {
    if (!app || streaming) {
      return;
    }
    setStreaming(true);
    setMessages((current) => startLocalExchange(current, describeRequest(question, fields, fieldLabels)));
    try {
      let conversationId = activeId;
      if (!conversationId) {
        const created = await api<Conversation>(`/apps/${app.id}/conversations`, { method: 'POST' });
        conversationId = created.id;
        setActiveId(created.id);
      }
      const body = await apiStream(`/conversations/${conversationId}/messages`, {
        content: question,
        fields,
        knowledgeBaseIds,
        modelConfigId: modelId,
        uploadIds,
      });
      await readEvents(body, (event) => {
        setMessages((current) => applyStreamEvent(current, event));
        if (event.type === 'error') {
          messageApi.error(event.message || '回答失败');
        }
      });
      await openConversation(conversationId);
      await loadConversations();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '发送失败');
    } finally {
      setStreaming(false);
    }
  };

  /** 对话在等用户时（工具确认 / 填表 / 选择），提交答复：让它从暂停的地方继续。 */
  const resumePending = async (message: ChatMessage, answer: ResumeBody) => {
    if (!message.pending || streaming) {
      return;
    }
    setStreaming(true);
    try {
      const body = await apiStream(`/runs/${message.pending.runId}/resume`, answer);
      await readEvents(body, (event) => {
        setMessages((current) => applyStreamEvent(current, event));
        if (event.type === 'error') {
          messageApi.error(event.message || '执行失败');
        }
      });
      if (activeId) {
        await openConversation(activeId);
      }
      await loadConversations();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '操作失败');
    } finally {
      setStreaming(false);
    }
  };

  const replaceMessage = (updated: ChatMessage) => {
    setMessages((current) => current.map((item) => (item.id === updated.id ? updated : item)));
  };

  if (missing) {
    return (
      <PageFrame title="应用" description={missing}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/apps')}>返回应用</Button>
      </PageFrame>
    );
  }

  if (!app) {
    return (
      <PageFrame title="应用" description="正在打开应用。">
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="正在读取应用" />
      </PageFrame>
    );
  }

  const isAgent = app.type === 'agent';
  const isFlow = app.type === 'chatflow';
  const needsSetup = !isAgent && !isFlow && !knowledgeBaseIds.length && app.draft.retrieval.noHitPolicy === 'refuse';
  const blockedReason = !canEdit || isFlow
    ? undefined
    : !modelId
      ? '请先在上方选择对话模型。'
      : needsSetup
        ? '请先在上方选择至少一个知识库。'
        : undefined;

  return (
    <PageFrame
      title={app.name}
      description={app.description || '使用这个应用'}
      actions={
        <>
          {canEdit ? (
            <Link to={`/apps/${app.id}/edit`}>
              <Button icon={<EditOutlined />}>编排</Button>
            </Link>
          ) : null}
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/apps')}>返回应用</Button>
        </>
      }
    >
      <div className="app-run-shell">
        <Card className="app-run-side" styles={{ body: { padding: 0 } }}>
          <div className="app-run-side-head">
            <AppIcon icon={app.icon} color={app.color} />
            <div>
              <Typography.Text strong>{app.name}</Typography.Text>
              <div>
                <Tag color={app.status === 'published' ? 'success' : 'default'}>{appStatusLabels[app.status]}</Tag>
              </div>
            </div>
          </div>
          <div className="app-run-side-actions">
            <Button block icon={<PlusOutlined />} disabled={streaming} onClick={startNewConversation}>新对话</Button>
          </div>
          <Typography.Text type="secondary" className="app-run-side-title">历史记录</Typography.Text>
          {conversations.length ? (
            <div className="session-list">
              {conversations.map((conversation) => (
                <button
                  key={conversation.id}
                  type="button"
                  disabled={streaming}
                  className={conversation.id === activeId ? 'session-item session-item-active' : 'session-item'}
                  onClick={() => {
                    setChatKey((value) => value + 1);
                    void openConversation(conversation.id);
                  }}
                >
                  {conversation.title}
                </button>
              ))}
            </div>
          ) : (
            <div className="chat-empty-compact">
              <Typography.Text type="secondary">还没有对话</Typography.Text>
            </div>
          )}
        </Card>

        <Card className="app-run-main" styles={{ body: { padding: 0 } }}>
          {canEdit && !isFlow ? (
          <div className="chat-config-bar">
            {isAgent ? null : <Select
              mode="multiple"
              maxTagCount="responsive"
              value={knowledgeBaseIds}
              onChange={setKnowledgeBaseIds}
              prefix={<BookOutlined />}
              placeholder="选择知识库"
              aria-label="选择应用知识库"
              options={data.knowledgeBases.map((knowledgeBase) => ({
                value: knowledgeBase.id,
                label: knowledgeBase.name,
                disabled: !readyKnowledgeBases.some((item) => item.id === knowledgeBase.id),
              }))}
              className="chat-config-select"
            />}
            <Select
              value={modelId}
              onChange={setModelId}
              prefix={<RobotOutlined />}
              placeholder="选择 LLM"
              aria-label="选择应用模型"
              options={llmModels.map((model) => ({
                value: model.id,
                label: model.isDefault ? `${model.displayName}（默认对话）` : model.displayName,
              }))}
              className="chat-config-select"
            />
          </div>
          ) : null}
          {handoff && handoff.status !== 'closed' ? (
            <Alert
              showIcon
              type="info"
              className="handoff-banner"
              title={
                handoff.status === 'pending'
                  ? `已转给人工客服，正在排队${handoff.position > 1 ? `（前面还有 ${handoff.position - 1} 位）` : ''}。你可以继续补充问题，人工会一起看到。`
                  : `${handoff.assigneeName || '人工客服'} 正在为你处理。你现在发的消息会直接交给 ta，AI 暂时不再回答。`
              }
            />
          ) : handoff?.status === 'closed' && messages[messages.length - 1]?.author ? (
            <Alert showIcon type="success" className="handoff-banner" title="人工服务已结束。继续提问将由 AI 助手回答。" />
          ) : null}
          <AppChat
            key={`${app.id}-${chatKey}`}
            fields={app.draft.fields}
            opening={app.draft.experience.opening}
            suggestions={app.draft.experience.suggestions}
            messages={messages}
            streaming={streaming}
            onSend={(question, fields, uploadIds) => void send(question, fields, uploadIds)}
            onResume={(message, answer) => void resumePending(message, answer)}
            onUpload={app.draft.experience.allowUpload ? uploadChatFile : undefined}
            onMessageChange={replaceMessage}
            blockedReason={blockedReason}
            outputFormat={app.draft.experience.outputFormat}
          />
        </Card>
      </div>
    </PageFrame>
  );
}
