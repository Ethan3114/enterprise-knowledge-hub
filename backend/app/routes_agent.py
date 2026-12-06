"""Agent 相关接口：确认/取消待执行的工具、对话里上传文件、转人工记录。

  POST /api/runs/{runId}/resume   用户在对话里点「确认」或「取消」，Agent 从暂停处继续（流式返回）
  POST /api/uploads               对话里上传一个文件，返回编号，发消息时带上 uploadIds
  GET  /api/apps/{id}/handoffs    某个应用的转人工记录（只有能编辑这个应用的人看得到）
"""

from fastapi import APIRouter, Depends, File, UploadFile
from pydantic import BaseModel

from . import access
from .agent_engine import resume_agent_run
from .agent_store import list_handoffs
from .auth import User, current_user, require_role
from .errors import AppError
from .routes_apps import _editable_row, _sse
from .uploads import MAX_UPLOAD_BYTES, save_upload

router = APIRouter(prefix="/api")


class ResumeIn(BaseModel):
    approve: bool


@router.post("/runs/{run_id}/resume")
def resume_run(run_id: str, payload: ResumeIn, user: User = Depends(current_user)):
    return _sse(resume_agent_run(run_id, payload.approve, user))


@router.post("/uploads")
async def upload_chat_file(file: UploadFile = File(...), user: User = Depends(current_user)) -> dict:
    # 多读一个字节，用来判断是不是超限（不把超大文件整个读进内存）。
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    return save_upload(user.id, file.filename or "文件", data)


@router.get("/apps/{app_id}/handoffs")
def read_handoffs(app_id: str, user: User = Depends(require_role(*access.APP_EDIT_ROLES))) -> list[dict]:
    _editable_row(app_id, user)
    return list_handoffs(app_id)
