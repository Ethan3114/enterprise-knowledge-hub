import { DislikeFilled, DislikeOutlined, LikeFilled, LikeOutlined } from '@ant-design/icons';
import { App, Button, Space } from 'antd';
import { useState } from 'react';
import { ApiError, api } from '../api';
import type { ChatMessage, Feedback } from '../domain';

interface FeedbackButtonsProps {
  message: ChatMessage;
  /** 评价成功后，把更新过的消息交给页面替换 */
  onChange: (message: ChatMessage) => void;
}

/** 回答下方的 👍 / 👎。再点一次同一个按钮就是取消评价。 */
export default function FeedbackButtons({ message, onChange }: FeedbackButtonsProps) {
  const { message: messageApi } = App.useApp();
  const [saving, setSaving] = useState(false);
  const current: Feedback = message.feedback ?? '';

  const choose = async (value: 'up' | 'down') => {
    if (saving) {
      return;
    }
    const next: Feedback = current === value ? '' : value;
    setSaving(true);
    try {
      const updated = await api<ChatMessage>(`/messages/${message.id}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ value: next }),
      });
      onChange({ ...message, feedback: updated.feedback, feedbackReason: updated.feedbackReason });
      if (next === 'down') {
        messageApi.info('已记录你的反馈，谢谢');
      }
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '提交失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Space size={2} className="feedback-buttons">
      <Button
        type="text"
        size="small"
        aria-label="点赞"
        aria-pressed={current === 'up'}
        icon={current === 'up' ? <LikeFilled className="feedback-on" /> : <LikeOutlined />}
        onClick={() => void choose('up')}
      />
      <Button
        type="text"
        size="small"
        aria-label="点踩"
        aria-pressed={current === 'down'}
        icon={current === 'down' ? <DislikeFilled className="feedback-on feedback-down" /> : <DislikeOutlined />}
        onClick={() => void choose('down')}
      />
    </Space>
  );
}
