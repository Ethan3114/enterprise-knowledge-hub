"""Chat Flow 的接口：画布上的实时校验。

流程本身的读写走现有的草稿接口（GET/PUT /apps/{id}/draft），发布、版本、回滚也沿用现有接口，
这里只多一个「检查这份流程有没有问题」：画布每次改动后会把当前流程发过来，立刻拿到中文提示。
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from . import access
from .auth import User, require_role
from .errors import AppError
from .flow_service import check_flow
from .routes_apps import _editable_row

router = APIRouter(prefix="/api")


class FlowValidateIn(BaseModel):
    flow: dict


@router.post("/apps/{app_id}/flow/validate")
def validate_app_flow(
    app_id: str, payload: FlowValidateIn, user: User = Depends(require_role(*access.APP_EDIT_ROLES))
) -> dict:
    """检查画布上的流程（可以是还没保存的）。返回 issues 列表；没有 error 级问题才能发布。"""
    row = _editable_row(app_id, user)
    if row["type"] != "chatflow":
        raise AppError("只有 Chat Flow 应用有流程图")
    issues = check_flow(payload.flow)
    return {"issues": issues, "ok": not any(item["level"] == "error" for item in issues)}
