"""应用级对话日志：按应用查看、筛选，以及每个应用近 7 天的使用统计。

「调试」和「评测」产生的日志（channel = debug / eval）默认不算在业务日志里，只有明确选「调试」渠道才看得到。
"""

import json
from datetime import datetime, timedelta

from .db import transaction

CHANNELS = {
    "workbench": "工作台",
    "chat": "在线对话",
    "debug": "调试",
    "eval": "评测",
    "api": "API 调用",
    "share": "分享链接",
}
# 不算业务数据的渠道：调试、评测（都是开发者自己在试）。
NON_BUSINESS_CHANNELS = ("debug", "eval")
NON_BUSINESS_SQL = "channel NOT IN ('debug', 'eval')"
OUTCOMES = {"ok": "已解决", "nohit": "未命中知识", "handoff": "转人工", "failed": "出错"}
RANGES = {"today": 0, "7d": 7, "30d": 30, "90d": 90}


def _cutoff(range_key: str) -> str | None:
    """时间范围 → 起点（本地时间 ISO 前 19 位）。all 或不认识的写法不限制。"""
    if range_key not in RANGES:
        return None
    days = RANGES[range_key]
    start = datetime.now().astimezone()
    start = start.replace(hour=0, minute=0, second=0, microsecond=0) if days == 0 else start - timedelta(days=days)
    return start.isoformat(timespec="seconds")[:19]


def _row_out(row) -> dict:
    return {
        "id": row["id"],
        "traceId": row["id"],
        "appId": row["app_id"],
        "appName": row["app_name"] or "",
        "appVersion": row["app_version"],
        "question": row["question"] or row["query"],
        "userId": row["user_id"],
        "userName": row["user_name"] or "",
        "channel": row["channel"],
        "channelLabel": CHANNELS.get(row["channel"], row["channel"] or "未知"),
        "turns": row["turns"],
        "tokens": row["prompt_tokens"] + row["completion_tokens"],
        "outcome": row["outcome"],
        "outcomeLabel": OUTCOMES.get(row["outcome"], "—"),
        "feedback": row["feedback"],
        "status": row["status"],
        "durationMs": row["duration_ms"],
        "createdAt": row["created_at"],
    }


_SELECT = """
    SELECT query_logs.*, apps.name AS app_name, users.name AS user_name
    FROM query_logs
    LEFT JOIN apps ON apps.id = query_logs.app_id
    LEFT JOIN users ON users.id = query_logs.user_id
"""


def list_app_logs(
    app_id: str,
    *,
    filter_key: str = "",
    channel: str = "",
    range_key: str = "30d",
    q: str = "",
    limit: int = 200,
) -> list[dict]:
    clauses = ["query_logs.app_id = ?", "query_logs.kind = 'app'"]
    params: list = [app_id]
    if channel:
        clauses.append("query_logs.channel = ?")
        params.append(channel)
    else:
        clauses.append("query_logs.channel NOT IN ('debug', 'eval')")
    if filter_key == "bad":
        clauses.append("query_logs.feedback = 'down'")
    elif filter_key in OUTCOMES:
        clauses.append("query_logs.outcome = ?")
        params.append(filter_key)
    cutoff = _cutoff(range_key)
    if cutoff:
        clauses.append("substr(query_logs.created_at, 1, 19) >= ?")
        params.append(cutoff)
    if q.strip():
        clauses.append("(query_logs.question LIKE ? OR query_logs.query LIKE ?)")
        params.extend([f"%{q.strip()}%"] * 2)
    with transaction() as connection:
        rows = connection.execute(
            f"{_SELECT} WHERE {' AND '.join(clauses)} ORDER BY query_logs.created_at DESC, query_logs.rowid DESC LIMIT ?",
            [*params, max(1, min(limit, 500))],
        ).fetchall()
    return [_row_out(row) for row in rows]


def get_log(log_id: str) -> dict | None:
    """一条日志的完整信息，包含执行明细（trace）。"""
    with transaction() as connection:
        row = connection.execute(f"{_SELECT} WHERE query_logs.id = ?", (log_id,)).fetchone()
    if row is None:
        return None
    try:
        trace = json.loads(row["trace"]) if row["trace"] else None
    except json.JSONDecodeError:
        trace = None
    handoff = None
    if row["message_id"]:
        with transaction() as connection:
            found = connection.execute(
                "SELECT id, status, assignee_name FROM handoffs WHERE message_id = ? ORDER BY created_at DESC LIMIT 1",
                (row["message_id"],),
            ).fetchone()
        if found:
            handoff = {"id": found["id"], "status": found["status"], "assigneeName": found["assignee_name"]}
    return {
        **_row_out(row),
        "handoff": handoff,
        "kind": row["kind"],
        "conversationId": row["conversation_id"],
        "knowledgeBaseNames": row["knowledge_base_names"],
        "modelName": row["model_name"],
        "promptTokens": row["prompt_tokens"],
        "completionTokens": row["completion_tokens"],
        "error": row["error"],
        "trace": trace,
    }


def app_stats() -> dict[str, dict]:
    """每个应用近 7 天：调用次数、使用人数、满意度（👍 / (👍+👎)，没有评价为 None）。"""
    cutoff = _cutoff("7d")
    with transaction() as connection:
        rows = connection.execute(
            """
            SELECT app_id,
                   COUNT(*) AS runs,
                   COUNT(DISTINCT CASE WHEN user_id LIKE 'api:%' OR user_id LIKE 'share:%' THEN NULL ELSE user_id END) AS users,
                   SUM(CASE WHEN feedback = 'up' THEN 1 ELSE 0 END) AS ups,
                   SUM(CASE WHEN feedback = 'down' THEN 1 ELSE 0 END) AS downs
            FROM query_logs
            WHERE kind = 'app' AND app_id IS NOT NULL AND channel NOT IN ('debug', 'eval') AND substr(created_at, 1, 19) >= ?
            GROUP BY app_id
            """,
            (cutoff,),
        ).fetchall()
    stats = {}
    for row in rows:
        rated = (row["ups"] or 0) + (row["downs"] or 0)
        stats[row["app_id"]] = {
            "runs7d": row["runs"],
            "users7d": row["users"],
            "satisfaction": round(100 * (row["ups"] or 0) / rated) if rated else None,
        }
    return stats


def month_summary() -> dict:
    """工作台「本月业务沉淀」：本月应用调用次数、覆盖员工数、新增知识片段数。"""
    month_start = datetime.now().astimezone().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    cutoff = month_start.isoformat(timespec="seconds")[:19]
    with transaction() as connection:
        usage = connection.execute(
            """
            SELECT COUNT(*) AS runs,
                   COUNT(DISTINCT CASE WHEN user_id LIKE 'api:%' OR user_id LIKE 'share:%' THEN NULL ELSE user_id END) AS users
            FROM query_logs
            WHERE kind = 'app' AND channel NOT IN ('debug', 'eval') AND substr(created_at, 1, 19) >= ?
            """,
            (cutoff,),
        ).fetchone()
        chunks = connection.execute(
            "SELECT COALESCE(SUM(chunk_count), 0) AS total FROM documents WHERE substr(updated_at, 1, 19) >= ?",
            (cutoff,),
        ).fetchone()
    return {"runs": usage["runs"], "users": usage["users"], "newChunks": chunks["total"]}
