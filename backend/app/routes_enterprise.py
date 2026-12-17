"""企业化（M3）的应用相关接口：发布与回滚、可见范围、知识库协作者、工作台、应用日志。

  应用版本   POST /apps/{id}/publish、POST /apps/{id}/unpublish、GET /apps/{id}/versions、
             GET /apps/{id}/versions/{n}/diff、POST /apps/{id}/versions/{n}/rollback
  可见范围   GET/PUT /apps/{id}/visibility
  协作者     GET/PUT /knowledge-bases/{id}/members
  工作台     GET /workbench、POST/DELETE /apps/{id}/favorite、GET /me/recent
  应用日志   GET /apps/{id}/logs、GET /logs/{log_id}
"""

import json

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel

from . import access, audit
from .app_logs import CHANNELS, OUTCOMES, RANGES, get_log, list_app_logs, month_summary
from .app_schema import SCENES, validate_draft
from .app_store import CANVAS_TYPES, get_app, get_app_row, list_apps
from .app_versions import diff_configs, get_version, list_versions, publish, rollback, set_eval_summary, unpublish
from .eval_gate import publish_check
from .flow_service import ensure_publishable
from .eval_runner import summary_for_version
from .eval_store import attach_run_to_version
from .store_tools import list_tools
from .auth import User, current_user, require_role
from .db import transaction
from .errors import AppError
from .routes_apps import _check_draft_references, _editable_row
from .store import list_knowledge_bases, list_models, now

router = APIRouter(prefix="/api")


class PublishIn(BaseModel):
    note: str
    # 评测没达标时，只有平台管理员可以用 force 强行发布（会记审计日志）。
    force: bool = False


class SubjectsIn(BaseModel):
    subjects: list[dict]


class MembersIn(BaseModel):
    members: list[dict]


def _usable_row(app_id: str, user: User):
    row = get_app_row(app_id)
    if row is None:
        raise AppError("应用不存在", 404)
    access.ensure_can_use(user, row)
    return row


# ---------- 发布与版本 ----------


@router.post("/apps/{app_id}/publish")
def publish_app(app_id: str, payload: PublishIn, user: User = Depends(require_role(*access.APP_EDIT_ROLES))) -> dict:
    """发布：把当前草稿复制成一个不可变版本，并设为线上版本。必须写版本说明。"""
    row = _editable_row(app_id, user)
    note = payload.note.strip()
    if not note or len(note) > 200:
        raise AppError("请写一句版本说明（200 字以内）")
    app = get_app(app_id)
    assert app is not None
    _check_draft_references(app["draft"])
    if row["type"] in CANVAS_TYPES:
        ensure_publishable(app["draft"], app_id=app_id)
    # M5：开了「评测不达标则拦截」就先看评测结果。
    check = publish_check(app_id, app["draft"])
    forced = False
    if not check["ok"]:
        if not (payload.force and user.is_admin):
            raise AppError(check["reason"], 409)
        forced = True
    version = publish(app_id, note, user)
    # 评的正是这份草稿的评测，记到新版本名下（版本列表和发布弹窗显示它）。
    run = check["run"]
    if run is not None:
        if run["versionNo"] == 0:
            attach_run_to_version(run["id"], version["versionNo"])
            run = {**run, "versionNo": version["versionNo"]}
        set_eval_summary(app_id, version["versionNo"], summary_for_version(run))
        version = next(item for item in list_versions(app_id) if item["versionNo"] == version["versionNo"])
    detail = f"v{version['versionNo']}：{note}"
    if forced:
        detail += f"（评测未达标，管理员强制发布：{check['reason']}）"
    audit.record(user, "发布应用", "app", app_id, row["name"], detail)
    return {"version": version, "app": get_app(app_id)}


@router.post("/apps/{app_id}/unpublish")
def unpublish_app(app_id: str, user: User = Depends(require_role(*access.APP_EDIT_ROLES))) -> dict:
    row = _editable_row(app_id, user)
    unpublish(app_id)
    audit.record(user, "下线应用", "app", app_id, row["name"])
    return get_app(app_id) or {}


@router.get("/apps/{app_id}/versions")
def read_versions(app_id: str, user: User = Depends(require_role(*access.APP_EDIT_ROLES))) -> list[dict]:
    _editable_row(app_id, user)
    return list_versions(app_id)


@router.get("/apps/{app_id}/versions/{version_no}/diff")
def read_version_diff(
    app_id: str,
    version_no: int,
    against: str = Query(default="previous"),
    user: User = Depends(require_role(*access.APP_EDIT_ROLES)),
) -> dict:
    """对比：against 可以是 previous（上一个版本，默认）、live（线上版本）、draft（当前草稿）或某个版本号。"""
    row = _editable_row(app_id, user)
    version = get_version(app_id, version_no)
    if version is None:
        raise AppError("版本不存在", 404)
    after = json.loads(version["config"])
    if against == "draft":
        before, label = json.loads(row["draft_config"]), "当前草稿"
    elif against == "live":
        live = next((item for item in list_versions(app_id) if item["isLive"]), None)
        if live is None:
            raise AppError("应用当前没有线上版本", 404)
        base = get_version(app_id, live["versionNo"])
        before, label = json.loads(base["config"]), f"线上版本 v{live['versionNo']}"
    else:
        target = version_no - 1 if against == "previous" else _parse_version(against)
        base = get_version(app_id, target) if target >= 1 else None
        if base is None:
            return {"versionNo": version_no, "against": "（没有可对比的版本）", "changes": []}
        before, label = json.loads(base["config"]), f"v{target}"
    names = {
        "kb": {item["id"]: item["name"] for item in list_knowledge_bases()},
        "tool": {item["id"]: item["name"] for item in list_tools()},
        "model": {item["id"]: item["displayName"] for item in list_models()},
    }
    # 老版本没有后加的配置项：先都补成默认值再对比，免得出现「（空）→ 默认值」的假变化。
    before, after = validate_draft(before), validate_draft(after)
    # 「从 before 变成 after」：对比的是 v{n} 相对 against 改了什么。
    return {"versionNo": version_no, "against": label, "changes": diff_configs(before, after, names)}


def _parse_version(value: str) -> int:
    try:
        return int(value)
    except ValueError as error:
        raise AppError("against 参数不对") from error


@router.post("/apps/{app_id}/versions/{version_no}/rollback")
def rollback_app(
    app_id: str, version_no: int, user: User = Depends(require_role(*access.APP_EDIT_ROLES))
) -> dict:
    row = _editable_row(app_id, user)
    version = rollback(app_id, version_no)
    audit.record(user, "回滚应用", "app", app_id, row["name"], f"线上版本切回 v{version_no}")
    return {"version": version, "app": get_app(app_id)}


# ---------- 可见范围与协作者 ----------


@router.get("/apps/{app_id}/visibility")
def read_visibility(app_id: str, user: User = Depends(require_role(*access.APP_EDIT_ROLES))) -> dict:
    _editable_row(app_id, user)
    return {"subjects": access.with_names(access.app_subjects(app_id))}


@router.put("/apps/{app_id}/visibility")
def write_visibility(
    app_id: str, payload: SubjectsIn, user: User = Depends(require_role(*access.APP_EDIT_ROLES))
) -> dict:
    row = _editable_row(app_id, user)
    subjects = access.clean_subjects(payload.subjects)
    access.set_app_subjects(app_id, subjects)
    shown = access.with_names([{"subjectType": a, "subjectId": b} for a, b in subjects])
    audit.record(
        user, "修改应用可见范围", "app", app_id, row["name"], "、".join(item["label"] for item in shown) or "仅管理员和负责人"
    )
    return {"subjects": shown}


@router.get("/knowledge-bases/{knowledge_base_id}/members")
def read_members(knowledge_base_id: str, user: User = Depends(require_role(*access.KB_EDIT_ROLES))) -> dict:
    access.ensure_kb(user, knowledge_base_id, "read")
    members = access.kb_members(knowledge_base_id)
    shown = access.with_names([{"subjectType": m["subjectType"], "subjectId": m["subjectId"]} for m in members])
    return {
        "members": [{**m, "label": s["label"], "permLabel": access.KB_PERM_LABELS[m["perm"]]} for m, s in zip(members, shown)],
        "canEdit": access.kb_perm(user, knowledge_base_id) == "edit",
    }


@router.put("/knowledge-bases/{knowledge_base_id}/members")
def write_members(
    knowledge_base_id: str, payload: MembersIn, user: User = Depends(require_role(*access.KB_EDIT_ROLES))
) -> dict:
    access.ensure_kb(user, knowledge_base_id, "edit")
    members = access.clean_members(payload.members)
    access.set_kb_members(knowledge_base_id, members)
    with transaction() as connection:
        row = connection.execute("SELECT name FROM knowledge_bases WHERE id = ?", (knowledge_base_id,)).fetchone()
    shown = access.with_names([{"subjectType": a, "subjectId": b} for a, b, _ in members])
    audit.record(
        user,
        "修改知识库协作者",
        "knowledge_base",
        knowledge_base_id,
        row["name"] if row else "",
        "；".join(f"{s['label']}：{access.KB_PERM_LABELS[m[2]]}" for s, m in zip(shown, members)) or "清空了协作者",
    )
    return read_members(knowledge_base_id, user)


# ---------- 工作台 ----------


@router.post("/apps/{app_id}/favorite")
def add_favorite(app_id: str, user: User = Depends(current_user)) -> dict:
    _usable_row(app_id, user)
    with transaction() as connection:
        connection.execute(
            "INSERT OR IGNORE INTO app_favorites(user_id, app_id, created_at) VALUES (?, ?, ?)",
            (user.id, app_id, now()),
        )
    return {"favorite": True}


@router.delete("/apps/{app_id}/favorite")
def remove_favorite(app_id: str, user: User = Depends(current_user)) -> dict:
    with transaction() as connection:
        connection.execute("DELETE FROM app_favorites WHERE user_id = ? AND app_id = ?", (user.id, app_id))
    return {"favorite": False}


def _recent(user: User, limit: int = 8) -> list[dict]:
    """最近使用：我在各个应用里最近聊过的对话（每个应用只取最近一次）。"""
    with transaction() as connection:
        rows = connection.execute(
            """
            SELECT conversations.id, conversations.title, conversations.updated_at,
                   apps.id AS app_id, apps.name AS app_name, apps.icon AS app_icon, apps.color AS app_color
            FROM conversations JOIN apps ON apps.id = conversations.app_id
            WHERE conversations.user_id = ?
              AND EXISTS (SELECT 1 FROM messages WHERE messages.conversation_id = conversations.id)
            ORDER BY conversations.updated_at DESC
            """,
            (user.id,),
        ).fetchall()
    seen: set[str] = set()
    result = []
    for row in rows:
        if row["app_id"] in seen:
            continue
        seen.add(row["app_id"])
        result.append(
            {
                "conversationId": row["id"],
                "title": row["title"],
                "appId": row["app_id"],
                "appName": row["app_name"],
                "appIcon": row["app_icon"],
                "appColor": row["app_color"],
                "updatedAt": row["updated_at"],
            }
        )
    return result[:limit]


@router.get("/me/recent")
def read_recent(user: User = Depends(current_user)) -> list[dict]:
    return _recent(user)


@router.get("/workbench")
def read_workbench(user: User = Depends(current_user)) -> dict:
    """工作台一次返回：我能用的已发布应用、场景计数、我的收藏、最近使用、本月沉淀。"""
    apps = list_apps(status="published", viewer=user)
    with transaction() as connection:
        favorite_ids = {
            row["app_id"] for row in connection.execute("SELECT app_id FROM app_favorites WHERE user_id = ?", (user.id,))
        }
    apps = [{**item, "favorite": item["id"] in favorite_ids} for item in apps]
    scenes = [
        {"key": key, "label": label, "count": sum(1 for item in apps if item["scene"] == key)}
        for key, label in SCENES.items()
    ]
    visible_ids = {item["id"] for item in apps}
    recent = [item for item in _recent(user, 20) if item["appId"] in visible_ids][:6]
    return {
        "user": {"id": user.id, "name": user.name, "deptName": user.dept_name},
        "scenes": scenes,
        "apps": apps,
        "favorites": [item for item in apps if item["favorite"]],
        "recent": recent,
        "month": month_summary(),
    }


# ---------- 应用级日志 ----------


@router.get("/apps/{app_id}/logs")
def read_app_logs(
    app_id: str,
    filter: str = "",
    channel: str = "",
    range: str = "30d",
    q: str = "",
    user: User = Depends(require_role(*access.APP_EDIT_ROLES)),
) -> dict:
    """应用对话日志。filter：bad（点踩）/ nohit / handoff / failed；channel：workbench / debug；range：today / 7d / 30d / 90d / all。"""
    _editable_row(app_id, user)
    if filter and filter not in {"bad", *OUTCOMES}:
        raise AppError("筛选条件不对")
    if channel and channel not in CHANNELS:
        raise AppError("渠道不对")
    if range != "all" and range not in RANGES:
        raise AppError("时间范围不对")
    return {"items": list_app_logs(app_id, filter_key=filter, channel=channel, range_key=range, q=q)}


@router.get("/logs/{log_id}")
def read_log(log_id: str, user: User = Depends(require_role(*access.APP_EDIT_ROLES))) -> dict:
    """一条日志的执行明细（Trace）。应用日志要有该应用的编辑权限；不属于应用的日志只有管理员能看。"""
    log = get_log(log_id)
    if log is None:
        raise AppError("日志不存在", 404)
    if log["appId"]:
        _editable_row(log["appId"], user)
    elif not user.is_admin:
        raise AppError("当前账号没有权限查看这条日志", 403)
    return log
