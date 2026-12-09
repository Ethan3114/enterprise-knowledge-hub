"""人工接管与站内通知的表（B3）。

handoffs（转人工记录）和 messages（对话消息）是更早就有的表，B3 新增的字段在 migrate_enterprise.py 里补；
这里只放 B3 新建的表：
  notifications  站内通知。运行过期、人工客服回复、新的转人工待接单等，都往这里写一条，左侧栏底部头像旁的铃铛读它。
"""

HANDOFF_SCHEMA = """
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
"""
