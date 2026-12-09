import { useMemo, useState } from 'react';
import { ClearOutlined } from '@ant-design/icons';
import { App, Button, Card } from 'antd';
import { ApiError, apiStream } from '../../api';
import type { AppDraft } from '../../appDomain';
import { applyStreamEvent, describeRequest, startLocalExchange } from '../../appStream';
import type { ChatMessage } from '../../domain';
import { readEvents } from '../../sse';
import AppChat from '../AppChat';
import { useAppState } from '../../state/AppState';

interface DebugPreviewProps {
  appId: string;
  /** 编排页里当前的配置（可以是还没保存的），调试时直接用它 */
  draft: AppDraft;
  /** Agent 应用：不需要知识库也能跑，调试时不会真的执行需确认的工具 */
  isAgent?: boolean;
}

/** 编排页右侧的「调试预览」：用当前配置试跑，不会保存对话，也不会影响正式使用的记录。 */
export default function DebugPreview({ appId, draft, isAgent = false }: DebugPreviewProps) {
  const { message: messageApi } = App.useApp();
  const { data } = useAppState();
  const hasDefaultChat = data.models.some((model) => model.capability === 'llm' && model.isDefault);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  // 清空预览时换一个 key，让表单内容也一起重置。
  const [round, setRound] = useState(0);
  const labels = useMemo(() => Object.fromEntries(draft.fields.map((field) => [field.key, field.label])), [draft.fields]);

  const blockedReason = !draft.model.modelConfigId && !hasDefaultChat
    ? '请先在左侧「模型」里选择对话模型，或到模型页把一个对话模型设为默认。'
    : !isAgent && !draft.knowledgeBaseIds.length && draft.retrieval.noHitPolicy === 'refuse'
      ? '请先在左侧「知识库与检索」里绑定知识库。'
      : undefined;

  const send = async (question: string, fields: Record<string, string>) => {
    if (streaming) {
      return;
    }
    // 对话类应用要把之前成功的几轮一起带上，AI 才记得上下文。
    const history = messages
      .filter((item) => item.status === 'success' && item.content)
      .map((item) => ({ role: item.role, content: item.content }));
    setStreaming(true);
    setMessages((current) => startLocalExchange(current, describeRequest(question, fields, labels)));
    try {
      const body = await apiStream(`/apps/${appId}/debug`, { draft, question, fields, history });
      await readEvents(body, (event) => {
        setMessages((current) => applyStreamEvent(current, event));
        if (event.type === 'error') {
          messageApi.error(event.message || '调试失败');
        }
      });
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '调试失败');
    } finally {
      setStreaming(false);
    }
  };

  return (
    <Card
      title="调试预览"
      className="editor-preview"
      extra={
        <Button
          size="small"
          type="text"
          icon={<ClearOutlined />}
          disabled={streaming || !messages.length}
          onClick={() => {
            setMessages([]);
            setRound((value) => value + 1);
          }}
        >
          清空
        </Button>
      }
      styles={{ body: { padding: 0 } }}
    >
      <AppChat
        key={round}
        fields={draft.fields}
        opening={draft.experience.opening}
        suggestions={draft.experience.suggestions}
        messages={messages}
        streaming={streaming}
        onSend={(question, fields) => void send(question, fields)}
        // 调试预览里 Agent 不会真的执行需确认的工具，所以没有「确认」环节
        blockedReason={blockedReason}
        outputFormat={draft.experience.outputFormat}
      />
    </Card>
  );
}
