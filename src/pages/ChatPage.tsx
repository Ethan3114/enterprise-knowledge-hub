import { useCallback, useEffect, useState } from 'react';
import { BookOutlined, RobotOutlined } from '@ant-design/icons';
import { App, Button, Card, Dropdown, Select, Typography } from 'antd';
import { Link } from 'react-router-dom';
import { ApiError, api, apiStream } from '../api';
import { applyStreamEvent, carryPreview, startLocalExchange } from '../appStream';
import AppChat from '../components/AppChat';
import PageFrame from '../components/PageFrame';
import type { ChatMessage, Conversation } from '../domain';
import { readEvents } from '../sse';
import { useAppState } from '../state/AppState';

/**
 * 不挂在某个应用上的对话。
 * 走 /api/conversations（不带应用编号），所以问的话不会进某个应用的对话日志。
 * 样子跟业务对话同一套气泡，页顶自己选知识库和模型。
 */
export default function ChatPage() {
  const { data } = useAppState();
  const { message: messageApi } = App.useApp();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [knowledgeBaseIds, setKnowledgeBaseIds] = useState<string[]>([]);
  const [modelId, setModelId] = useState<string>();
  const [streaming, setStreaming] = useState(false);
  const [chatKey, setChatKey] = useState(0);
  const llmModels = data.models.filter((model) => model.capability === 'llm');
  const defaultModelId = llmModels.find((model) => model.isDefault)?.id;
  // 「仅通过应用使用」的库不能在这里直接问，后端也会拒绝。
  const chatKnowledgeBases = data.knowledgeBases.filter((knowledgeBase) => knowledgeBase.myPerm !== 'app');
  const readyIds = new Set(
    chatKnowledgeBases
      .filter((knowledgeBase) => knowledgeBase.documents.some((document) => document.status === 'ready'))
      .map((knowledgeBase) => knowledgeBase.id),
  );

  const loadConversations = useCallback(async () => {
    const list = await api<Conversation[]>('/conversations');
    setConversations(list);
    return list;
  }, []);

  useEffect(() => {
    void loadConversations().catch(() => setConversations([]));
  }, [loadConversations]);

  useEffect(() => {
    setModelId((current) => current ?? defaultModelId);
  }, [defaultModelId]);

  const openConversation = async (conversationId: string) => {
    const detail = await api<Conversation>(`/conversations/${conversationId}`);
    setActiveId(detail.id);
    setMessages((current) => carryPreview(current, detail.messages ?? []));
    setKnowledgeBaseIds(detail.knowledgeBaseIds);
    setModelId(detail.modelConfigId ?? defaultModelId);
  };

  const startNewConversation = () => {
    setChatKey((value) => value + 1);
    setActiveId(undefined);
    setMessages([]);
    setModelId(defaultModelId);
  };

  const send = async (question: string) => {
    if (!question.trim() || !modelId || !knowledgeBaseIds.length || streaming) {
      return;
    }
    setStreaming(true);
    setMessages((current) => startLocalExchange(current, question.trim()));
    try {
      let conversationId = activeId;
      if (!conversationId) {
        const created = await api<Conversation>('/conversations', { method: 'POST' });
        conversationId = created.id;
        setActiveId(created.id);
      }
      const body = await apiStream(`/conversations/${conversationId}/messages`, {
        content: question.trim(),
        knowledgeBaseIds,
        modelConfigId: modelId,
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

  const replaceMessage = (updated: ChatMessage) => {
    setMessages((current) => current.map((item) => (item.id === updated.id ? updated : item)));
  };

  const blockedReason = !llmModels.length
    ? '还没有可用的对话模型。'
    : !modelId
      ? '请先在上方选择对话模型。'
      : !chatKnowledgeBases.length
        ? '还没有可以直接提问的知识库。'
        : !readyIds.size
          ? '知识库还没有构建完成的资料，建好之后才能问。'
          : !knowledgeBaseIds.length
            ? '请先在上方选择至少一个知识库。'
            : undefined;

  const historyItems = conversations.length
    ? conversations.map((conversation) => ({
        key: conversation.id,
        label: conversation.title,
        disabled: streaming,
        onClick: () => {
          setChatKey((value) => value + 1);
          void openConversation(conversation.id).catch(() => messageApi.error('打不开这条对话'));
        },
      }))
    : [{ key: 'empty', label: '还没有对话', disabled: true }];

  return (
    <PageFrame title="直接问" description="自己选知识库和模型来问。这些对话不挂在某个应用上。">
      <div className="free-chat-bar">
        <Select
          mode="multiple"
          maxTagCount="responsive"
          value={knowledgeBaseIds}
          onChange={setKnowledgeBaseIds}
          prefix={<BookOutlined />}
          placeholder="选知识库"
          aria-label="选知识库"
          options={chatKnowledgeBases.map((knowledgeBase) => ({
            value: knowledgeBase.id,
            label: knowledgeBase.name,
            disabled: !readyIds.has(knowledgeBase.id),
          }))}
          className="free-chat-select"
        />
        <Select
          value={modelId}
          onChange={setModelId}
          prefix={<RobotOutlined />}
          placeholder="选模型"
          aria-label="选模型"
          options={llmModels.map((model) => ({
            value: model.id,
            label: model.isDefault ? `${model.displayName}（默认）` : model.displayName,
          }))}
          className="free-chat-select"
        />
        <Button disabled={streaming} onClick={startNewConversation}>
          新对话
        </Button>
        <Dropdown trigger={['click']} menu={{ items: historyItems }}>
          <Button disabled={streaming}>历史记录</Button>
        </Dropdown>
      </div>
      {!chatKnowledgeBases.length ? (
        <div className="chat-requirement">
          <Typography.Text type="secondary">还没有可以直接提问的知识库。</Typography.Text>
          {data.role === 'admin' || data.role === 'manager' ? <Link to="/knowledge-bases">前往创建</Link> : null}
        </div>
      ) : null}
      {!llmModels.length ? (
        <div className="chat-requirement">
          <Typography.Text type="secondary">还没有对话模型。</Typography.Text>
          {data.role === 'admin' ? <Link to="/models?tab=models">前往配置</Link> : null}
        </div>
      ) : null}
      <Card className="free-chat-main" styles={{ body: { padding: 0 } }}>
        <AppChat
          key={chatKey}
          fields={[]}
          opening=""
          suggestions={[]}
          messages={messages}
          streaming={streaming}
          onSend={(question) => void send(question)}
          onMessageChange={replaceMessage}
          blockedReason={blockedReason}
        />
      </Card>
    </PageFrame>
  );
}
