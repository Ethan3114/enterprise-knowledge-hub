"""评测的数据读写：用例、评测记录、逐题结果、发布拦截设置。只管数据，不判断权限（权限在 routes_eval.py）。"""

import json

from .db import transaction
from .errors import AppError
from .store import new_id, now

MAX_CASES_PER_APP = 200
MAX_ASSERTIONS = 10

# 断言类型 → 页面上的说法。has_citation / handoff / no_handoff 不需要填内容。
ASSERTION_TYPES = {
    "contains": "回答包含关键词",
    "not_contains": "回答不包含关键词",
    "has_citation": "回答带有知识库引用",
    "source_hit": "引用了期望的来源文档",
    "tool_called": "调用了某个工具",
    "handoff": "触发了转人工",
    "no_handoff": "没有转人工",
    "must_visit": "必须经过节点",
    "forbid_visit": "禁止经过节点",
    "visit_order": "节点执行顺序",
    "branch_taken": "分支命中出口",
}
NO_VALUE_TYPES = {"has_citation", "handoff", "no_handoff"}


def clean_assertions(raw: object) -> list[dict]:
    """把页面或 CSV 传来的断言整理成 [{type, value}]，不认识的类型直接报错。"""
    if raw in (None, ""):
        return []
    if not isinstance(raw, list):
        raise AppError("断言格式不对")
    if len(raw) > MAX_ASSERTIONS:
        raise AppError(f"一道题最多 {MAX_ASSERTIONS} 条断言")
    result = []
    for item in raw:
        if not isinstance(item, dict) or item.get("type") not in ASSERTION_TYPES:
            raise AppError("有不认识的断言类型")
        kind = item["type"]
        value = "" if kind in NO_VALUE_TYPES else str(item.get("value") or "").strip()
        if kind not in NO_VALUE_TYPES and not value:
            raise AppError(f"「{ASSERTION_TYPES[kind]}」需要填写内容")
        if len(value) > 200:
            raise AppError("断言内容不能超过 200 个字符")
        result.append({"type": kind, "value": value})
    return result


def clean_case(payload: dict) -> dict:
    """校验并整理一个用例的字段。"""
    question = str(payload.get("input") or "").strip()
    fields = payload.get("fields") or {}
    if not isinstance(fields, dict):
        raise AppError("表单内容格式不对")
    fields = {str(key): str(value) for key, value in fields.items()}
    if not question and not any(value.strip() for value in fields.values()):
        raise AppError("请填写要问的问题")
    if len(question) > 2000:
        raise AppError("问题不能超过 2000 个字符")
    expected = str(payload.get("expected") or "").strip()
    if len(expected) > 1000:
        raise AppError("期望要点不能超过 1000 个字符")
    name = str(payload.get("name") or "").strip() or (question or next(iter(fields.values()), ""))[:30]
    return {
        "name": name[:60],
        "input": question,
        "fields": fields,
        "expected": expected,
        "assertions": clean_assertions(payload.get("assertions")),
    }


def case_out(row) -> dict:
    return {
        "id": row["id"],
        "appId": row["app_id"],
        "name": row["name"],
        "input": row["input"],
        "fields": json.loads(row["fields"] or "{}"),
        "expected": row["expected"],
        "assertions": json.loads(row["assertions"] or "[]"),
        "source": row["source"],
        "sourceLogId": row["source_log_id"],
        "createdAt": row["created_at"],
    }


def list_cases(app_id: str) -> list[dict]:
    with transaction() as connection:
        rows = connection.execute(
            "SELECT * FROM eval_cases WHERE app_id = ? ORDER BY created_at, rowid", (app_id,)
        ).fetchall()
    return [case_out(row) for row in rows]


def get_case(app_id: str, case_id: str) -> dict | None:
    with transaction() as connection:
        row = connection.execute(
            "SELECT * FROM eval_cases WHERE app_id = ? AND id = ?", (app_id, case_id)
        ).fetchone()
    return case_out(row) if row else None


def count_cases(app_id: str) -> int:
    with transaction() as connection:
        return connection.execute("SELECT COUNT(*) AS n FROM eval_cases WHERE app_id = ?", (app_id,)).fetchone()["n"]


def insert_case(
    app_id: str, data: dict, *, source: str = "manual", source_log_id: str | None = None, user_id: str | None = None
) -> dict:
    """新增一个用例。data 要先经过 clean_case。"""
    with transaction() as connection:
        total = connection.execute("SELECT COUNT(*) AS n FROM eval_cases WHERE app_id = ?", (app_id,)).fetchone()["n"]
        if total >= MAX_CASES_PER_APP:
            raise AppError(f"一个应用最多 {MAX_CASES_PER_APP} 道评测题")
        case_id = new_id()
        timestamp = now()
        connection.execute(
            """
            INSERT INTO eval_cases(id, app_id, name, input, fields, expected, assertions, source, source_log_id,
                                   created_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                case_id, app_id, data["name"], data["input"], json.dumps(data["fields"], ensure_ascii=False),
                data["expected"], json.dumps(data["assertions"], ensure_ascii=False), source, source_log_id,
                user_id, timestamp, timestamp,
            ),
        )
        row = connection.execute("SELECT * FROM eval_cases WHERE id = ?", (case_id,)).fetchone()
    return case_out(row)


def update_case(app_id: str, case_id: str, data: dict) -> dict | None:
    with transaction() as connection:
        cursor = connection.execute(
            """
            UPDATE eval_cases SET name = ?, input = ?, fields = ?, expected = ?, assertions = ?, updated_at = ?
            WHERE id = ? AND app_id = ?
            """,
            (
                data["name"], data["input"], json.dumps(data["fields"], ensure_ascii=False), data["expected"],
                json.dumps(data["assertions"], ensure_ascii=False), now(), case_id, app_id,
            ),
        )
        if cursor.rowcount == 0:
            return None
        row = connection.execute("SELECT * FROM eval_cases WHERE id = ?", (case_id,)).fetchone()
    return case_out(row)


def delete_case(app_id: str, case_id: str) -> bool:
    with transaction() as connection:
        return connection.execute(
            "DELETE FROM eval_cases WHERE id = ? AND app_id = ?", (case_id, app_id)
        ).rowcount > 0


def find_case_by_input(app_id: str, question: str) -> dict | None:
    """同一个应用里问题完全一样的用例（从点踩日志加入时用来避免重复）。"""
    with transaction() as connection:
        row = connection.execute(
            "SELECT * FROM eval_cases WHERE app_id = ? AND input = ? LIMIT 1", (app_id, question)
        ).fetchone()
    return case_out(row) if row else None


# ---------- 评测记录 ----------


def create_run(app_id: str, version_no: int, config_hash: str, total: int, judge_mode: str, user) -> str:
    run_id = new_id()
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO eval_runs(id, app_id, version_no, config_hash, status, total, judge_mode, started_by,
                                  started_by_name, created_at)
            VALUES (?, ?, ?, ?, 'running', ?, ?, ?, ?, ?)
            """,
            (run_id, app_id, version_no, config_hash, total, judge_mode,
             user.id if user else None, user.name if user else "系统", now()),
        )
    return run_id


def save_result(run_id: str, position: int, result: dict) -> None:
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO eval_results(id, run_id, case_id, position, case_name, input, expected, passed, score, output,
                                     citations, tools, checks, judge, handoff, duration_ms, tokens, error)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                new_id(), run_id, result["caseId"], position, result["caseName"], result["input"], result["expected"],
                1 if result["passed"] else 0, result["score"], result["output"],
                json.dumps(result["citations"], ensure_ascii=False), json.dumps(result["tools"], ensure_ascii=False),
                json.dumps(result["checks"], ensure_ascii=False),
                json.dumps(result["judge"], ensure_ascii=False) if result["judge"] else "",
                1 if result["handoff"] else 0, result["durationMs"], result["tokens"], result["error"],
            ),
        )
        connection.execute("UPDATE eval_runs SET done = done + 1 WHERE id = ?", (run_id,))


def finish_run(run_id: str, *, status: str, summary: dict | None = None, error: str = "") -> None:
    summary = summary or {}
    with transaction() as connection:
        connection.execute(
            """
            UPDATE eval_runs SET status = ?, passed = ?, avg_ms = ?, score = ?, judged = ?, tokens = ?, error = ?,
                                 finished_at = ?
            WHERE id = ?
            """,
            (
                status, summary.get("passed", 0), summary.get("avgMs", 0), summary.get("score"),
                summary.get("judged", 0), summary.get("tokens", 0), error, now(), run_id,
            ),
        )


def run_out(row) -> dict:
    total = row["total"]
    return {
        "id": row["id"],
        "appId": row["app_id"],
        "versionNo": row["version_no"],
        "status": row["status"],
        "total": total,
        "done": row["done"],
        "passed": row["passed"],
        "passRate": round(100 * row["passed"] / total) if total and row["status"] == "done" else None,
        "avgMs": row["avg_ms"],
        "score": row["score"],
        "judged": row["judged"],
        "tokens": row["tokens"],
        "judgeMode": row["judge_mode"],
        "error": row["error"],
        "startedByName": row["started_by_name"],
        "createdAt": row["created_at"],
        "finishedAt": row["finished_at"],
        "configHash": row["config_hash"],
    }


def get_run_row(run_id: str):
    with transaction() as connection:
        return connection.execute("SELECT * FROM eval_runs WHERE id = ?", (run_id,)).fetchone()


def list_runs(app_id: str, limit: int = 30) -> list[dict]:
    with transaction() as connection:
        rows = connection.execute(
            "SELECT * FROM eval_runs WHERE app_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?", (app_id, limit)
        ).fetchall()
    return [run_out(row) for row in rows]


def result_out(row) -> dict:
    return {
        "caseId": row["case_id"],
        "caseName": row["case_name"],
        "input": row["input"],
        "expected": row["expected"],
        "passed": bool(row["passed"]),
        "score": row["score"],
        "output": row["output"],
        "citations": json.loads(row["citations"] or "[]"),
        "tools": json.loads(row["tools"] or "[]"),
        "checks": json.loads(row["checks"] or "[]"),
        "judge": json.loads(row["judge"]) if row["judge"] else None,
        "handoff": bool(row["handoff"]),
        "durationMs": row["duration_ms"],
        "tokens": row["tokens"],
        "error": row["error"],
    }


def run_results(run_id: str) -> list[dict]:
    with transaction() as connection:
        rows = connection.execute(
            "SELECT * FROM eval_results WHERE run_id = ? ORDER BY position", (run_id,)
        ).fetchall()
    return [result_out(row) for row in rows]


def running_run(app_id: str):
    """这个应用有没有正在跑的评测（一次只允许跑一个，免得把模型额度烧光）。"""
    with transaction() as connection:
        return connection.execute(
            "SELECT * FROM eval_runs WHERE app_id = ? AND status = 'running' LIMIT 1", (app_id,)
        ).fetchone()


def previous_run(app_id: str, run: dict) -> dict | None:
    """「上一版」：这次评的是 vN，就找比 N 小的版本里最近的一次；评的是草稿，就找线上版本（编号最大的已评版本）。
    都没有时退而求其次，和同一个版本更早的一次评测比。"""
    with transaction() as connection:
        base = (
            "SELECT * FROM eval_runs WHERE app_id = ? AND status = 'done' AND id != ? AND created_at <= ? "
        )
        args = [app_id, run["id"], run["createdAt"]]
        if run["versionNo"] > 0:
            row = connection.execute(
                base + "AND version_no > 0 AND version_no < ? ORDER BY version_no DESC, created_at DESC LIMIT 1",
                [*args, run["versionNo"]],
            ).fetchone()
        else:
            row = connection.execute(
                base + "AND version_no > 0 ORDER BY version_no DESC, created_at DESC LIMIT 1", args
            ).fetchone()
        if row is None:
            row = connection.execute(
                base + "AND version_no = ? ORDER BY created_at DESC LIMIT 1", [*args, run["versionNo"]]
            ).fetchone()
    return run_out(row) if row else None


def latest_run_for_hash(app_id: str, config_hash: str) -> dict | None:
    """最近一次评的正是这份配置、并且已经跑完的评测（发布拦截用）。"""
    with transaction() as connection:
        row = connection.execute(
            """
            SELECT * FROM eval_runs WHERE app_id = ? AND config_hash = ? AND status = 'done'
            ORDER BY created_at DESC, rowid DESC LIMIT 1
            """,
            (app_id, config_hash),
        ).fetchone()
    return run_out(row) if row else None


def attach_run_to_version(run_id: str, version_no: int) -> None:
    """发布后，把评的是「草稿」的那次评测归到新版本名下。"""
    with transaction() as connection:
        connection.execute("UPDATE eval_runs SET version_no = ? WHERE id = ?", (version_no, run_id))


def fail_stale_runs() -> None:
    """服务重启时，把停在「运行中」的评测标成失败（线程已经没了）。"""
    with transaction() as connection:
        connection.execute(
            "UPDATE eval_runs SET status = 'failed', error = '服务重启了，请重新运行评测', finished_at = ? "
            "WHERE status = 'running'",
            (now(),),
        )


# ---------- 发布拦截设置 ----------


def get_gate(app_id: str) -> dict:
    with transaction() as connection:
        row = connection.execute("SELECT * FROM eval_settings WHERE app_id = ?", (app_id,)).fetchone()
    if row is None:
        return {"enabled": False, "minPassRate": 80}
    return {"enabled": bool(row["gate_enabled"]), "minPassRate": row["min_pass_rate"]}


def set_gate(app_id: str, enabled: bool, min_pass_rate: int, user_id: str | None) -> dict:
    if not 1 <= min_pass_rate <= 100:
        raise AppError("达标线需要在 1 到 100 之间")
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO eval_settings(app_id, gate_enabled, min_pass_rate, updated_by, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(app_id) DO UPDATE SET gate_enabled = excluded.gate_enabled,
              min_pass_rate = excluded.min_pass_rate, updated_by = excluded.updated_by, updated_at = excluded.updated_at
            """,
            (app_id, 1 if enabled else 0, min_pass_rate, user_id, now()),
        )
    return get_gate(app_id)
