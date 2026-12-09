"""站内通知（B3）：给某个人留一条消息，左侧栏底部头像旁的铃铛会显示。

用在三个地方：运行停着没人理被自动取消（通知发起人）、人工客服回复 / 结案（通知提问人）、
有新的转人工等着接单（通知所有人工客服和管理员）。
通知只放简短文字和一个站内链接，不放对话的完整内容。
"""

from .db import transaction
from .store import new_id, now

MAX_LIST = 50


def create(user_id: str | None, kind: str, title: str, body: str = "", link: str = "", *, merge: bool = False) -> None:
    """留一条通知。user_id 为空（匿名访问者等）就不留。

    merge=True：这个人已经有一条同类型、同链接、还没读的通知时，只更新它的内容和时间，不再新增，
    避免对方连发十条消息时铃铛里堆十条一样的提醒。
    """
    if not user_id:
        return
    timestamp = now()
    with transaction() as connection:
        if merge:
            existing = connection.execute(
                "SELECT id FROM notifications WHERE user_id = ? AND kind = ? AND link = ? AND read_at IS NULL",
                (user_id, kind, link),
            ).fetchone()
            if existing:
                connection.execute(
                    "UPDATE notifications SET title = ?, body = ?, created_at = ? WHERE id = ?",
                    (title[:80], body[:200], timestamp, existing["id"]),
                )
                return
        connection.execute(
            "INSERT INTO notifications(id, user_id, kind, title, body, link, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (new_id(), user_id, kind, title[:80], body[:200], link[:200], timestamp),
        )


def create_many(user_ids: list[str], kind: str, title: str, body: str = "", link: str = "") -> None:
    for user_id in user_ids:
        create(user_id, kind, title, body, link, merge=True)


def _out(row) -> dict:
    return {
        "id": row["id"],
        "kind": row["kind"],
        "title": row["title"],
        "body": row["body"],
        "link": row["link"],
        "createdAt": row["created_at"],
        "read": row["read_at"] is not None,
    }


def list_for(user_id: str) -> dict:
    """我的通知：最近 50 条（新的在前）和未读数量。"""
    with transaction() as connection:
        rows = connection.execute(
            "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?", (user_id, MAX_LIST)
        ).fetchall()
        unread = connection.execute(
            "SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL", (user_id,)
        ).fetchone()["n"]
    return {"items": [_out(row) for row in rows], "unread": unread}


def mark_read(user_id: str, notification_id: str | None = None) -> None:
    """标记已读：给了编号只标这一条（只能标自己的），不给就全部标已读。"""
    with transaction() as connection:
        if notification_id:
            connection.execute(
                "UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL",
                (now(), notification_id, user_id),
            )
        else:
            connection.execute("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL", (now(), user_id))


def staff_ids() -> list[str]:
    """所有能处理转人工的人：启用中的管理员和人工客服。"""
    with transaction() as connection:
        rows = connection.execute(
            "SELECT id FROM users WHERE status = 'active' AND (role = 'admin' OR handoff_staff = 1)"
        ).fetchall()
    return [row["id"] for row in rows]
