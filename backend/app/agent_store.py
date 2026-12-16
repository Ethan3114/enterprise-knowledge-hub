"""Agent 运行记录、转人工记录和对话临时上传文件的数据读写。

这个文件只管数据库，不判断「谁能做」。
"""

import json
from datetime import datetime, timedelta

from .config import files_dir
from .db import transaction
from .store import new_id, now

UPLOAD_TTL_HOURS = 24


# ---------- Agent 运行（暂停等确认时存档） ----------


def create_run(conversation_id: str, message_id: str, app_id: str, user_id: str | None, state: dict,
               *, run_id: str | None = None) -> str:
    run_id = run_id or new_id()
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO agent_runs(id, conversation_id, message_id, app_id, user_id, status, state, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'waiting', ?, ?, ?)
            """,
            (run_id, conversation_id, message_id, app_id, user_id, json.dumps(state, ensure_ascii=False), now(), now()),
        )
    return run_id


def get_run(run_id: str) -> dict | None:
    with transaction() as connection:
        row = connection.execute("SELECT * FROM agent_runs WHERE id = ?", (run_id,)).fetchone()
    if row is None:
        return None
    return {**dict(row), "state": json.loads(row["state"])}


def update_run(run_id: str, status: str, state: dict | None = None) -> None:
    with transaction() as connection:
        if state is None:
            connection.execute("UPDATE agent_runs SET status = ?, updated_at = ? WHERE id = ?", (status, now(), run_id))
        else:
            connection.execute(
                "UPDATE agent_runs SET status = ?, state = ?, updated_at = ? WHERE id = ?",
                (status, json.dumps(state, ensure_ascii=False), now(), run_id),
            )


def claim_waiting_run(run_id: str) -> bool:
    """抢占一次续答：只有还在「等待」的运行才能被占用，一条 SQL 里判断并改成「运行中」。
    同一张确认卡片被点了好几次（双击、两个标签页、脚本重放）时，只有第一个请求能继续，其余得到 False，工具不会重复执行。"""
    with transaction() as connection:
        return connection.execute(
            "UPDATE agent_runs SET status = 'running', updated_at = ? WHERE id = ? AND status = 'waiting'",
            (now(), run_id),
        ).rowcount > 0


def waiting_runs(conversation_id: str) -> list[dict]:
    with transaction() as connection:
        rows = connection.execute(
            "SELECT id, message_id FROM agent_runs WHERE conversation_id = ? AND status = 'waiting'", (conversation_id,)
        ).fetchall()
    return [dict(row) for row in rows]


def set_message_flags(message_id: str, *, handoff: bool | None = None, pending: dict | None | bool = False) -> None:
    """给消息打标记：handoff=True 表示已转人工；pending 是待确认的工具调用（None 表示清掉）。"""
    with transaction() as connection:
        if handoff is not None:
            connection.execute("UPDATE messages SET handoff = ? WHERE id = ?", (1 if handoff else 0, message_id))
        if pending is not False:
            connection.execute(
                "UPDATE messages SET pending = ? WHERE id = ?",
                (json.dumps(pending, ensure_ascii=False) if pending else "", message_id),
            )


def set_message_status(message_id: str, status: str) -> None:
    with transaction() as connection:
        connection.execute("UPDATE messages SET status = ? WHERE id = ?", (status, message_id))


# ---------- 转人工 ----------


def create_handoff(*, conversation_id: str, message_id: str | None, app_id: str, app_name: str,
                   user_id: str | None, user_name: str, reason: str, summary: str) -> str:
    handoff_id = new_id()
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO handoffs(id, conversation_id, message_id, app_id, app_name, user_id, user_name,
                                 reason, summary, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
            """,
            (handoff_id, conversation_id, message_id, app_id, app_name, user_id, user_name,
             reason[:200], summary[:1500], now()),
        )
    return handoff_id


def list_handoffs(app_id: str, limit: int = 100) -> list[dict]:
    with transaction() as connection:
        rows = connection.execute(
            "SELECT * FROM handoffs WHERE app_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?", (app_id, limit)
        ).fetchall()
    return [
        {
            "id": row["id"],
            "conversationId": row["conversation_id"],
            "messageId": row["message_id"],
            "appId": row["app_id"],
            "userName": row["user_name"],
            "reason": row["reason"],
            "summary": row["summary"],
            "status": row["status"],
            "assigneeName": row["assignee_name"],
            "closedAt": row["closed_at"],
            "createdAt": row["created_at"],
        }
        for row in rows
    ]


# ---------- 对话里上传的临时文件 ----------


def purge_expired_uploads() -> None:
    with transaction() as connection:
        rows = connection.execute("SELECT id FROM chat_uploads WHERE expires_at < ?", (now(),)).fetchall()
        connection.execute("DELETE FROM chat_uploads WHERE expires_at < ?", (now(),))
    folder = files_dir() / "chat-uploads"
    for row in rows:
        path = folder / f"{row['id']}.bin"
        if path.is_file():
            path.unlink()


def create_upload(user_id: str, name: str, size: int, text: str) -> dict:
    upload_id = new_id()
    expires = (datetime.now().astimezone() + timedelta(hours=UPLOAD_TTL_HOURS)).isoformat(timespec="seconds")
    with transaction() as connection:
        connection.execute(
            "INSERT INTO chat_uploads(id, user_id, name, size, chars, text, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (upload_id, user_id, name, size, len(text), text, now(), expires),
        )
    return {"id": upload_id, "name": name, "size": size, "chars": len(text), "expiresAt": expires}


def get_uploads(upload_ids: list[str], user_id: str) -> list[dict]:
    """取出属于这个用户、还没过期的上传文件（别人的、过期的当作不存在）。"""
    if not upload_ids:
        return []
    placeholders = ",".join("?" * len(upload_ids))
    with transaction() as connection:
        rows = connection.execute(
            f"SELECT * FROM chat_uploads WHERE id IN ({placeholders}) AND user_id = ? AND expires_at >= ?",
            [*upload_ids, user_id, now()],
        ).fetchall()
    order = {value: index for index, value in enumerate(upload_ids)}
    return sorted((dict(row) for row in rows), key=lambda row: order[row["id"]])
