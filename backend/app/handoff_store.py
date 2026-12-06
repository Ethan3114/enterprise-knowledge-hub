"""人工接管台的数据层（B3）：转人工记录的处理进度，以及人工客服在对话里的回复。

一条转人工记录的状态（status）：
  pending  待接单：AI 把对话转了过来，还没有人接
  claimed  处理中：某个人工客服接了单（assignee_*），可以回复
  closed   已结案：处理完了；之后这个对话的新提问又交回 AI 回答

对话里只要有一条没结案（pending / claimed）的转人工，用户新发的消息就只存下来给人工看，不再让 AI 回答
（见 routes.create_message）。同一个对话同一时间只会有一条没结案的记录。
"""

import os

from .db import transaction
from .errors import AppError
from .store import new_id, now

OPEN = ("pending", "claimed")
VIEWS = ("pending", "mine", "claimed", "closed", "all")
REPLY_LIMIT = 2000


def sla_minutes() -> int:
    """待接单超过多少分钟算「超时」（页面上标红）。环境变量 HUB_HANDOFF_SLA_MIN，默认 30。"""
    try:
        return max(1, int(os.environ.get("HUB_HANDOFF_SLA_MIN", "30")))
    except ValueError:
        return 30


def _minutes_since(timestamp: str | None) -> int:
    if not timestamp:
        return 0
    from datetime import datetime

    try:
        then = datetime.fromisoformat(timestamp)
    except ValueError:
        return 0
    return max(0, int((datetime.now().astimezone() - then).total_seconds() // 60))


def out(row) -> dict:
    waiting = _minutes_since(row["created_at"]) if row["status"] == "pending" else 0
    return {
        "id": row["id"],
        "conversationId": row["conversation_id"],
        "messageId": row["message_id"],
        "appId": row["app_id"],
        "appName": row["app_name"],
        "userId": row["user_id"],
        "userName": row["user_name"],
        "reason": row["reason"],
        "summary": row["summary"],
        "status": row["status"],
        "assigneeId": row["assignee_id"],
        "assigneeName": row["assignee_name"],
        "claimedAt": row["claimed_at"],
        "closedAt": row["closed_at"],
        "closedByName": row["closed_by_name"],
        "closeNote": row["close_note"],
        "createdAt": row["created_at"],
        "waitingMinutes": waiting,
        "overdue": row["status"] == "pending" and waiting >= sla_minutes(),
    }


def get_row(handoff_id: str):
    with transaction() as connection:
        return connection.execute("SELECT * FROM handoffs WHERE id = ?", (handoff_id,)).fetchone()


def get(handoff_id: str) -> dict:
    row = get_row(handoff_id)
    if row is None:
        raise AppError("这条转人工记录不存在", 404)
    return out(row)


def open_for_conversation(conversation_id: str) -> dict | None:
    """这个对话里还没结案的转人工记录（没有就是 None）。"""
    with transaction() as connection:
        row = connection.execute(
            "SELECT * FROM handoffs WHERE conversation_id = ? AND status IN ('pending', 'claimed') "
            "ORDER BY created_at DESC, rowid DESC LIMIT 1",
            (conversation_id,),
        ).fetchone()
    return out(row) if row else None


def latest_for_conversation(conversation_id: str) -> dict | None:
    """对话页横幅用：这个对话最近一条转人工记录（含已结案的）。"""
    with transaction() as connection:
        row = connection.execute(
            "SELECT * FROM handoffs WHERE conversation_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1",
            (conversation_id,),
        ).fetchone()
    if row is None:
        return None
    item = out(row)
    # 给提问人看的只需要进度，不暴露别的（比如转人工的内部摘要）。
    return {
        "id": item["id"], "status": item["status"], "assigneeName": item["assigneeName"],
        "waitingMinutes": item["waitingMinutes"], "closeNote": item["closeNote"], "closedAt": item["closedAt"],
    }


def queue_position(handoff_id: str) -> int:
    """待接单队列里排第几（只算更早到的待接单）。不在待接单状态返回 0。"""
    with transaction() as connection:
        row = connection.execute("SELECT status, created_at FROM handoffs WHERE id = ?", (handoff_id,)).fetchone()
        if row is None or row["status"] != "pending":
            return 0
        ahead = connection.execute(
            "SELECT COUNT(*) AS n FROM handoffs WHERE status = 'pending' AND created_at < ?", (row["created_at"],)
        ).fetchone()["n"]
    return ahead + 1


def list_for_staff(view: str, user_id: str, limit: int = 200) -> list[dict]:
    """人工接管台的列表。pending 待接单（先到的在前）；mine 我处理中的；claimed 所有处理中；closed 已结案（新的在前）。"""
    if view not in VIEWS:
        raise AppError("不认识的列表类型")
    clauses, params = {
        "pending": ("status = 'pending'", []),
        "mine": ("status = 'claimed' AND assignee_id = ?", [user_id]),
        "claimed": ("status = 'claimed'", []),
        "closed": ("status = 'closed'", []),
        "all": ("1 = 1", []),
    }[view]
    order = "created_at ASC" if view == "pending" else "COALESCE(closed_at, claimed_at, created_at) DESC"
    with transaction() as connection:
        rows = connection.execute(
            f"SELECT * FROM handoffs WHERE {clauses} ORDER BY {order}, rowid DESC LIMIT ?", [*params, limit]
        ).fetchall()
    return [out(row) for row in rows]


def summary(user_id: str) -> dict:
    """导航角标和各标签上的数字。"""
    with transaction() as connection:
        rows = connection.execute("SELECT status, assignee_id, created_at FROM handoffs WHERE status != 'closed'").fetchall()
    pending = [row for row in rows if row["status"] == "pending"]
    return {
        "pending": len(pending),
        "claimed": sum(1 for row in rows if row["status"] == "claimed"),
        "mine": sum(1 for row in rows if row["status"] == "claimed" and row["assignee_id"] == user_id),
        "overdue": sum(1 for row in pending if _minutes_since(row["created_at"]) >= sla_minutes()),
    }


# ---------- 状态变化 ----------


def claim(handoff_id: str, user, *, takeover: bool = False) -> dict:
    """接单。只有待接单的能接（两个人同时点，只有一个成功）；管理员可以用 takeover 接管别人处理中的单。"""
    with transaction() as connection:
        if takeover:
            changed = connection.execute(
                "UPDATE handoffs SET status = 'claimed', assignee_id = ?, assignee_name = ?, claimed_at = ? "
                "WHERE id = ? AND status IN ('pending', 'claimed')",
                (user.id, user.name, now(), handoff_id),
            ).rowcount
        else:
            changed = connection.execute(
                "UPDATE handoffs SET status = 'claimed', assignee_id = ?, assignee_name = ?, claimed_at = ? "
                "WHERE id = ? AND status = 'pending'",
                (user.id, user.name, now(), handoff_id),
            ).rowcount
    if not changed:
        row = get_row(handoff_id)
        if row is None:
            raise AppError("这条转人工记录不存在", 404)
        if row["status"] == "closed":
            raise AppError("这条已经结案了", 409)
        raise AppError(f"已经被 {row['assignee_name'] or '别人'} 接单了", 409)
    return get(handoff_id)


def ensure_handler(handoff: dict, user) -> None:
    """回复和结案：必须是接单的人本人，或管理员。"""
    if handoff["status"] == "closed":
        raise AppError("这条已经结案了", 409)
    if handoff["status"] != "claimed":
        raise AppError("请先接单，再回复或结案", 409)
    if handoff["assigneeId"] != user.id and not user.is_admin:
        raise AppError(f"这条由 {handoff['assigneeName'] or '别人'} 处理中，你不能代为操作", 403)


def release(handoff_id: str, user) -> dict:
    """放回待接单：接单人发现自己处理不了时用。"""
    handoff = get(handoff_id)
    ensure_handler(handoff, user)
    with transaction() as connection:
        connection.execute(
            "UPDATE handoffs SET status = 'pending', assignee_id = NULL, assignee_name = '', claimed_at = NULL "
            "WHERE id = ? AND status = 'claimed'",
            (handoff_id,),
        )
    return get(handoff_id)


def human_message(conversation_id: str, user, content: str) -> str:
    """在对话里写一条人工客服的回复（和 AI 的回答一样是 assistant 消息，多记了回复人）。"""
    message_id = new_id()
    timestamp = now()
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO messages(id, conversation_id, role, content, citations, prompt_tokens, completion_tokens,
                                 duration_ms, status, author_id, author_name, created_at)
            VALUES (?, ?, 'assistant', ?, '[]', 0, 0, 0, 'success', ?, ?, ?)
            """,
            (message_id, conversation_id, content, user.id, user.name, timestamp),
        )
        connection.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (timestamp, conversation_id))
    return message_id


def reply(handoff_id: str, user, content: str) -> dict:
    handoff = get(handoff_id)
    ensure_handler(handoff, user)
    text = content.strip()
    if not text:
        raise AppError("请先写下要回复的内容")
    if len(text) > REPLY_LIMIT:
        raise AppError(f"回复不要超过 {REPLY_LIMIT} 个字")
    human_message(handoff["conversationId"], user, text)
    return handoff


def close(handoff_id: str, user, note: str) -> dict:
    handoff = get(handoff_id)
    ensure_handler(handoff, user)
    text = note.strip()[:500]
    with transaction() as connection:
        connection.execute(
            "UPDATE handoffs SET status = 'closed', closed_at = ?, closed_by_name = ?, close_note = ? "
            "WHERE id = ? AND status = 'claimed'",
            (now(), user.name, text, handoff_id),
        )
    human_message(
        handoff["conversationId"], user,
        f"本次人工服务已结束。{text}".strip() + "\n\n如果还有问题，可以继续提问，将由 AI 助手回答。",
    )
    return get(handoff_id)


def record_user_message(conversation_id: str, content: str) -> str:
    """对话处在人工处理中时，用户新发的消息：只存下来，让人工看到，不交给 AI。"""
    from .store import insert_message

    message_id = insert_message(conversation_id, "user", content)
    with transaction() as connection:
        connection.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (now(), conversation_id))
    return message_id
