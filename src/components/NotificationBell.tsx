import { useCallback, useEffect, useState } from 'react';
import { BellOutlined } from '@ant-design/icons';
import { Badge, Button, Empty, Popover, Typography } from 'antd';
import type { PopoverProps } from 'antd';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { shortTime } from '../appDomain';
import type { AppNotification } from '../handoffDomain';

interface NotificationList {
  items: AppNotification[];
  unread: number;
}

const POLL_MS = 20_000;

/**
 * 登录人自己的站内通知。
 * 桌面放在左侧栏底部、头像旁边，弹层向上展开；窄屏左侧栏收起，铃铛跟头像一起留在顶栏。
 * 未读数字来自「我的通知」接口，只计当前账号。接单、回复、结案、超时取消，以及客服的「有新单」，都在这条列表里。
 */
export default function NotificationBell({ placement = 'bottomRight' }: { placement?: PopoverProps['placement'] }) {
  const navigate = useNavigate();
  const [list, setList] = useState<NotificationList>({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setList(await api<NotificationList>('/notifications'));
    } catch {
      // 读不到通知不打扰用户，下次再试
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const markRead = async (id?: string) => {
    setList(await api<NotificationList>('/notifications/read', { method: 'POST', body: JSON.stringify({ id: id ?? null }) }));
  };

  const content = (
    <div className="notice-panel">
      <div className="notice-head">
        <Typography.Text strong>通知</Typography.Text>
        <Button type="link" size="small" disabled={!list.unread} onClick={() => void markRead()}>全部已读</Button>
      </div>
      {list.items.length ? (
        <ul className="notice-list" aria-label="通知列表">
          {list.items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={item.read ? 'notice-item' : 'notice-item notice-item-unread'}
                onClick={() => {
                  void markRead(item.id);
                  setOpen(false);
                  if (item.link) {
                    navigate(item.link);
                  }
                }}
              >
                <strong>{item.title}</strong>
                {item.body ? <span>{item.body}</span> : null}
                <small>{shortTime(item.createdAt)}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂时没有通知" />
      )}
    </div>
  );

  return (
    <Popover
      trigger="click"
      placement={placement}
      getPopupContainer={() => document.body}
      content={content}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          void load();
        }
      }}
    >
      <Badge count={list.unread} size="small" offset={[-2, 4]}>
        <Button type="text" shape="circle" icon={<BellOutlined />} aria-label={list.unread ? `通知（${list.unread} 条未读）` : '通知'} />
      </Badge>
    </Popover>
  );
}
