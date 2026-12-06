"""审计日志：记录谁在什么时候对什么对象做了什么。只增不改，管理员在「设置 → 审计日志」里查看。

只记「重要动作」（发布、回滚、删除、改权限、用户管理等），不记普通的查看和对话。
"""

from .auth import User
from .db import transaction
from .store import new_id, now


def record(
    user: User | None,
    action: str,
    target_type: str = "",
    target_id: str = "",
    target_name: str = "",
    detail: str = "",
) -> None:
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO audit_logs(id, user_id, user_name, action, target_type, target_id, target_name, detail, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                new_id(),
                user.id if user else None,
                user.name if user else "系统",
                action,
                target_type,
                target_id,
                target_name,
                detail[:500],
                now(),
            ),
        )


def list_audit(*, q: str | None = None, action: str | None = None, limit: int = 200) -> list[dict]:
    clauses: list[str] = []
    params: list = []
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
            [*params, max(1, min(limit, 500))],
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
