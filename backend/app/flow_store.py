"""Chat Flow 运行记录的数据读写（只管数据库，不判断「谁能做」）。

status：running 运行中 / waiting 停下来等用户 / done 完成 / failed 出错 / cancelled 被取消或中断。
mode：chat 对话里的一轮 / debug 画布整体调试 / node 单节点调试 / eval 评测。
"""

import json

from .db import transaction
from .store import new_id, now


def create_run(*, app_id: str, app_version: int, user_id: str | None, mode: str, question: str, state: dict,
               conversation_id: str | None = None, message_id: str | None = None, run_id: str | None = None) -> str:
    run_id = run_id or new_id()
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO flow_runs(id, app_id, app_version, conversation_id, message_id, user_id, mode, status,
                                  question, state, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'running', ?, ?, ?, ?)
            """,
            (run_id, app_id, app_version, conversation_id, message_id, user_id, mode, question[:500],
             json.dumps(state, ensure_ascii=False), now(), now()),
        )
    return run_id


def save_run(run_id: str, status: str, state: dict, *, error: str = "", duration_ms: int = 0) -> None:
    with transaction() as connection:
        connection.execute(
            "UPDATE flow_runs SET status = ?, state = ?, error = ?, duration_ms = ?, updated_at = ? WHERE id = ?",
            (status, json.dumps(state, ensure_ascii=False), error[:500], duration_ms, now(), run_id),
        )


def set_status(run_id: str, status: str) -> None:
    with transaction() as connection:
        connection.execute("UPDATE flow_runs SET status = ?, updated_at = ? WHERE id = ?", (status, now(), run_id))


def claim_waiting_run(run_id: str) -> bool:
    """抢占一次续答：只有还在「等待」的运行才能被占用，判断和改状态在同一条 SQL 里完成。
    同一次答复被重复提交（双击、两个标签页）时，只有第一个请求能继续，另一个得到 False，节点（尤其是会写数据的工具）不会重复执行。"""
    with transaction() as connection:
        return connection.execute(
            "UPDATE flow_runs SET status = 'running', updated_at = ? WHERE id = ? AND status = 'waiting'",
            (now(), run_id),
        ).rowcount > 0


def get_run(run_id: str) -> dict | None:
    with transaction() as connection:
        row = connection.execute("SELECT * FROM flow_runs WHERE id = ?", (run_id,)).fetchone()
    if row is None:
        return None
    return {**dict(row), "state": json.loads(row["state"])}


def waiting_runs(conversation_id: str) -> list[dict]:
    with transaction() as connection:
        rows = connection.execute(
            "SELECT id, message_id FROM flow_runs WHERE conversation_id = ? AND status = 'waiting'", (conversation_id,)
        ).fetchall()
    return [dict(row) for row in rows]


def list_runs(app_id: str, *, mode: str | None = None, user_id: str | None = None, limit: int = 30) -> list[dict]:
    """某个应用最近的运行记录（不带 state，列表用）。user_id 给了就只看这个人的。"""
    sql = "SELECT * FROM flow_runs WHERE app_id = ?"
    params: list = [app_id]
    if mode:
        sql += " AND mode = ?"
        params.append(mode)
    if user_id:
        sql += " AND user_id = ?"
        params.append(user_id)
    sql += " ORDER BY created_at DESC, rowid DESC LIMIT ?"
    params.append(limit)
    with transaction() as connection:
        rows = connection.execute(sql, params).fetchall()
    return [run_summary(row) for row in rows]


def run_summary(row) -> dict:
    state = json.loads(row["state"])
    steps = state.get("steps", [])
    return {
        "id": row["id"],
        "appId": row["app_id"],
        "appVersion": row["app_version"],
        "mode": row["mode"],
        "status": row["status"],
        "question": row["question"],
        "error": row["error"],
        "durationMs": row["duration_ms"],
        "nodeCount": len(steps),
        "createdAt": row["created_at"],
    }


_SENSITIVE_KEYS = ("authorization", "api_key", "apikey", "token", "secret", "password", "cookie", "passwd")


def _mask_sensitive(value: object) -> object:
    if isinstance(value, dict):
        out = {}
        for k, v in value.items():
            low = str(k).lower().replace("-", "_")
            if any(part in low for part in _SENSITIVE_KEYS) and v not in (None, ""):
                out[k] = "***"
            else:
                out[k] = _mask_sensitive(v)
        return out
    if isinstance(value, list):
        return [_mask_sensitive(item) for item in value]
    return value


def find_latest_node_step(app_id: str, node_id: str, limit: int = 50) -> dict:
    """查找应用最近一次包含指定 nodeId 的真实运行步骤，并脱敏敏感字段。"""
    with transaction() as connection:
        rows = connection.execute(
            "SELECT id, mode, status, created_at, duration_ms, state FROM flow_runs WHERE app_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?",
            (app_id, limit),
        ).fetchall()
    for row in rows:
        try:
            state = json.loads(row["state"])
        except Exception:
            continue
        steps = state.get("steps") or []
        for step in reversed(steps):
            if step.get("nodeId") == node_id:
                return {
                    "found": True,
                    "runId": row["id"],
                    "mode": row["mode"],
                    "runStatus": row["status"],
                    "createdAt": row["created_at"],
                    "step": _mask_sensitive(step),
                }
    return {"found": False}
