"""部门和用户的数据读写，以及第一次启动时的默认管理员。

这个文件只管数据库，不判断「谁能做」，权限判断在路由里。
"""

import os
import sqlite3

from .auth import ROLES, check_password_rule, hash_password, verify_password
from .db import transaction
from .errors import AppError
from .store import new_id, now

DEFAULT_ADMIN_ACCOUNT = "admin"
# 演示用默认密码。正式使用请登录后改掉，或第一次启动前设置环境变量 HUB_ADMIN_PASSWORD。
DEFAULT_ADMIN_PASSWORD = "admin123"


def force_change_enabled() -> bool:
    """默认开启「首次用初始密码登录后必须改密码」。只有自动化测试会把环境变量设成 0 来关掉它。"""
    return os.environ.get("HUB_FORCE_PASSWORD_CHANGE", "1").strip() != "0"


def department_out(row, member_count: int = 0) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "parentId": row["parent_id"],
        "memberCount": member_count,
    }


def user_out(row) -> dict:
    return {
        "id": row["id"],
        "account": row["account"],
        "name": row["name"],
        "role": row["role"],
        "deptId": row["dept_id"],
        "deptName": row["dept_name"] if "dept_name" in row.keys() and row["dept_name"] else "",
        "status": row["status"],
        "mustChangePassword": bool(row["must_change_password"]),
        "handoffStaff": bool(row["handoff_staff"]),
        "lastActiveAt": row["last_active_at"],
        "createdAt": row["created_at"],
    }


def ensure_default_admin() -> None:
    """一个用户都没有时，建一个默认管理员，保证第一次启动就能登录。"""
    with transaction() as connection:
        if connection.execute("SELECT 1 FROM users LIMIT 1").fetchone():
            return
        password = os.environ.get("HUB_ADMIN_PASSWORD", "").strip() or DEFAULT_ADMIN_PASSWORD
        connection.execute(
            """
            INSERT INTO users(id, account, name, password_hash, dept_id, role, status, created_at, must_change_password)
            VALUES (?, ?, '管理员', ?, NULL, 'admin', 'active', ?, ?)
            """,
            (
                new_id(), DEFAULT_ADMIN_ACCOUNT, hash_password(password), now(),
                1 if password == DEFAULT_ADMIN_PASSWORD and force_change_enabled() else 0,
            ),
        )


def flag_default_password_admin() -> None:
    """升级前建的默认管理员如果还在用 admin123，也要求改密码（只查 admin 这一个账号，开销很小）。"""
    if not force_change_enabled():
        return
    with transaction() as connection:
        row = connection.execute(
            "SELECT id, password_hash, must_change_password FROM users WHERE account = ?",
            (DEFAULT_ADMIN_ACCOUNT,),
        ).fetchone()
        if row and not row["must_change_password"] and verify_password(DEFAULT_ADMIN_PASSWORD, row["password_hash"]):
            connection.execute("UPDATE users SET must_change_password = 1 WHERE id = ?", (row["id"],))


# ---------- 部门 ----------


def list_departments() -> list[dict]:
    with transaction() as connection:
        rows = connection.execute("SELECT * FROM departments ORDER BY created_at, rowid").fetchall()
        counts = {
            row["dept_id"]: row["total"]
            for row in connection.execute(
                "SELECT dept_id, COUNT(*) AS total FROM users WHERE dept_id IS NOT NULL GROUP BY dept_id"
            )
        }
    return [department_out(row, counts.get(row["id"], 0)) for row in rows]


def get_department(dept_id: str):
    with transaction() as connection:
        return connection.execute("SELECT * FROM departments WHERE id = ?", (dept_id,)).fetchone()


def _check_parent(connection, dept_id: str | None, parent_id: str | None) -> None:
    """上级部门要存在，而且不能把部门挂到自己或自己的下级底下（会形成环）。"""
    if not parent_id:
        return
    if connection.execute("SELECT 1 FROM departments WHERE id = ?", (parent_id,)).fetchone() is None:
        raise AppError("上级部门不存在")
    cursor = parent_id
    seen = set()
    while cursor and cursor not in seen:
        if cursor == dept_id:
            raise AppError("不能把部门放到它自己的下级里")
        seen.add(cursor)
        row = connection.execute("SELECT parent_id FROM departments WHERE id = ?", (cursor,)).fetchone()
        cursor = row["parent_id"] if row else None


def create_department(name: str, parent_id: str | None) -> dict:
    dept_id = new_id()
    try:
        with transaction() as connection:
            _check_parent(connection, None, parent_id)
            connection.execute(
                "INSERT INTO departments(id, name, parent_id, created_at) VALUES (?, ?, ?, ?)",
                (dept_id, name, parent_id or None, now()),
            )
    except sqlite3.IntegrityError as error:
        raise AppError("已经有同名部门了", 409) from error
    return next(item for item in list_departments() if item["id"] == dept_id)


def update_department(dept_id: str, name: str | None, parent_id: str | None, *, set_parent: bool) -> dict:
    try:
        with transaction() as connection:
            row = connection.execute("SELECT * FROM departments WHERE id = ?", (dept_id,)).fetchone()
            if row is None:
                raise AppError("部门不存在", 404)
            if set_parent:
                _check_parent(connection, dept_id, parent_id)
            connection.execute(
                "UPDATE departments SET name = ?, parent_id = ? WHERE id = ?",
                (name if name is not None else row["name"], parent_id if set_parent else row["parent_id"], dept_id),
            )
    except sqlite3.IntegrityError as error:
        raise AppError("已经有同名部门了", 409) from error
    return next(item for item in list_departments() if item["id"] == dept_id)


def delete_department(dept_id: str) -> None:
    with transaction() as connection:
        if connection.execute("SELECT 1 FROM departments WHERE id = ?", (dept_id,)).fetchone() is None:
            raise AppError("部门不存在", 404)
        if connection.execute("SELECT 1 FROM users WHERE dept_id = ? LIMIT 1", (dept_id,)).fetchone():
            raise AppError("这个部门下还有成员，请先把成员调到别的部门", 409)
        if connection.execute("SELECT 1 FROM departments WHERE parent_id = ? LIMIT 1", (dept_id,)).fetchone():
            raise AppError("这个部门下还有子部门，请先处理子部门", 409)
        # 部门被删后，引用它的授权记录一并清掉，避免留下指向不存在部门的权限。
        connection.execute("DELETE FROM app_visibility WHERE subject_type = 'dept' AND subject_id = ?", (dept_id,))
        connection.execute("DELETE FROM kb_members WHERE subject_type = 'dept' AND subject_id = ?", (dept_id,))
        connection.execute("UPDATE apps SET dept_id = NULL WHERE dept_id = ?", (dept_id,))
        connection.execute("UPDATE knowledge_bases SET dept_id = NULL WHERE dept_id = ?", (dept_id,))
        connection.execute("DELETE FROM departments WHERE id = ?", (dept_id,))


def department_scope(dept_id: str | None) -> set[str]:
    """某个部门自己加上它所有的上级部门。授权给上级部门，下级部门的人同样生效。"""
    scope: set[str] = set()
    with transaction() as connection:
        cursor = dept_id
        while cursor and cursor not in scope:
            scope.add(cursor)
            row = connection.execute("SELECT parent_id FROM departments WHERE id = ?", (cursor,)).fetchone()
            cursor = row["parent_id"] if row else None
    return scope


# ---------- 用户 ----------


def _user_rows(connection, where: str = "", params: tuple = ()):
    return connection.execute(
        f"""
        SELECT users.*, departments.name AS dept_name
        FROM users LEFT JOIN departments ON departments.id = users.dept_id
        {where}
        ORDER BY users.created_at, users.rowid
        """,
        params,
    ).fetchall()


def list_users() -> list[dict]:
    with transaction() as connection:
        return [user_out(row) for row in _user_rows(connection)]


def get_user(user_id: str) -> dict | None:
    with transaction() as connection:
        rows = _user_rows(connection, "WHERE users.id = ?", (user_id,))
    return user_out(rows[0]) if rows else None


def _check_user_fields(connection, role: str | None, dept_id: str | None) -> None:
    if role is not None and role not in ROLES:
        raise AppError("请选择角色")
    if dept_id and connection.execute("SELECT 1 FROM departments WHERE id = ?", (dept_id,)).fetchone() is None:
        raise AppError("部门不存在")


def create_user(
    account: str, name: str, password: str, role: str, dept_id: str | None, must_change: bool = False,
    handoff_staff: bool = False,
) -> dict:
    check_password_rule(password)
    user_id = new_id()
    try:
        with transaction() as connection:
            _check_user_fields(connection, role, dept_id)
            connection.execute(
                """
                INSERT INTO users(id, account, name, password_hash, dept_id, role, status, created_at, must_change_password, handoff_staff)
                VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)
                """,
                (user_id, account, name, hash_password(password), dept_id or None, role, now(), 1 if must_change else 0,
                 1 if handoff_staff else 0),
            )
    except sqlite3.IntegrityError as error:
        raise AppError("这个账号已经存在", 409) from error
    created = get_user(user_id)
    assert created is not None
    return created


def update_user(user_id: str, changes: dict) -> dict:
    """changes 里可以有 name / role / deptId / status / password（只更新出现的字段）。"""
    with transaction() as connection:
        row = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if row is None:
            raise AppError("用户不存在", 404)
        _check_user_fields(connection, changes.get("role"), changes.get("deptId"))
        values = {
            "name": changes.get("name", row["name"]),
            "role": changes.get("role", row["role"]),
            "dept_id": (changes.get("deptId") or None) if "deptId" in changes else row["dept_id"],
            "status": changes.get("status", row["status"]),
            "password_hash": row["password_hash"],
            "must_change": row["must_change_password"],
            "handoff_staff": (1 if changes["handoffStaff"] else 0) if "handoffStaff" in changes else row["handoff_staff"],
        }
        if "password" in changes:
            check_password_rule(changes["password"])
            values["password_hash"] = hash_password(changes["password"])
            # 换了密码就不用再强制改；除非管理员这次明确要求（下面的 mustChangePassword）。
            values["must_change"] = 0
        if "mustChangePassword" in changes:
            values["must_change"] = 1 if changes["mustChangePassword"] else 0
        # 系统里至少要留一个启用中的管理员，否则没人能管理了。
        if row["role"] == "admin" and row["status"] == "active" and (
            values["role"] != "admin" or values["status"] != "active"
        ):
            others = connection.execute(
                "SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND status = 'active' AND id != ?",
                (user_id,),
            ).fetchone()["total"]
            if others == 0:
                raise AppError("至少要保留一个启用中的平台管理员", 409)
        connection.execute(
            """
            UPDATE users SET name = ?, role = ?, dept_id = ?, status = ?, password_hash = ?,
                             must_change_password = ?, handoff_staff = ?, failed_attempts = 0, locked_until = NULL
            WHERE id = ?
            """,
            (
                values["name"], values["role"], values["dept_id"], values["status"], values["password_hash"],
                values["must_change"], values["handoff_staff"], user_id,
            ),
        )
    updated = get_user(user_id)
    assert updated is not None
    return updated


def get_password_hash(user_id: str) -> str | None:
    with transaction() as connection:
        row = connection.execute("SELECT password_hash FROM users WHERE id = ?", (user_id,)).fetchone()
    return None if row is None else row["password_hash"]
