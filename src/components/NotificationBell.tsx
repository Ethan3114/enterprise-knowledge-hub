import { useCallback, useEffect, useState } from 'react';
import { BellOutlined } from '@ant-design/icons';
import { Badge, Button, Empty, Popover, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { shortTime } from '../appDomain';
import type { AppNotification } from '../handoffDomain';

interface NotificationList {
  items: AppNotification[];
  unread: number;
}

const POLL_MS = 20_000;

/** 页面右上角的小铃铛：显示未读数量，点开是最近的通知（运行过期、人工回复、新的转人工等），点一条跳到对应页面。 */
export default function NotificationBell() {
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
      placement="bottomRight"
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
