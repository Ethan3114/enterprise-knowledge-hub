"""运营看板（M5）的统计：全部来自已有的对话日志（query_logs），不另外埋点。

口径（页面上的说明和这里一致）：
  - 只统计真实使用：调试（debug）和评测（eval）产生的日志不算；API 调用、分享链接算。
  - 调用量   一次提问算一次（包含出错的）。
  - 活跃用户 提过问的登录用户数（API 调用和分享链接没有「人」，不计入）。
  - 满意度   👍 /（👍 + 👎），没有任何评价时为空。
  - 知识命中率  绑了知识库的回答里，检索到资料的占比（检索到 /（检索到 + 没检索到））。转人工、出错的不算。
  - 转人工率  转人工的提问 / 全部提问。
  - 对比     和「上一个同样长度的时间段」比：数量类显示变化百分比，比例类显示变化了几个百分点。
时间按服务器本地日期，「近 7 天」是含今天的 7 个自然日。
"""

import json
import re
from collections import Counter
from datetime import datetime, timedelta

from . import access
from .db import transaction

RANGE_DAYS = {"7d": 7, "30d": 30, "90d": 90}
EXTERNAL_USER = "(user_id LIKE 'api:%' OR user_id LIKE 'share:%')"
BUSINESS = "kind = 'app' AND app_id IS NOT NULL AND channel NOT IN ('debug', 'eval')"
# 联表查询时每个字段要带表名，免得和 apps 表的字段重名。
BUSINESS_Q = "query_logs.kind = 'app' AND query_logs.app_id IS NOT NULL AND query_logs.channel NOT IN ('debug', 'eval')"
KB_USED = "knowledge_base_ids NOT IN ('', '[]')"


def _day_start(days_ago: int) -> datetime:
    today = datetime.now().astimezone().replace(hour=0, minute=0, second=0, microsecond=0)
    return today - timedelta(days=days_ago)


def _stamp(moment: datetime) -> str:
    return moment.isoformat(timespec="seconds")[:19]


def window(range_key: str) -> tuple[int, str, str, str]:
    """(天数, 本期起点, 上期起点, 本期终点=明天零点)。"""
    days = RANGE_DAYS[range_key]
    start = _day_start(days - 1)
    return days, _stamp(start), _stamp(start - timedelta(days=days)), _stamp(_day_start(-1))


def scope_app_ids(user) -> set[str] | None:
    """这个人能在看板里看到哪些应用的数据：管理员和知识库管理员看全部（只有汇总，没有提问人信息），
    应用开发者只看自己能编辑的应用。None 表示不限制。"""
    if user.role != "developer":
        return None
    with transaction() as connection:
        rows = connection.execute("SELECT id, owner_id, dept_id FROM apps").fetchall()
    return {row["id"] for row in rows if access.can_edit_app(user, row)}


def _scope_sql(app_ids: set[str] | None, column: str = "app_id") -> tuple[str, list]:
    if app_ids is None:
        return "", []
    if not app_ids:
        return " AND 0", []
    return f" AND {column} IN ({','.join('?' * len(app_ids))})", sorted(app_ids)


def _percentile(values: list[int], percent: float) -> int:
    if not values:
        return 0
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(len(ordered) * percent))]


def _metrics(connection, app_ids: set[str] | None, start: str, end: str) -> dict:
    scope, scope_args = _scope_sql(app_ids)
    where = f"{BUSINESS} AND substr(created_at, 1, 19) >= ? AND substr(created_at, 1, 19) < ?{scope}"
    args = [start, end, *scope_args]
    row = connection.execute(
        f"""
        SELECT COUNT(*) AS runs,
               COUNT(DISTINCT CASE WHEN {EXTERNAL_USER} THEN NULL ELSE user_id END) AS users,
               SUM(CASE WHEN feedback = 'up' THEN 1 ELSE 0 END) AS ups,
               SUM(CASE WHEN feedback = 'down' THEN 1 ELSE 0 END) AS downs,
               SUM(CASE WHEN {KB_USED} AND status = 'success' AND outcome = 'ok' THEN 1 ELSE 0 END) AS kb_hit,
               SUM(CASE WHEN {KB_USED} AND status = 'success' AND outcome = 'nohit' THEN 1 ELSE 0 END) AS kb_miss,
               SUM(CASE WHEN outcome = 'handoff' THEN 1 ELSE 0 END) AS handoffs,
               SUM(CASE WHEN outcome = 'failed' THEN 1 ELSE 0 END) AS failed,
               SUM(prompt_tokens) AS prompt_tokens, SUM(completion_tokens) AS completion_tokens
        FROM query_logs WHERE {where}
        """,
        args,
    ).fetchone()
    durations = [
        item["duration_ms"]
        for item in connection.execute(
            f"SELECT duration_ms FROM query_logs WHERE {where} AND status = 'success'", args
        )
    ]
    runs = row["runs"] or 0
    ups, downs = row["ups"] or 0, row["downs"] or 0
    kb_total = (row["kb_hit"] or 0) + (row["kb_miss"] or 0)
    prompt, completion = row["prompt_tokens"] or 0, row["completion_tokens"] or 0
    return {
        "runs": runs,
        "users": row["users"] or 0,
        "satisfaction": round(100 * ups / (ups + downs), 1) if ups + downs else None,
        "rated": ups + downs,
        "hitRate": round(100 * (row["kb_hit"] or 0) / kb_total, 1) if kb_total else None,
        "noHitRate": round(100 * (row["kb_miss"] or 0) / kb_total, 1) if kb_total else None,
        "handoffRate": round(100 * (row["handoffs"] or 0) / runs, 1) if runs else None,
        "handoffs": row["handoffs"] or 0,
        "failed": row["failed"] or 0,
        "tokens": prompt + completion,
        "promptTokens": prompt,
        "completionTokens": completion,
        "avgTokens": round((prompt + completion) / runs) if runs else 0,
        "avgMs": round(sum(durations) / len(durations)) if durations else 0,
        "p95Ms": _percentile(durations, 0.95),
    }


def _delta(now_value, before_value, *, ratio: bool) -> float | None:
    """数量类：变化的百分比；比例类：变化的百分点。任何一边没有数据就是 None。"""
    if now_value is None or before_value is None:
        return None
    if ratio:
        return round(now_value - before_value, 1)
    if before_value == 0:
        return None if now_value == 0 else 100.0
    return round(100 * (now_value - before_value) / before_value, 1)


RATIO_KEYS = {"satisfaction", "hitRate", "noHitRate", "handoffRate"}
DELTA_KEYS = ["runs", "users", "satisfaction", "hitRate", "noHitRate", "handoffRate", "tokens", "avgMs"]


def overview(user, range_key: str) -> dict:
    app_ids = scope_app_ids(user)
    days, start, previous_start, end = window(range_key)
    scope, scope_args = _scope_sql(app_ids)
    scope_q, _ = _scope_sql(app_ids, "query_logs.app_id")
    with transaction() as connection:
        current = _metrics(connection, app_ids, start, end)
        previous = _metrics(connection, app_ids, previous_start, start)
        daily_rows = connection.execute(
            f"""
            SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS runs,
                   SUM(CASE WHEN feedback = 'up' THEN 1 ELSE 0 END) AS ups,
                   SUM(CASE WHEN feedback = 'down' THEN 1 ELSE 0 END) AS downs,
                   SUM(CASE WHEN outcome = 'nohit' THEN 1 ELSE 0 END) AS nohit,
                   SUM(prompt_tokens + completion_tokens) AS tokens,
                   AVG(CASE WHEN status = 'success' THEN duration_ms END) AS avg_ms
            FROM query_logs
            WHERE {BUSINESS} AND substr(created_at, 1, 19) >= ? AND substr(created_at, 1, 19) < ?{scope}
            GROUP BY day
            """,
            [start, end, *scope_args],
        ).fetchall()
        app_rows = connection.execute(
            f"""
            SELECT query_logs.app_id, apps.name AS app_name, COUNT(*) AS runs,
                   SUM(CASE WHEN feedback = 'up' THEN 1 ELSE 0 END) AS ups,
                   SUM(CASE WHEN feedback = 'down' THEN 1 ELSE 0 END) AS downs,
                   SUM(prompt_tokens + completion_tokens) AS tokens
            FROM query_logs LEFT JOIN apps ON apps.id = query_logs.app_id
            WHERE {BUSINESS_Q}
              AND substr(query_logs.created_at, 1, 19) >= ? AND substr(query_logs.created_at, 1, 19) < ?
              {scope_q}
            GROUP BY query_logs.app_id ORDER BY runs DESC, tokens DESC LIMIT 5
            """,
            [start, end, *scope_args],
        ).fetchall()
        question_rows = connection.execute(
            f"""
            SELECT question, query, app_id FROM query_logs
            WHERE {BUSINESS} AND substr(created_at, 1, 19) >= ? AND substr(created_at, 1, 19) < ?{scope}
            ORDER BY created_at DESC LIMIT 5000
            """,
            [start, end, *scope_args],
        ).fetchall()
    by_day = {row["day"]: row for row in daily_rows}
    first_day = datetime.fromisoformat(start)
    daily = []
    for offset in range(days):
        day = (first_day + timedelta(days=offset)).strftime("%Y-%m-%d")
        row = by_day.get(day)
        daily.append(
            {
                "date": day,
                "runs": row["runs"] if row else 0,
                "ups": (row["ups"] or 0) if row else 0,
                "downs": (row["downs"] or 0) if row else 0,
                "nohit": (row["nohit"] or 0) if row else 0,
                "tokens": (row["tokens"] or 0) if row else 0,
                "avgMs": round(row["avg_ms"] or 0) if row else 0,
            }
        )
    return {
        "range": range_key,
        "days": days,
        "metrics": {key: current[key] for key in current},
        "previous": {key: previous[key] for key in previous},
        "deltas": {key: _delta(current[key], previous[key], ratio=key in RATIO_KEYS) for key in DELTA_KEYS},
        "daily": daily,
        "topApps": [
            {
                "appId": row["app_id"],
                "name": row["app_name"] or "（已删除的应用）",
                "runs": row["runs"],
                "tokens": row["tokens"] or 0,
                "satisfaction": round(100 * (row["ups"] or 0) / ((row["ups"] or 0) + (row["downs"] or 0)))
                if (row["ups"] or 0) + (row["downs"] or 0) else None,
            }
            for row in app_rows
        ],
        "hotQuestions": _hot_questions(question_rows),
        "canOpenLogs": user.role in access.APP_EDIT_ROLES,
    }


# ---------- 问题归一化与聚合 ----------

_PUNCT = re.compile(r"[\s\u3000，。！？、；：,.!?;:\"'“”‘’（）()\[\]【】<>《》~…—\-]+")
_PREFIX = re.compile(r"^(请问一下|请问|请教一下|请教|麻烦问一下|麻烦|我想问一下|我想问|想问一下|想问|帮我查一下|帮我查|帮我|你好|您好|老师)+")
_SUFFIX = re.compile(r"(吗|呢|呀|啊|吧|嘛|么)+$")


def normalize_question(text: str) -> str:
    """把「请问年假有几天？」「年假有几天」「年假 有几天啊」这类问法归成同一个键。"""
    cleaned = _PUNCT.sub("", (text or "").lower())
    cleaned = _PREFIX.sub("", cleaned)
    cleaned = _SUFFIX.sub("", cleaned)
    return cleaned


def _question_of(row) -> str:
    return (row["question"] or row["query"] or "").strip()


def _hot_questions(rows, limit: int = 8) -> list[dict]:
    counter: Counter = Counter()
    sample: dict[str, str] = {}
    for row in rows:
        text = _question_of(row)
        key = normalize_question(text)
        if not key:
            continue
        counter[key] += 1
        sample.setdefault(key, text.splitlines()[0][:80])
    return [{"question": sample[key], "count": count} for key, count in counter.most_common(limit)]


def knowledge_gaps(user, range_key: str, limit: int = 20) -> dict:
    """知识缺口：没检索到资料（nohit）或被点踩的问题，按归一化后的问法聚合，被反复问的排前面。"""
    app_ids = scope_app_ids(user)
    _days, start, _previous, end = window(range_key)
    scope, scope_args = _scope_sql(app_ids)
    scope_q, _ = _scope_sql(app_ids, "query_logs.app_id")
    with transaction() as connection:
        rows = connection.execute(
            f"""
            SELECT query_logs.question, query_logs.query, query_logs.app_id, query_logs.outcome, query_logs.feedback,
                   query_logs.created_at, query_logs.knowledge_base_ids, apps.name AS app_name
            FROM query_logs LEFT JOIN apps ON apps.id = query_logs.app_id
            WHERE {BUSINESS_Q}
              AND (query_logs.outcome = 'nohit' OR query_logs.feedback = 'down')
              AND substr(query_logs.created_at, 1, 19) >= ? AND substr(query_logs.created_at, 1, 19) < ?
              {scope_q}
            ORDER BY query_logs.created_at DESC LIMIT 5000
            """,
            [start, end, *scope_args],
        ).fetchall()
        kb_names = {row["id"]: row["name"] for row in connection.execute("SELECT id, name FROM knowledge_bases")}
    groups: dict[str, dict] = {}
    for row in rows:
        text = _question_of(row)
        key = normalize_question(text)
        if not key:
            continue
        group = groups.setdefault(
            key,
            {"question": text.splitlines()[0][:100], "count": 0, "nohit": 0, "down": 0, "lastAt": row["created_at"],
             "apps": Counter(), "kbs": Counter()},
        )
        group["count"] += 1
        group["nohit"] += 1 if row["outcome"] == "nohit" else 0
        group["down"] += 1 if row["feedback"] == "down" else 0
        group["apps"][(row["app_id"], row["app_name"] or "（已删除的应用）")] += 1
        try:
            for kb_id in json.loads(row["knowledge_base_ids"] or "[]"):
                if kb_id in kb_names:
                    group["kbs"][kb_id] += 1
        except json.JSONDecodeError:
            pass
    ordered = sorted(groups.values(), key=lambda item: (item["count"], item["lastAt"]), reverse=True)
    items = []
    for group in ordered[:limit]:
        items.append(
            {
                "question": group["question"],
                "count": group["count"],
                "repeated": group["count"] >= 2,
                "nohit": group["nohit"],
                "down": group["down"],
                "lastAt": group["lastAt"],
                "apps": [{"appId": key[0], "name": key[1], "count": count} for key, count in group["apps"].most_common(3)],
                "suggestedKnowledgeBases": [
                    {"id": kb_id, "name": kb_names[kb_id], "count": count} for kb_id, count in group["kbs"].most_common(3)
                ],
            }
        )
    return {"range": range_key, "items": items, "totalGroups": len(groups)}


def recent_issues(user, range_key: str, limit: int = 10) -> dict:
    """最新差评与转人工。不显示提问人，只给问题、应用和时间；有编辑权限的人可以点进日志看过程。"""
    app_ids = scope_app_ids(user)
    _days, start, _previous, end = window(range_key)
    scope, scope_args = _scope_sql(app_ids)
    scope_q, _ = _scope_sql(app_ids, "query_logs.app_id")
    with transaction() as connection:
        rows = connection.execute(
            f"""
            SELECT query_logs.id, query_logs.question, query_logs.query, query_logs.app_id, query_logs.outcome,
                   query_logs.feedback, query_logs.created_at, apps.name AS app_name
            FROM query_logs LEFT JOIN apps ON apps.id = query_logs.app_id
            WHERE {BUSINESS_Q}
              AND (query_logs.feedback = 'down' OR query_logs.outcome = 'handoff')
              AND substr(query_logs.created_at, 1, 19) >= ? AND substr(query_logs.created_at, 1, 19) < ?
              {scope_q}
            ORDER BY query_logs.created_at DESC, query_logs.rowid DESC LIMIT ?
            """,
            [start, end, *scope_args, limit],
        ).fetchall()
    return {
        "range": range_key,
        "canOpenLogs": user.role in access.APP_EDIT_ROLES,
        "items": [
            {
                "logId": row["id"],
                "appId": row["app_id"],
                "appName": row["app_name"] or "（已删除的应用）",
                "question": _question_of(row).splitlines()[0][:100],
                "kind": "down" if row["feedback"] == "down" else "handoff",
                "createdAt": row["created_at"],
            }
            for row in rows
        ],
    }
