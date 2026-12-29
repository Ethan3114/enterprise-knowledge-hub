"""应用表的读写：新建、查询、改名、删除、草稿保存，以及内置应用的种子数据。
版本在 app_versions.py，可见范围和权限在 access.py。

应用的配置（草稿）整份存成 JSON，格式见 app_schema.py。
这个文件只管数据库，不做权限判断，权限在 routes_apps.py 里。
"""

import json

from .app_logs import app_stats
from .app_schema import SCENES, default_agent_draft, default_draft, validate_draft
from .app_templates import BUILTIN_KEYS, get_template, template_draft
from .auth import User
from .db import transaction
from .access import can_edit_app, can_use_app, visible_app_ids
from .errors import AppError
from .store import new_id, now

APP_TYPES = {"simple", "chatflow", "agent", "workflow", "custom"}
# 这两种应用才有流程图。对话只走 Chat Flow；Workflow 从定时、Webhook 或编排页调试开始。
CANVAS_TYPES = {"chatflow", "workflow"}
APP_STATUSES = {"draft", "published"}


def _context(connection) -> dict:
    """列表和详情都要用的「查表」资料，一次查好：负责人/部门名字、版本号、近 7 天统计。"""
    versions = {
        row["id"]: row
        for row in connection.execute(
            """
            SELECT apps.id, live.version_no AS live_no, live.config AS live_config,
                   (SELECT MAX(version_no) FROM app_versions WHERE app_id = apps.id) AS latest_no
            FROM apps LEFT JOIN app_versions live ON live.id = apps.live_version_id
            """
        )
    }
    return {
        "users": {row["id"]: row["name"] for row in connection.execute("SELECT id, name FROM users")},
        "depts": {row["id"]: row["name"] for row in connection.execute("SELECT id, name FROM departments")},
        "versions": versions,
        "stats": app_stats(),
    }


def app_out(row, *, with_draft: bool = False, ctx: dict) -> dict:
    """数据库一行 → 页面用的字典。列表页不带完整配置，详情和编排页才带。"""
    draft = json.loads(row["draft_config"])
    version = ctx["versions"].get(row["id"])
    live_no = version["live_no"] if version and row["status"] == "published" else None
    # 比较前都补齐默认值，老版本缺少后加的配置项不算「有未发布的改动」。
    changed = bool(live_no and version["live_config"]
                   and validate_draft(json.loads(version["live_config"])) != validate_draft(draft))
    live_cfg_raw = version["live_config"] if version and row["status"] == "published" else None
    has_manual_start = True
    if row["type"] == "workflow":
        has_manual_start = False
        if live_cfg_raw:
            try:
                live_nodes = ((json.loads(live_cfg_raw).get("flow") or {}).get("nodes")) or []
                has_manual_start = any(n.get("type") == "start" for n in live_nodes)
            except Exception:
                has_manual_start = False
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
        "ownerId": row["owner_id"],
        "ownerName": ctx["users"].get(row["owner_id"] or "", ""),
        "deptId": row["dept_id"],
        "deptName": ctx["depts"].get(row["dept_id"] or "", ""),
        "liveVersion": live_no,
        "latestVersion": version["latest_no"] if version else None,
        "hasUnpublishedChanges": changed,
        "hasManualStart": has_manual_start,
        "stats": ctx["stats"].get(row["id"], {"runs7d": 0, "users7d": 0, "satisfaction": None}),
    }
    if with_draft:
        payload["draft"] = validate_draft(draft)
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
                owner=None,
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
    # 清空之后把工地三个窗口、资料柜和资料清洗放回去。已经存在的不会被覆盖。
    from .site_seed import seed_site_bundle
    from .clean_seed import seed_clean_app
    seed_site_bundle()
    seed_clean_app()


def list_apps(*, app_type: str | None = None, scene: str | None = None, q: str | None = None,
              status: str | None = None, viewer: User | None = None) -> list[dict]:
    """应用列表。传了 viewer 就只返回这个人看得到的应用（管理员全部，其他人按可见范围）。"""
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
        ctx = _context(connection)
    if viewer is not None:
        allowed = visible_app_ids(viewer, rows)
        rows = [row for row in rows if row["id"] in allowed]
        return [{**app_out(row, ctx=ctx), "canEdit": can_edit_app(viewer, row), "canUse": can_use_app(viewer, row)} for row in rows]
    return [app_out(row, ctx=ctx) for row in rows]


def get_app_row(app_id: str):
    with transaction() as connection:
        return connection.execute("SELECT * FROM apps WHERE id = ?", (app_id,)).fetchone()


def get_app(app_id: str) -> dict | None:
    with transaction() as connection:
        row = connection.execute("SELECT * FROM apps WHERE id = ?", (app_id,)).fetchone()
        ctx = _context(connection) if row else {}
    return None if row is None else app_out(row, with_draft=True, ctx=ctx)


def create_app(*, name: str, description: str, scene: str, app_type: str = "simple",
               icon: str = "robot", color: str = "#6757e8", draft: dict | None = None,
               template_key: str | None = None, owner: User | None = None) -> dict:
    """新建一个应用，默认是草稿状态。owner 是创建人，成为负责人，应用归属他所在的部门。"""
    with transaction() as connection:
        app_id = new_id()
        _insert(
            connection,
            owner=owner,
            app_id=app_id,
            name=name,
            description=description,
            app_type=app_type,
            scene=scene,
            icon=icon,
            color=color,
            status="draft",
            draft=draft if draft is not None else (default_agent_draft() if app_type == "agent" else default_draft()),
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
        connection.execute("DELETE FROM flow_runs WHERE app_id = ?", (app_id,))
        connection.execute("DELETE FROM guest_runs WHERE app_id = ?", (app_id,))
        connection.execute("DELETE FROM apps WHERE id = ?", (app_id,))


def duplicate_app(app_id: str, owner: User | None = None) -> dict:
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
        owner=owner,
    )


def get_draft(app_id: str) -> dict | None:
    row = get_app_row(app_id)
    if row is None:
        return None
    return {"draft": validate_draft(json.loads(row["draft_config"])), "savedAt": row["draft_saved_at"]}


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


def _insert(connection, *, owner: User | None, app_id: str, name: str, description: str, app_type: str,
            scene: str, icon: str, color: str, status: str, draft: dict, builtin: bool,
            template_key: str | None) -> None:
    timestamp = now()
    config = json.dumps(validate_draft(draft), ensure_ascii=False)
    connection.execute(
        """
        INSERT INTO apps(
          id, name, description, type, scene, icon, color, status, builtin, template_key,
          draft_config, draft_saved_at, created_at, updated_at, owner_id, dept_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            app_id, name, description, app_type, scene, icon, color, status, int(builtin),
            template_key, config, timestamp, timestamp, timestamp,
            owner.id if owner else None, owner.dept_id if owner else None,
        ),
    )
    # 新应用默认对全员可见（草稿状态本来就只有编辑者看得到，发布后全员可用，想收紧再去设置）。
    connection.execute(
        "INSERT INTO app_visibility(app_id, subject_type, subject_id) VALUES (?, 'all', '')", (app_id,)
    )
    if status == "published":
        version_id = new_id()
        connection.execute(
            """
            INSERT INTO app_versions(id, app_id, version_no, note, config, published_by_name, created_at)
            VALUES (?, ?, 1, '初始版本', ?, '系统', ?)
            """,
            (version_id, app_id, config, timestamp),
        )
        connection.execute("UPDATE apps SET live_version_id = ? WHERE id = ?", (version_id, app_id))


def apps_using_knowledge_bases() -> dict[str, list[dict]]:
    """每个知识库被哪些应用绑定着：{知识库编号: [{id, name}]}，知识库列表和删除前的提醒会用到。"""
    usage: dict[str, list[dict]] = {}
    with transaction() as connection:
        rows = connection.execute("SELECT id, name, draft_config FROM apps ORDER BY created_at").fetchall()
    for row in rows:
        for knowledge_base_id in json.loads(row["draft_config"]).get("knowledgeBaseIds", []):
            usage.setdefault(knowledge_base_id, []).append({"id": row["id"], "name": row["name"]})
    return usage
