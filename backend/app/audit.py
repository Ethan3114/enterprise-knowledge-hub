"""审计日志：记录谁在什么时候对什么对象做了什么。只增不改，管理员在「设置 → 审计日志」里查看。

只记「重要动作」（发布、回滚、删除、改权限、用户管理等），不记普通的查看和对话。
"""

import csv
import io
import re

from .auth import User
from .db import transaction
from .errors import AppError
from .store import new_id, now


def record(
    user: User | None,
    action: str,
    target_type: str = "",
    target_id: str = "",
    target_name: str = "",
    detail: str = "",
    *,
    actor_name: str | None = None,
) -> None:
    """记一条。没有登录用户（比如登录失败）时，actor_name 写操作者填的账号，否则记成「系统」。"""
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO audit_logs(id, user_id, user_name, action, target_type, target_id, target_name, detail, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                new_id(),
                user.id if user else None,
                user.name if user else (actor_name or "系统")[:60],
                action,
                target_type,
                target_id,
                target_name,
                detail[:500],
                now(),
            ),
        )


DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")
EXPORT_LIMIT = 50000
CSV_HEADER = ["时间", "操作人", "动作", "对象类型", "对象", "详情"]


def list_audit(
    *,
    q: str | None = None,
    action: str | None = None,
    limit: int = 200,
    since: str | None = None,
    until: str | None = None,
) -> list[dict]:
    """查审计日志。since / until 是 YYYY-MM-DD（含当天），按记录时间的日期筛。"""
    clauses: list[str] = []
    params: list = []
    for value, operator, label in ((since, ">=", "开始日期"), (until, "<=", "结束日期")):
        if value:
            if not DATE_PATTERN.match(value):
                raise AppError(f"{label}格式要写成 2026-12-31")
            clauses.append(f"substr(created_at, 1, 10) {operator} ?")
            params.append(value)
    if action:
        clauses.append("action = ?")
        params.append(action)
    if q and q.strip():
        clauses.append("(user_name LIKE ? OR target_name LIKE ? OR detail LIKE ? OR action LIKE ?)")
        keyword = f"%{q.strip()}%"
        params.extend([keyword] * 4)
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with transaction() as connection:
        rows = connection.execute(
            f"SELECT * FROM audit_logs {where} ORDER BY created_at DESC, rowid DESC LIMIT ?",
            [*params, max(1, min(limit, EXPORT_LIMIT))],
        ).fetchall()
    return [
        {
            "id": row["id"],
            "userId": row["user_id"],
            "userName": row["user_name"],
            "action": row["action"],
            "targetType": row["target_type"],
            "targetId": row["target_id"],
            "targetName": row["target_name"],
            "detail": row["detail"],
            "createdAt": row["created_at"],
        }
        for row in rows
    ]


def _safe_cell(value: object) -> str:
    """防「CSV 注入」：以 = + - @ 开头的单元格，Excel 会当公式执行，所以前面补一个单引号。"""
    text = str(value if value is not None else "")
    if text and text[0] in "=+-@\t\r":
        return "'" + text
    return text


def export_csv(*, q: str | None = None, action: str | None = None, since: str | None = None, until: str | None = None) -> tuple[str, int]:
    """按筛选条件导出 CSV 文本（最多 50000 行，新的在前）。开头带 BOM，Excel 打开中文不会乱码。返回 (文本, 行数)。"""
    rows = list_audit(q=q, action=action, limit=EXPORT_LIMIT, since=since, until=until)
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(CSV_HEADER)
    for row in rows:
        writer.writerow(
            [_safe_cell(row[key]) for key in ("createdAt", "userName", "action", "targetType", "targetName", "detail")]
        )
    return "\ufeff" + buffer.getvalue(), len(rows)
