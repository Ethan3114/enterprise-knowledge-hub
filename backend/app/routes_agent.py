"""Agent 相关接口：确认/取消待执行的工具、对话里上传文件、转人工记录。

  POST /api/runs/{runId}/resume   用户在对话里点「确认」或「取消」，Agent 从暂停处继续（流式返回）
  POST /api/uploads               对话里上传一个文件，返回编号，发消息时带上 uploadIds
  GET  /api/apps/{id}/handoffs    某个应用的转人工记录（只有能编辑这个应用的人看得到）
"""

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from . import access, run_expiry
from .agent_engine import resume_agent_run
from .agent_store import list_handoffs
from .flow_entry import resume_flow_run
from .flow_store import get_run as get_flow_run
from .auth import User, current_user, require_role
from .errors import AppError
from .routes_apps import _editable_row, _sse
from .clean_job import result_file
from .uploads import load_download_file, save_upload, upload_limit

router = APIRouter(prefix="/api")


class ResumeIn(BaseModel):
    """用户的答复：Agent 的确认只有 approve；Chat Flow 还可能是填表（answer）或选择（choice + note）。"""

    approve: bool | None = None
    answer: dict | None = None
    choice: str | None = None
    note: str = ""


@router.post("/runs/{run_id}/resume")
def resume_run(run_id: str, payload: ResumeIn, user: User = Depends(current_user)):
    run_expiry.sweep()
    if get_flow_run(run_id) is not None:
        return _sse(resume_flow_run(run_id, payload.model_dump(), user))
    if payload.approve is None:
        raise AppError("请选择「确认」或「取消」")
    return _sse(resume_agent_run(run_id, payload.approve, user))


@router.post("/uploads")
async def upload_chat_file(file: UploadFile = File(...), user: User = Depends(current_user)) -> dict:
    # 多读一个字节，用来判断是不是超限（不把超大文件整个读进内存）。
    name = file.filename or "文件"
    data = await file.read(upload_limit(name) + 1)
    return save_upload(user.id, name, data)


@router.get("/uploads/{upload_id}/download")
def download_chat_file(upload_id: str, user: User = Depends(current_user)) -> FileResponse:
    """下载上传或工具产出的文件（仅归属用户本人或管理员可访问）。"""
    path, name = load_download_file(upload_id, user)
    return FileResponse(path, filename=name)


@router.get("/clean-results/{job_id}/{name}")
def download_clean_result(job_id: str, name: str, user: User = Depends(current_user)) -> FileResponse:
    """下载这一次清洗的检索稿或图片包。登录态走 Cookie，点开对话里的链接即可。"""
    path = result_file(job_id, name, user)
    media = "text/markdown; charset=utf-8" if name.endswith(".md") else "application/zip"
    return FileResponse(path, media_type=media, filename=name)


@router.get("/apps/{app_id}/handoffs")
def read_handoffs(app_id: str, user: User = Depends(require_role(*access.APP_EDIT_ROLES))) -> list[dict]:
    _editable_row(app_id, user)
    return list_handoffs(app_id)
