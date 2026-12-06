"""应用表的读写：新建、查询、改名、删除、草稿保存，以及内置应用的种子数据。

应用的配置（草稿）整份存成 JSON，格式见 app_schema.py。
这个文件只管数据库，不做权限判断，权限在 routes_apps.py 里。
"""

import json

from .app_schema import SCENES, default_draft, validate_draft
from .app_templates import BUILTIN_KEYS, get_template, template_draft
from .db import transaction
from .errors import AppError
from .store import new_id, now

APP_TYPES = {"simple", "chatflow", "agent"}
APP_STATUSES = {"draft", "published"}


def app_out(row, *, with_draft: bool = False) -> dict:
    """数据库一行 → 页面用的字典。列表页不带完整配置，详情和编排页才带。"""
    draft = json.loads(row["draft_config"])
    payload = {
        "id": row["id"],
        "name": row["name"],
        "description": row["description"],
        "type": row["type"],
        "scene": row["scene"],
        "sceneLabel": SCENES.get(row["scene"], "未分类"),
        "icon": row["icon"],
        "color": row["color"],
        "status": row["status"],
        "builtin": bool(row["builtin"]),
        "templateKey": row["template_key"],
        "knowledgeBaseCount": len(draft.get("knowledgeBaseIds", [])),
        "hasForm": bool(draft.get("fields")),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
        "draftSavedAt": row["draft_saved_at"],
    }
    if with_draft:
        payload["draft"] = draft
    return payload


def seed_builtin_apps() -> None:
    """保证内置应用（写文章、写周报）存在。已经存在就不动，用户改过的内容不会被覆盖。"""
    with transaction() as connection:
        for key in BUILTIN_KEYS:
            if connection.execute("SELECT 1 FROM apps WHERE id = ?", (key,)).fetchone():
                continue
            template = get_template(key)
            assert template is not None
            _insert(
                connection,
                app_id=key,
                name=template["name"],
                description=template["description"],
                app_type="simple",
                scene=template["scene"],
                icon=template["icon"],
                color=template["color"],
                status="published",
                draft=template_draft(template),
                builtin=True,
                template_key=key,
            )


def reset_apps() -> None:
    """清空所有应用（含对话），再把内置应用恢复成初始状态。给「清除原型数据」使用。"""
    with transaction() as connection:
        connection.execute("DELETE FROM apps")
    seed_builtin_apps()


def list_apps(*, app_type: str | None = None, scene: str | None = None, q: str | None = None,
              status: str | None = None) -> list[dict]:
    clauses: list[str] = []
    params: list = []
    if app_type:
        clauses.append("type = ?")
        params.append(app_type)
    if scene:
        clauses.append("scene = ?")
        params.append(scene)
    if status:
        clauses.append("status = ?")
        params.append(status)
    if q and q.strip():
        clauses.append("(name LIKE ? OR description LIKE ?)")
        keyword = f"%{q.strip()}%"
        params.extend([keyword, keyword])
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    # 内置应用排在前面并保持固定顺序；自己建的应用新的在前。
    order = "ORDER BY builtin DESC, CASE WHEN builtin = 1 THEN rowid ELSE -rowid END"
    with transaction() as connection:
        rows = connection.execute(f"SELECT * FROM apps {where} {order}", params).fetchall()
    return [app_out(row) for row in rows]


def get_app_row(app_id: str):
    with transaction() as connection:
        return connection.execute("SELECT * FROM apps WHERE id = ?", (app_id,)).fetchone()


def get_app(app_id: str) -> dict | None:
    row = get_app_row(app_id)
    return None if row is None else app_out(row, with_draft=True)


def create_app(*, name: str, description: str, scene: str, app_type: str = "simple",
               icon: str = "robot", color: str = "#6757e8", draft: dict | None = None,
               template_key: str | None = None) -> dict:
    """新建一个应用，默认是草稿状态。"""
    with transaction() as connection:
        app_id = new_id()
        _insert(
            connection,
            app_id=app_id,
            name=name,
            description=description,
            app_type=app_type,
            scene=scene,
            icon=icon,
            color=color,
            status="draft",
            draft=draft if draft is not None else default_draft(),
            builtin=False,
            template_key=template_key,
        )
    created = get_app(app_id)
    assert created is not None
    return created


def update_app(app_id: str, changes: dict) -> dict:
    """只更新传进来的基本信息字段（名称、简介、场景、图标颜色、状态）。"""
    columns = {"name": "name", "description": "description", "scene": "scene", "icon": "icon",
               "color": "color", "status": "status"}
    sets = [f"{columns[key]} = ?" for key in changes if key in columns]
    values = [changes[key] for key in changes if key in columns]
    if sets:
        with transaction() as connection:
            connection.execute(
                f"UPDATE apps SET {', '.join(sets)}, updated_at = ? WHERE id = ?",
                [*values, now(), app_id],
            )
    updated = get_app(app_id)
    assert updated is not None
    return updated


def delete_app(app_id: str) -> None:
    with transaction() as connection:
        # 应用的对话一起删掉（消息会跟着级联删除）。
        connection.execute("DELETE FROM conversations WHERE app_id = ?", (app_id,))
        connection.execute("DELETE FROM apps WHERE id = ?", (app_id,))


def duplicate_app(app_id: str) -> dict:
    source = get_app(app_id)
    if source is None:
        raise AppError("应用不存在", 404)
    return create_app(
        name=f"{source['name']} 副本"[:40],
        description=source["description"],
        scene=source["scene"],
        app_type=source["type"],
        icon=source["icon"],
        color=source["color"],
        draft=source["draft"],
        template_key=source["templateKey"],
    )


def get_draft(app_id: str) -> dict | None:
    row = get_app_row(app_id)
    if row is None:
        return None
    return {"draft": json.loads(row["draft_config"]), "savedAt": row["draft_saved_at"]}


def save_draft(app_id: str, draft: dict) -> dict:
    """保存草稿（调用方已经用 validate_draft 校验过）。"""
    timestamp = now()
    with transaction() as connection:
        connection.execute(
            "UPDATE apps SET draft_config = ?, draft_saved_at = ?, updated_at = ? WHERE id = ?",
            (json.dumps(draft, ensure_ascii=False), timestamp, timestamp, app_id),
        )
    return {"draft": draft, "savedAt": timestamp}


def strip_knowledge_base(knowledge_base_id: str) -> None:
    """知识库被删除后，把它从所有应用的配置里去掉，避免应用指向一个不存在的库。"""
    with transaction() as connection:
        for row in connection.execute("SELECT id, draft_config FROM apps").fetchall():
            draft = json.loads(row["draft_config"])
            ids = draft.get("knowledgeBaseIds", [])
            if knowledge_base_id in ids:
                draft["knowledgeBaseIds"] = [item for item in ids if item != knowledge_base_id]
                connection.execute(
                    "UPDATE apps SET draft_config = ? WHERE id = ?",
                    (json.dumps(draft, ensure_ascii=False), row["id"]),
                )


def _insert(connection, *, app_id: str, name: str, description: str, app_type: str, scene: str,
            icon: str, color: str, status: str, draft: dict, builtin: bool,
            template_key: str | None) -> None:
    timestamp = now()
    connection.execute(
        """
        INSERT INTO apps(
          id, name, description, type, scene, icon, color, status, builtin, template_key,
          draft_config, draft_saved_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            app_id, name, description, app_type, scene, icon, color, status, int(builtin),
            template_key, json.dumps(validate_draft(draft), ensure_ascii=False), timestamp,
            timestamp, timestamp,
        ),
    )


def apps_using_knowledge_bases() -> dict[str, list[dict]]:
    """每个知识库被哪些应用绑定着：{知识库编号: [{id, name}]}，知识库列表和删除前的提醒会用到。"""
    usage: dict[str, list[dict]] = {}
    with transaction() as connection:
        rows = connection.execute("SELECT id, name, draft_config FROM apps ORDER BY created_at").fetchall()
    for row in rows:
        for knowledge_base_id in json.loads(row["draft_config"]).get("knowledgeBaseIds", []):
            usage.setdefault(knowledge_base_id, []).append({"id": row["id"], "name": row["name"]})
    return usage
