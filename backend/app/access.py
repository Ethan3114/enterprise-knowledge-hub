"""资源级权限：应用的可见范围、知识库的协作者、文档的可见范围。

角色回答「这类人能做哪类事」，这里回答「这个人能不能碰这一个具体的东西」：

应用（apps）
  - 编辑：平台管理员；应用开发者且是它的负责人，或和它属于同一个部门。
  - 使用：已发布且在可见范围里（全员 / 指定部门 / 指定个人）；编辑者随时能用（含草稿）。

知识库（knowledge_bases）
  - 三档：edit 可编辑 / read 只读（能看文件、做检索测试、在线对话）/ app 仅通过应用使用。
  - 管理员全部可编辑；创建者是负责人，可编辑；其他人按协作者名单（个人、部门或全员）取最高一档。
  - 只有「平台管理员」和「知识库管理员」两种角色真正能改知识库，其他角色最高只有只读。

文档（检索时）
  - 文档元数据里的 visibility 如果点名了某些部门，只有这些部门（含下级部门）的人能检索到它；
    没有点名任何已知部门（例如「全员」「内部」），所有人都能检索到。
"""

import json
from dataclasses import dataclass

from .auth import User
from .db import transaction
from .errors import AppError
from .store_users import department_scope

SUBJECT_TYPES = {"all", "dept", "user"}
KB_PERMS = {"edit": 3, "read": 2, "app": 1}
KB_PERM_LABELS = {"edit": "可编辑", "read": "只读", "app": "仅通过应用使用"}
KB_EDIT_ROLES = ("admin", "manager")
APP_EDIT_ROLES = ("admin", "developer")


def _matches(subject_type: str, subject_id: str, user: User, scope: set[str]) -> bool:
    if subject_type == "all":
        return True
    if subject_type == "dept":
        return subject_id in scope
    return subject_type == "user" and subject_id == user.id


# ---------- 应用 ----------


def can_edit_app(user: User, app_row) -> bool:
    if user.is_admin:
        return True
    if user.role != "developer":
        return False
    return app_row["owner_id"] == user.id or bool(app_row["dept_id"] and app_row["dept_id"] == user.dept_id)


def app_subjects(app_id: str) -> list[dict]:
    with transaction() as connection:
        rows = connection.execute(
            "SELECT subject_type, subject_id FROM app_visibility WHERE app_id = ? ORDER BY rowid", (app_id,)
        ).fetchall()
    return [{"subjectType": row["subject_type"], "subjectId": row["subject_id"]} for row in rows]


def is_visible(user: User, app_row) -> bool:
    """应用对这个用户是否「在可见范围里」（不看是否发布）。"""
    scope = department_scope(user.dept_id)
    return any(_matches(item["subjectType"], item["subjectId"], user, scope) for item in app_subjects(app_row["id"]))


def can_use_app(user: User, app_row) -> bool:
    if can_edit_app(user, app_row):
        return True
    return app_row["status"] == "published" and is_visible(user, app_row)


def ensure_can_use(user: User, app_row) -> None:
    if app_row["status"] != "published" and not can_edit_app(user, app_row):
        raise AppError("这个应用还没有上线", 403)
    if not can_use_app(user, app_row):
        raise AppError("你不在这个应用的可见范围内", 403)


def ensure_can_edit_app(user: User, app_row) -> None:
    if user.role not in APP_EDIT_ROLES:
        raise AppError("当前账号没有权限执行此操作", 403)
    if not can_edit_app(user, app_row):
        raise AppError("只有应用的负责人、同部门的应用开发者或管理员可以修改这个应用", 403)


def visible_app_ids(user: User, rows: list) -> set[str]:
    """批量判断：这批应用里哪些我能看到（编辑者的草稿 + 可见范围内已发布的）。"""
    if user.is_admin:
        return {row["id"] for row in rows}
    scope = department_scope(user.dept_id)
    with transaction() as connection:
        subjects = connection.execute("SELECT app_id, subject_type, subject_id FROM app_visibility").fetchall()
    allowed_apps = {
        item["app_id"] for item in subjects if _matches(item["subject_type"], item["subject_id"], user, scope)
    }
    result = set()
    for row in rows:
        if can_edit_app(user, row) or (row["status"] == "published" and row["id"] in allowed_apps):
            result.add(row["id"])
    return result


def clean_subjects(raw: list[dict]) -> list[tuple[str, str]]:
    """校验页面传来的名单：类型合法、部门和用户真实存在、去重。"""
    result: list[tuple[str, str]] = []
    with transaction() as connection:
        for item in raw:
            subject_type = str(item.get("subjectType", ""))
            subject_id = str(item.get("subjectId", "") or "")
            if subject_type not in SUBJECT_TYPES:
                raise AppError("授权对象类型不对")
            if subject_type == "all":
                subject_id = ""
            else:
                table = "departments" if subject_type == "dept" else "users"
                if not connection.execute(f"SELECT 1 FROM {table} WHERE id = ?", (subject_id,)).fetchone():
                    raise AppError("授权的部门或用户不存在")
            if (subject_type, subject_id) not in result:
                result.append((subject_type, subject_id))
    return result


def set_app_subjects(app_id: str, subjects: list[tuple[str, str]]) -> None:
    with transaction() as connection:
        connection.execute("DELETE FROM app_visibility WHERE app_id = ?", (app_id,))
        for subject_type, subject_id in subjects:
            connection.execute(
                "INSERT INTO app_visibility(app_id, subject_type, subject_id) VALUES (?, ?, ?)",
                (app_id, subject_type, subject_id),
            )


def subject_names() -> dict[str, dict[str, str]]:
    """部门编号、用户编号 → 显示名称，给授权名单补上名字。"""
    with transaction() as connection:
        departments = {row["id"]: row["name"] for row in connection.execute("SELECT id, name FROM departments")}
        users = {row["id"]: row["name"] for row in connection.execute("SELECT id, name FROM users")}
    return {"dept": departments, "user": users}


def with_names(subjects: list[dict]) -> list[dict]:
    names = subject_names()
    result = []
    for item in subjects:
        if item["subjectType"] == "all":
            label = "全员"
        else:
            label = names[item["subjectType"]].get(item["subjectId"], "（已删除）")
        result.append({**item, "label": label})
    return result


# ---------- 知识库 ----------


def kb_members(kb_id: str) -> list[dict]:
    with transaction() as connection:
        rows = connection.execute(
            "SELECT subject_type, subject_id, perm FROM kb_members WHERE kb_id = ? ORDER BY rowid", (kb_id,)
        ).fetchall()
    return [{"subjectType": r["subject_type"], "subjectId": r["subject_id"], "perm": r["perm"]} for r in rows]


def set_kb_members(kb_id: str, members: list[tuple[str, str, str]]) -> None:
    with transaction() as connection:
        connection.execute("DELETE FROM kb_members WHERE kb_id = ?", (kb_id,))
        for subject_type, subject_id, perm in members:
            connection.execute(
                "INSERT INTO kb_members(kb_id, subject_type, subject_id, perm) VALUES (?, ?, ?, ?)",
                (kb_id, subject_type, subject_id, perm),
            )


def clean_members(raw: list[dict]) -> list[tuple[str, str, str]]:
    subjects = clean_subjects(raw)
    perms: dict[tuple[str, str], str] = {}
    for item, key in zip(raw, [(str(i.get("subjectType", "")), str(i.get("subjectId", "") or "")) for i in raw]):
        perm = str(item.get("perm", ""))
        if perm not in KB_PERMS:
            raise AppError("权限档位只能是 可编辑 / 只读 / 仅通过应用使用")
        key = ("all", "") if key[0] == "all" else key
        # 同一个对象写了多次，保留最高的一档。
        if key not in perms or KB_PERMS[perm] > KB_PERMS[perms[key]]:
            perms[key] = perm
    return [(subject_type, subject_id, perms[(subject_type, subject_id)]) for subject_type, subject_id in subjects]


def claim_new_knowledge_base(kb_id: str, user: User) -> None:
    """新建知识库：创建者是负责人；默认全员「仅通过应用使用」，想开放更多再去设置里加协作者。"""
    with transaction() as connection:
        connection.execute(
            "UPDATE knowledge_bases SET owner_id = ?, dept_id = ? WHERE id = ?", (user.id, user.dept_id, kb_id)
        )
        connection.execute(
            "INSERT OR IGNORE INTO kb_members(kb_id, subject_type, subject_id, perm) VALUES (?, 'all', '', 'app')",
            (kb_id,),
        )


def kb_perm_map(user: User) -> dict[str, str]:
    """{知识库编号: 我的权限档位}，没有任何权限的库不在里面。"""
    with transaction() as connection:
        bases = connection.execute("SELECT id, owner_id FROM knowledge_bases").fetchall()
        members = connection.execute("SELECT kb_id, subject_type, subject_id, perm FROM kb_members").fetchall()
    scope = department_scope(user.dept_id)
    perms: dict[str, str] = {}
    for base in bases:
        if user.is_admin or base["owner_id"] == user.id:
            perms[base["id"]] = "edit"
    for member in members:
        if user.is_admin or not _matches(member["subject_type"], member["subject_id"], user, scope):
            continue
        current = perms.get(member["kb_id"])
        if current is None or KB_PERMS[member["perm"]] > KB_PERMS[current]:
            perms[member["kb_id"]] = member["perm"]
    # 只有管理员和知识库管理员能真正编辑，其他角色的「可编辑」降为只读。
    if user.role not in KB_EDIT_ROLES:
        perms = {key: ("read" if value == "edit" else value) for key, value in perms.items()}
    return perms


def kb_perm(user: User, kb_id: str) -> str | None:
    return kb_perm_map(user).get(kb_id)


def ensure_kb(user: User, kb_id: str, need: str) -> str:
    """要求至少有 need 这一档（edit/read/app）。知识库不存在 404；没权限 403。"""
    with transaction() as connection:
        exists = connection.execute("SELECT 1 FROM knowledge_bases WHERE id = ?", (kb_id,)).fetchone()
    if exists is None:
        raise AppError("知识库不存在", 404)
    perm = kb_perm(user, kb_id)
    if perm is None or KB_PERMS[perm] < KB_PERMS[need]:
        if need == "edit" and perm is not None:
            raise AppError("你对这个知识库只有查看权限，不能修改", 403)
        raise AppError("你没有这个知识库的访问权限", 403)
    return perm


def decorate_knowledge_bases(items: list[dict], user: User) -> list[dict]:
    """知识库列表按我的权限过滤，补上 myPerm / 负责人 / 部门；「仅通过应用使用」的看不到文件明细。"""
    perms = kb_perm_map(user)
    with transaction() as connection:
        owners = {
            row["id"]: row
            for row in connection.execute(
                """
                SELECT knowledge_bases.id, users.name AS owner_name, departments.name AS dept_name
                FROM knowledge_bases
                LEFT JOIN users ON users.id = knowledge_bases.owner_id
                LEFT JOIN departments ON departments.id = knowledge_bases.dept_id
                """
            )
        }
    result = []
    for item in items:
        perm = perms.get(item["id"])
        if perm is None:
            continue
        info = owners.get(item["id"])
        decorated = {
            **item,
            "myPerm": perm,
            "myPermLabel": KB_PERM_LABELS[perm],
            "ownerName": info["owner_name"] or "" if info else "",
            "deptName": info["dept_name"] or "" if info else "",
        }
        if perm == "app":
            decorated["documents"] = []
        result.append(decorated)
    return result


# ---------- 文档可见范围（检索时用） ----------


@dataclass(frozen=True)
class Viewer:
    """检索时的提问人。None 表示不过滤（例如知识库编辑者自己做检索测试）。"""

    user_id: str
    is_admin: bool
    dept_names: frozenset[str]


def viewer_of(user: User) -> Viewer:
    scope = department_scope(user.dept_id)
    names = subject_names()["dept"]
    return Viewer(user.id, user.is_admin, frozenset(names[item] for item in scope if item in names))


def _known_department_names() -> list[str]:
    with transaction() as connection:
        return [row["name"] for row in connection.execute("SELECT name FROM departments")]


def visibility_allows(visibility: str, viewer: Viewer | None, known_departments: list[str]) -> bool:
    """文档的可见范围文字 + 提问人 → 能不能检索到。只有点名了已知部门才限制，其余一律放行。"""
    if viewer is None or viewer.is_admin:
        return True
    named = [name for name in known_departments if name and name in visibility]
    if not named:
        return True
    return any(name in viewer.dept_names for name in named)


def filter_rows_for_viewer(rows: list[dict], viewer: Viewer | None) -> list[dict]:
    """从候选片段里去掉这个人看不到的文档的片段。"""
    if viewer is None or viewer.is_admin or not rows:
        return rows
    known = _known_department_names()
    if not known:
        return rows
    kept = []
    for row in rows:
        visibility = _row_visibility(row)
        if visibility_allows(visibility, viewer, known):
            kept.append(row)
    return kept


def _row_visibility(row: dict) -> str:
    for key in ("chunk_tags", "document_metadata"):
        raw = row.get(key)
        if isinstance(raw, str) and raw.strip():
            try:
                payload = json.loads(raw)
            except json.JSONDecodeError:
                continue
            if isinstance(payload, dict) and payload.get("visibility"):
                return str(payload["visibility"])
    return ""
