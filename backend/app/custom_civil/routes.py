"""土建施工方案定制应用 REST API（挂载前缀 /api/custom/civil）。"""

from __future__ import annotations

from urllib.parse import quote

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field

from .. import access
from ..app_store import get_app_row, save_draft
from ..auth import User, current_user
from ..errors import AppError
from . import catalog, docs_rag, engine

router = APIRouter(prefix="/api/custom/civil")


def _ensure_custom_app(app_id: str, user: User) -> dict:
    row = get_app_row(app_id)
    if row is None:
        raise AppError("应用不存在", 404)
    if row["type"] != "custom":
        raise AppError("该应用不是定制应用")
    # 编辑者或拥有使用权限的成员均可进入工作区
    if not (access.can_edit_app(user, row) or access.can_use_app(user, row)):
        raise AppError("你没有权限访问这个定制应用", 403)
    return dict(row)


class PlanCreateIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    title: str
    div1: str = "主体结构"
    div2: str = "砌体结构"
    div3: str = "蒸压加气混凝土砌块填充墙砌体工程"
    target_words: int = Field(default=12000, alias="targetWords")
    requirements: str = ""
    kb_ids: list[str] = Field(default_factory=list, alias="kbIds")
    model_config_id: str | None = Field(default=None, alias="modelConfigId")


class OutlineSaveIn(BaseModel):
    outline: list[dict] = Field(default_factory=list)


class ChapterEditIn(BaseModel):
    body: str


class CustomSettingsIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    model_config_id: str | None = Field(default=None, alias="modelConfigId")
    kb_ids: list[str] = Field(default_factory=list, alias="kbIds")


@router.get("/catalog")
def read_catalog(_user: User = Depends(current_user)) -> dict:
    return {
        "tree": catalog.ENGINEERING_TREE,
        "defaults": {
            "div1": "主体结构",
            "div2": "砌体结构",
            "div3": "蒸压加气混凝土砌块填充墙砌体工程",
            "targetWords": engine.DEFAULT_TARGET_WORDS,
            "maxTargetWords": engine.MAX_TARGET_WORDS,
        },
    }


@router.get("/apps/{app_id}/docs")
def read_project_docs(app_id: str, user: User = Depends(current_user)) -> list[dict]:
    _ensure_custom_app(app_id, user)
    return docs_rag.list_docs(app_id)


@router.post("/apps/{app_id}/docs")
async def upload_project_doc(
    app_id: str,
    file: UploadFile = File(...),
    user: User = Depends(current_user),
) -> dict:
    _ensure_custom_app(app_id, user)
    name = file.filename or "未命名文件"
    data = await file.read(docs_rag.MAX_DOC_BYTES + 1)
    if len(data) > docs_rag.MAX_DOC_BYTES:
        raise AppError("上传失败，最大支持 100M 文件")
    return docs_rag.upload_project_doc(app_id, name, data, user)


@router.post("/apps/{app_id}/docs/{doc_id}/mineru")
def clean_project_doc_with_mineru(app_id: str, doc_id: str, user: User = Depends(current_user)) -> dict:
    _ensure_custom_app(app_id, user)
    return docs_rag.trigger_mineru_clean(app_id, doc_id, user)


@router.delete("/apps/{app_id}/docs/{doc_id}")
def remove_project_doc(app_id: str, doc_id: str, user: User = Depends(current_user)) -> dict:
    _ensure_custom_app(app_id, user)
    docs_rag.delete_doc(app_id, doc_id)
    return {"deleted": True}


@router.put("/apps/{app_id}/settings")
def update_custom_settings(app_id: str, payload: CustomSettingsIn, user: User = Depends(current_user)) -> dict:
    import json

    row = _ensure_custom_app(app_id, user)
    draft = json.loads(row["draft_config"])
    draft["knowledgeBaseIds"] = list(dict.fromkeys(payload.kb_ids or []))
    draft.setdefault("model", {})["modelConfigId"] = payload.model_config_id or None
    return save_draft(app_id, draft)


@router.get("/apps/{app_id}/plans")
def read_plans(app_id: str, user: User = Depends(current_user)) -> list[dict]:
    _ensure_custom_app(app_id, user)
    return engine.list_plans(app_id)


@router.post("/apps/{app_id}/plans")
def create_civil_plan(app_id: str, payload: PlanCreateIn, user: User = Depends(current_user)) -> dict:
    _ensure_custom_app(app_id, user)
    return engine.create_plan(
        app_id=app_id,
        title=payload.title,
        div1=payload.div1,
        div2=payload.div2,
        div3=payload.div3,
        target_words=payload.target_words,
        requirements=payload.requirements,
        kb_ids=payload.kb_ids,
        model_config_id=payload.model_config_id,
        user=user,
    )


@router.delete("/apps/{app_id}/plans/{plan_id}")
def remove_civil_plan(app_id: str, plan_id: str, user: User = Depends(current_user)) -> dict:
    _ensure_custom_app(app_id, user)
    engine.delete_plan(app_id, plan_id)
    return {"deleted": True}


@router.get("/plans/{plan_id}")
def read_plan_detail(plan_id: str, user: User = Depends(current_user)) -> dict:
    detail = engine.get_plan_detail(plan_id)
    _ensure_custom_app(detail["appId"], user)
    return detail


@router.post("/plans/{plan_id}/outline/generate")
def gen_plan_outline(plan_id: str, user: User = Depends(current_user)) -> dict:
    detail = engine.get_plan_detail(plan_id)
    _ensure_custom_app(detail["appId"], user)
    return engine.generate_outline(plan_id)


@router.put("/plans/{plan_id}/outline")
def update_plan_outline(plan_id: str, payload: OutlineSaveIn, user: User = Depends(current_user)) -> dict:
    detail = engine.get_plan_detail(plan_id)
    _ensure_custom_app(detail["appId"], user)
    return engine.save_outline(plan_id, payload.outline)


@router.post("/plans/{plan_id}/write")
def start_plan_writing(plan_id: str, user: User = Depends(current_user)) -> dict:
    detail = engine.get_plan_detail(plan_id)
    _ensure_custom_app(detail["appId"], user)
    return engine.start_writing_job(plan_id)


@router.put("/plans/{plan_id}/chapters/{chapter_id}")
def edit_plan_chapter(
    plan_id: str, chapter_id: int, payload: ChapterEditIn, user: User = Depends(current_user)
) -> dict:
    detail = engine.get_plan_detail(plan_id)
    _ensure_custom_app(detail["appId"], user)
    return engine.update_chapter_body(plan_id, chapter_id, payload.body)


@router.get("/plans/{plan_id}/logs")
def read_plan_logs(plan_id: str, user: User = Depends(current_user)) -> list[dict]:
    detail = engine.get_plan_detail(plan_id)
    _ensure_custom_app(detail["appId"], user)
    return engine.list_plan_logs(plan_id)


@router.get("/plans/{plan_id}/export.docx")
def download_plan_docx(plan_id: str, user: User = Depends(current_user)) -> Response:
    detail = engine.get_plan_detail(plan_id)
    _ensure_custom_app(detail["appId"], user)
    data, filename, metrics = engine.export_plan_docx(plan_id)
    utf8_name = quote(filename)
    return Response(
        content=data,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={
            "Content-Disposition": f'attachment; filename="civil-plan-{plan_id[:8]}.docx"; filename*=UTF-8\'\'{utf8_name}',
            "X-Edit-Ratio": str(metrics["editRatio"]),
            "X-Adopted": "1" if metrics["adopted"] else "0",
        },
    )
