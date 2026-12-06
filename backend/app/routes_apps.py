"""应用相关的 HTTP 接口：应用列表和增删改、模板、草稿读写、调试、运行、应用对话。

权限（演示用的角色，不是登录）：
  - 所有角色可以看「已上线」的应用、使用它们、给回答点赞点踩；
  - 管理员和知识库管理人员还能看草稿应用，并新建、编辑、删除、调试应用。
"""

import json
import re
from collections.abc import Iterator

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from .app_engine import ensure_usable, iter_app_debug, iter_app_run
from .app_schema import ICONS, SCENES, validate_draft
from .app_store import (
    APP_STATUSES,
    APP_TYPES,
    create_app,
    delete_app,
    duplicate_app,
    get_app,
    get_draft,
    list_apps,
    save_draft,
    update_app,
)
from .app_templates import TEMPLATES, get_template, template_draft, template_summary
from .errors import AppError
from .routes import require_role
from .store import get_knowledge_base_row, get_model_bundle, insert_conversation, list_conversations

router = APIRouter(prefix="/api")

ALL_ROLES = ("admin", "manager", "user")
EDITORS = ("admin", "manager")
COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")


class AppCreateIn(BaseModel):
    name: str
    description: str = ""
    scene: str = "office"
    type: str = "simple"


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


def _check_draft_references(draft: dict) -> None:
    """保存草稿时确认引用的知识库和模型真的存在，免得运行时才报错。"""
    for knowledge_base_id in draft["knowledgeBaseIds"]:
        if get_knowledge_base_row(knowledge_base_id) is None:
            raise AppError("选择的知识库不存在，请重新选择")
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
    role: str = Depends(require_role(*ALL_ROLES)),
) -> list[dict]:
    # 使用者只看得到已上线的应用
    effective_status = "published" if role == "user" else status
    return list_apps(app_type=type, scene=scene, q=q, status=effective_status)


@router.post("/apps")
def create_blank_app(payload: AppCreateIn, _role: str = Depends(require_role(*EDITORS))) -> dict:
    if payload.type not in APP_TYPES:
        raise AppError("请选择应用类型")
    if payload.type != "simple":
        raise AppError("这一版只支持创建简易应用，Chat Flow 和 Agent 以后再开放")
    return create_app(
        name=_clean_name(payload.name),
        description=_clean_description(payload.description),
        scene=_check_scene(payload.scene),
    )


@router.post("/apps/from-template/{template_key}")
def create_from_template(
    template_key: str,
    payload: FromTemplateIn,
    _role: str = Depends(require_role(*EDITORS)),
) -> dict:
    template = get_template(template_key)
    if template is None:
        raise AppError("模板不存在", 404)
    return create_app(
        name=_clean_name(payload.name or template["name"]),
        description=template["description"],
        scene=template["scene"],
        icon=template["icon"],
        color=template["color"],
        draft=template_draft(template),
        template_key=template["key"],
    )


@router.get("/apps/{app_id}")
def read_app(app_id: str, role: str = Depends(require_role(*ALL_ROLES))) -> dict:
    app = _existing_app(app_id)
    ensure_usable(app, role)
    return app


@router.patch("/apps/{app_id}")
def patch_app(app_id: str, payload: AppPatchIn, _role: str = Depends(require_role(*EDITORS))) -> dict:
    _existing_app(app_id)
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
        changes["status"] = payload.status
    return update_app(app_id, changes)


@router.delete("/apps/{app_id}")
def remove_app(app_id: str, _role: str = Depends(require_role(*EDITORS))) -> dict:
    app = _existing_app(app_id)
    if app["builtin"]:
        raise AppError("内置应用不能删除，可以复制一份再修改", 409)
    delete_app(app_id)
    return {"deleted": True}


@router.post("/apps/{app_id}/duplicate")
def copy_app(app_id: str, _role: str = Depends(require_role(*EDITORS))) -> dict:
    return duplicate_app(app_id)


@router.get("/apps/{app_id}/draft")
def read_draft(app_id: str, _role: str = Depends(require_role(*EDITORS))) -> dict:
    result = get_draft(app_id)
    if result is None:
        raise AppError("应用不存在", 404)
    return result


@router.put("/apps/{app_id}/draft")
def write_draft(app_id: str, payload: dict, _role: str = Depends(require_role(*EDITORS))) -> dict:
    _existing_app(app_id)
    draft = validate_draft(payload)
    _check_draft_references(draft)
    return save_draft(app_id, draft)


@router.post("/apps/{app_id}/debug")
def debug_app(app_id: str, payload: DebugIn, role: str = Depends(require_role(*EDITORS))) -> StreamingResponse:
    return _sse(
        iter_app_debug(
            app_id,
            payload.draft,
            question=payload.question,
            fields=payload.fields,
            history=[item.model_dump() for item in payload.history],
            knowledge_base_ids=payload.knowledge_base_ids,
            model_config_id=payload.model_config_id,
            role=role,
        )
    )


@router.post("/apps/{app_id}/run")
def run_app(app_id: str, payload: AppRunIn, role: str = Depends(require_role(*ALL_ROLES))) -> StreamingResponse:
    return _sse(
        iter_app_run(
            app_id,
            payload.knowledge_base_ids,
            payload.model_config_id,
            payload.fields,
            role,
            payload.question,
        )
    )


@router.get("/apps/{app_id}/conversations")
def read_app_conversations(app_id: str, role: str = Depends(require_role(*ALL_ROLES))) -> list[dict]:
    ensure_usable(_existing_app(app_id), role)
    return list_conversations(app_id)


@router.post("/apps/{app_id}/conversations")
def create_app_conversation(app_id: str, role: str = Depends(require_role(*ALL_ROLES))) -> dict:
    ensure_usable(_existing_app(app_id), role)
    return insert_conversation("新对话", app_id)
