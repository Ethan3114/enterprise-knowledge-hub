"""应用相关的 HTTP 接口：应用列表和增删改、模板、草稿读写、调试、运行、应用对话。

权限（角色 + 资源级，详见 access.py）：
  - 所有登录用户可以使用「已发布且在可见范围内」的应用、给回答点赞点踩；
  - 平台管理员和应用开发者可以新建应用；改、删、调试、发布只限应用的负责人、同部门的开发者和管理员。
发布、版本、可见范围、日志、工作台在 routes_enterprise.py。
"""

import json
import re
from collections.abc import Iterator

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from . import access, audit
from .app_engine import iter_app_debug, iter_app_run
from .app_schema import ICONS, SCENES, validate_draft
from .app_store import (
    APP_STATUSES,
    APP_TYPES,
    CANVAS_TYPES,
    create_app,
    delete_app,
    duplicate_app,
    get_app,
    get_app_row,
    get_draft,
    list_apps,
    save_draft,
    update_app,
)
from .flow_schema import sync_start_fields
from .app_templates import TEMPLATES, get_template, template_draft, template_summary
from .app_versions import publish, unpublish
from .flow_templates import default_flow_draft, default_workflow_draft
from .auth import User, current_user, require_role
from .errors import AppError
from .store_tools import get_tool_by_key, get_tool_row
from .store import get_knowledge_base_row, get_model_bundle, insert_conversation, list_conversations

router = APIRouter(prefix="/api")

EDITORS = access.APP_EDIT_ROLES
COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")


class AppCreateIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    name: str
    description: str = ""
    scene: str = "office"
    type: str = "simple"
    template_key: str | None = Field(default=None, alias="templateKey")
    icon: str | None = None
    color: str | None = None


class FromTemplateIn(BaseModel):
    name: str | None = None


class AppPatchIn(BaseModel):
    name: str | None = None
    description: str | None = None
    scene: str | None = None
    icon: str | None = None
    color: str | None = None
    status: str | None = None


class HistoryItem(BaseModel):
    role: str
    content: str


class DebugIn(BaseModel):
    """调试请求：draft 是页面里还没保存的配置；不带就用已保存的草稿。"""

    model_config = ConfigDict(populate_by_name=True)
    draft: dict | None = None
    question: str = ""
    fields: dict[str, str] = Field(default_factory=dict)
    history: list[HistoryItem] = Field(default_factory=list, max_length=40)
    knowledge_base_ids: list[str] | None = Field(default=None, alias="knowledgeBaseIds")
    model_config_id: str | None = Field(default=None, alias="modelConfigId")


class AppRunIn(BaseModel):
    """无状态运行（兼容旧版请求格式）：知识库和模型可以不填，用应用配置里的。"""

    model_config = ConfigDict(populate_by_name=True)
    knowledge_base_ids: list[str] | None = Field(default=None, alias="knowledgeBaseIds")
    model_config_id: str | None = Field(default=None, alias="modelConfigId")
    fields: dict[str, str] = Field(default_factory=dict)
    question: str = ""


def _sse(events: Iterator[dict]) -> StreamingResponse:
    """把事件流包成 SSE 响应。校验类错误也变成一个 error 事件发给页面。"""

    def generate():
        try:
            for event in events:
                yield f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
        except AppError as error:
            yield f"data: {json.dumps({'type': 'error', 'message': error.message}, ensure_ascii=False)}\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})


def _clean_name(value: str) -> str:
    name = value.strip()
    if not name or len(name) > 40:
        raise AppError("应用名称需要在 1 到 40 个字符之间")
    return name


def _clean_description(value: str) -> str:
    description = value.strip()
    if len(description) > 200:
        raise AppError("简介不能超过 200 个字符")
    return description


def _check_scene(value: str) -> str:
    if value not in SCENES:
        raise AppError("请选择业务场景")
    return value


def _existing_app(app_id: str) -> dict:
    app = get_app(app_id)
    if app is None:
        raise AppError("应用不存在", 404)
    return app


def _editable_row(app_id: str, user: User):
    """取应用的数据库行，并确认这个人能改它。应用不存在 404，没权限 403。"""
    row = get_app_row(app_id)
    if row is None:
        raise AppError("应用不存在", 404)
    access.ensure_can_edit_app(user, row)
    return row


def _public_config(app: dict) -> dict:
    """给使用者的配置：只保留表单、开场白、推荐问题和输出格式，提示词、模型、知识库等都不给。"""
    from .app_versions import live_config

    config = live_config(app["id"]) or app["draft"]
    return {
        "fields": config["fields"],
        "experience": config["experience"],
        "knowledgeBaseIds": [],
        "prompt": "",
        "model": {},
        "retrieval": {},
        "security": {},
        "agent": {},
    }


def _check_draft_references(draft: dict) -> None:
    """保存草稿时确认引用的知识库和模型真的存在，免得运行时才报错。"""
    for knowledge_base_id in draft["knowledgeBaseIds"]:
        if get_knowledge_base_row(knowledge_base_id) is None:
            raise AppError("选择的知识库不存在，请重新选择")
    for item in draft["agent"]["tools"]:
        if get_tool_row(item["toolId"]) is None:
            raise AppError("选择的工具已不存在，请重新添加")
    model_id = draft["model"]["modelConfigId"]
    if model_id:
        bundle = get_model_bundle(model_id)
        if bundle is None or bundle[1]["capability"] != "llm":
            raise AppError("选择的对话模型不存在，请重新选择")


@router.get("/app-templates")
def read_templates(_role: str = Depends(require_role(*EDITORS))) -> list[dict]:
    return [template_summary(item) for item in TEMPLATES]


@router.get("/apps")
def read_apps(
    type: str | None = None,
    scene: str | None = None,
    q: str | None = None,
    status: str | None = None,
    user: User = Depends(current_user),
) -> list[dict]:
    # 只返回我看得到的：编辑者能看到自己负责的草稿，其他人只有可见范围内已发布的应用。
    return list_apps(app_type=type, scene=scene, q=q, status=status, viewer=user)


@router.post("/apps")
def create_blank_app(payload: AppCreateIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    if payload.type not in APP_TYPES:
        raise AppError("请选择应用类型")
    tpl_key = (payload.template_key or "").strip() or ("civil_plan" if payload.type == "custom" else None)
    icon = payload.icon or ("report" if payload.type == "custom" else "robot")
    color = payload.color or ("#0e9384" if payload.type == "custom" else "#6757e8")
    created = create_app(
        name=_clean_name(payload.name),
        description=_clean_description(payload.description),
        scene=_check_scene(payload.scene),
        app_type=payload.type,
        icon=icon,
        color=color,
        template_key=tpl_key,
        draft=(
            default_flow_draft() if payload.type == "chatflow"
            else default_workflow_draft() if payload.type == "workflow"
            else None
        ),
        owner=user,
    )
    audit.record(user, "创建应用", "app", created["id"], created["name"])
    return created


@router.post("/apps/from-template/{template_key}")
def create_from_template(
    template_key: str,
    payload: FromTemplateIn,
    user: User = Depends(require_role(*EDITORS)),
) -> dict:
    template = get_template(template_key)
    if template is None:
        raise AppError("模板不存在", 404)
    draft = template_draft(template)
    # 模板里的工具按调用名写，这里换成工具库里的真实编号；库里没有（被删了）的就跳过。
    draft["agent"]["tools"] = [
        {"toolId": tool["id"], "confirm": item["confirm"]}
        for item in template.get("agentTools", [])
        if (tool := get_tool_by_key(item["key"])) is not None
    ]
    created = create_app(
        name=_clean_name(payload.name or template["name"]),
        description=template["description"],
        scene=template["scene"],
        icon=template["icon"],
        color=template["color"],
        draft=draft,
        app_type=template.get("type", "simple"),
        template_key=template["key"],
        owner=user,
    )
    audit.record(user, "从模板创建应用", "app", created["id"], created["name"])
    return created


@router.get("/apps/{app_id}")
def read_app(app_id: str, user: User = Depends(current_user)) -> dict:
    from .app_versions import live_config

    app = _existing_app(app_id)
    row = get_app_row(app_id)
    access.ensure_can_use(user, row)
    can_edit = access.can_edit_app(user, row)
    extra: dict = {"canEdit": can_edit, "canUse": True}
    if app["status"] == "published":
        live = live_config(app_id)
        if live:
            extra["liveFields"] = live.get("fields") or []
            extra["liveAllowUpload"] = bool((live.get("experience") or {}).get("allowUpload"))
            if app["type"] == "workflow":
                nodes = (live.get("flow") or {}).get("nodes") or []
                start = next((n for n in nodes if n.get("type") == "start"), None)
                if start:
                    extra["liveFields"] = (start.get("config") or {}).get("fields") or extra["liveFields"]
                    extra["liveAllowUpload"] = bool((start.get("config") or {}).get("allowUpload")) or extra["liveAllowUpload"]
                extra["hasManualStart"] = bool(start)
    # 只有编辑者能拿到完整配置（提示词等）；使用者只拿到展示和表单所需的部分。
    if not can_edit:
        app = {**app, "draft": _public_config(app)}
    return {**app, **extra}


@router.patch("/apps/{app_id}")
def patch_app(app_id: str, payload: AppPatchIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = _editable_row(app_id, user)
    changes: dict = {}
    if payload.name is not None:
        changes["name"] = _clean_name(payload.name)
    if payload.description is not None:
        changes["description"] = _clean_description(payload.description)
    if payload.scene is not None:
        changes["scene"] = _check_scene(payload.scene)
    if payload.icon is not None:
        if payload.icon not in ICONS:
            raise AppError("不支持这个图标")
        changes["icon"] = payload.icon
    if payload.color is not None:
        if not COLOR.match(payload.color):
            raise AppError("颜色格式不对")
        changes["color"] = payload.color
    if payload.status is not None:
        if payload.status not in APP_STATUSES:
            raise AppError("状态只能是草稿或已上线")
        status = payload.status
    else:
        status = None
    updated = update_app(app_id, changes)
    # 上线/下线统一走版本机制：上线 = 发布当前草稿成一个新版本，下线 = 撤掉线上版本。
    if status == "published" and row["status"] != "published":
        version = publish(app_id, "直接上线", user)
        audit.record(user, "发布应用", "app", app_id, updated["name"], f"v{version['versionNo']}：直接上线")
        updated = _existing_app(app_id)
    elif status == "draft" and row["status"] == "published":
        unpublish(app_id)
        audit.record(user, "下线应用", "app", app_id, updated["name"])
        updated = _existing_app(app_id)
    return updated


@router.delete("/apps/{app_id}")
def remove_app(app_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    _editable_row(app_id, user)
    app = _existing_app(app_id)
    if app["builtin"]:
        raise AppError("内置应用不能删除，可以复制一份再修改", 409)
    delete_app(app_id)
    audit.record(user, "删除应用", "app", app_id, app["name"])
    return {"deleted": True}


@router.post("/apps/{app_id}/duplicate")
def copy_app(app_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = get_app_row(app_id)
    if row is None:
        raise AppError("应用不存在", 404)
    # 内置应用相当于公共模板，谁都能复制；其他应用只有能编辑它的人才能复制（因为会带走提示词等配置）。
    if not row["builtin"]:
        access.ensure_can_edit_app(user, row)
    created = duplicate_app(app_id, owner=user)
    audit.record(user, "复制应用", "app", created["id"], created["name"], f"来自「{row['name']}」")
    return created


@router.get("/apps/{app_id}/draft")
def read_draft(app_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    _editable_row(app_id, user)
    result = get_draft(app_id)
    assert result is not None
    return result


@router.put("/apps/{app_id}/draft")
def write_draft(app_id: str, payload: dict, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = _editable_row(app_id, user)
    draft = validate_draft(payload)
    _check_draft_references(draft)
    if row["type"] in CANVAS_TYPES:
        draft = sync_start_fields(draft)
    return save_draft(app_id, draft)


@router.post("/apps/{app_id}/debug")
def debug_app(app_id: str, payload: DebugIn, user: User = Depends(require_role(*EDITORS))) -> StreamingResponse:
    _editable_row(app_id, user)
    return _sse(
        iter_app_debug(
            app_id,
            payload.draft,
            question=payload.question,
            fields=payload.fields,
            history=[item.model_dump() for item in payload.history],
            knowledge_base_ids=payload.knowledge_base_ids,
            model_config_id=payload.model_config_id,
            user=user,
        )
    )


@router.post("/apps/{app_id}/run")
def run_app(app_id: str, payload: AppRunIn, user: User = Depends(current_user)) -> StreamingResponse:
    return _sse(
        iter_app_run(
            app_id,
            payload.knowledge_base_ids,
            payload.model_config_id,
            payload.fields,
            user,
            payload.question,
        )
    )


@router.get("/apps/{app_id}/conversations")
def read_app_conversations(app_id: str, user: User = Depends(current_user)) -> list[dict]:
    row = get_app_row(app_id)
    if row is None:
        raise AppError("应用不存在", 404)
    access.ensure_can_use(user, row)
    return list_conversations(app_id, user_id=user.id)


@router.post("/apps/{app_id}/conversations")
def create_app_conversation(app_id: str, user: User = Depends(current_user)) -> dict:
    row = get_app_row(app_id)
    if row is None:
        raise AppError("应用不存在", 404)
    access.ensure_can_use(user, row)
    return insert_conversation("新对话", app_id, user.id)
