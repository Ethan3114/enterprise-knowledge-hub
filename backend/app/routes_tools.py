"""工具库和密钥库的 HTTP 接口。

权限：
  - 工具：平台管理员和应用开发者可以看、建、测试；改和删只限创建人和管理员；内置工具只有管理员能启停。
    业务使用者和知识库管理员连工具列表都看不到（工具配置属于应用内部细节）。
  - 密钥：开发者能看到名字（选鉴权用），只有管理员能新增、换值、删除；值永远不会从接口返回。
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field

from . import access, audit, openapi_import, ssrf
from .auth import User, require_role
from .errors import AppError
from .store_tools import (
    clean_http_tool,
    create_secret,
    delete_secret,
    delete_tool,
    get_tool,
    get_tool_row,
    insert_http_tool,
    list_secrets,
    list_tools,
    set_enabled,
    tools_by_ids,
    update_http_tool,
    update_secret,
)
from .tool_runner import run_tool

router = APIRouter(prefix="/api")

EDITORS = access.APP_EDIT_ROLES


class ToolTestIn(BaseModel):
    """测试请求：args 是模拟模型传来的参数；tool 是还没保存的工具配置（可不带，带了就测它）。"""

    args: dict = Field(default_factory=dict)
    tool: dict | None = None


class EnabledIn(BaseModel):
    enabled: bool


class SecretIn(BaseModel):
    name: str
    value: str
    note: str = ""


class SecretPatch(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    value: str | None = None
    note: str | None = None


class OpenApiIn(BaseModel):
    spec: object


def _own_tool(tool_id: str, user: User):
    row = get_tool_row(tool_id)
    if row is None:
        raise AppError("工具不存在", 404)
    if row["builtin"]:
        raise AppError("内置工具不能修改或删除，管理员可以停用它", 409)
    if not user.is_admin and row["owner_id"] != user.id:
        raise AppError("只有工具的创建人或管理员可以修改它", 403)
    return row


@router.get("/tools")
def read_tools(_user: User = Depends(require_role(*EDITORS))) -> list[dict]:
    return list_tools()


@router.get("/tools/settings")
def read_tool_settings(_user: User = Depends(require_role(*EDITORS))) -> dict:
    """只读信息：当前生效的内网白名单（来自环境变量，页面改不了）。"""
    return {"allowHosts": sorted(ssrf.allow_list()), "allowEnv": ssrf.ALLOW_ENV}


@router.post("/tools")
def create_tool(payload: dict, user: User = Depends(require_role(*EDITORS))) -> dict:
    fields = clean_http_tool(payload)
    ssrf.check_static(fields["config"]["url"])
    created = insert_http_tool(fields, user.id)
    audit.record(user, "创建工具", "tool", created["id"], created["name"], f"{fields['config']['method']} 工具")
    return created


@router.put("/tools/{tool_id}")
def replace_tool(tool_id: str, payload: dict, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = _own_tool(tool_id, user)
    fields = clean_http_tool(payload, existing_key=row["key"])
    ssrf.check_static(fields["config"]["url"])
    updated = update_http_tool(tool_id, fields)
    audit.record(user, "修改工具", "tool", tool_id, updated["name"])
    return updated


@router.delete("/tools/{tool_id}")
def remove_tool(tool_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = _own_tool(tool_id, user)
    delete_tool(tool_id)
    audit.record(user, "删除工具", "tool", tool_id, row["name"])
    return {"deleted": True}


@router.patch("/tools/{tool_id}/enabled")
def toggle_tool(tool_id: str, payload: EnabledIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = get_tool_row(tool_id)
    if row is None:
        raise AppError("工具不存在", 404)
    if row["builtin"]:
        if not user.is_admin:
            raise AppError("内置工具只有管理员可以启停", 403)
    else:
        _own_tool(tool_id, user)
    updated = set_enabled(tool_id, payload.enabled)
    audit.record(user, "启用工具" if payload.enabled else "停用工具", "tool", tool_id, row["name"])
    return updated


def _test(tool: dict, payload: ToolTestIn, user: User) -> dict:
    result = run_tool(tool, payload.args, app_id=None, user_id=user.id, actor=user.name, source="test")
    return {"ok": result.ok, "output": result.output, "summary": result.summary,
            "error": result.error, "durationMs": result.duration_ms}


@router.post("/tools/test")
def test_unsaved_tool(payload: ToolTestIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    """测试还没保存的 HTTP 工具（新建弹窗里的「测试」按钮）。会真实发出请求。"""
    if payload.tool is None:
        raise AppError("请带上要测试的工具配置")
    fields = clean_http_tool(payload.tool)
    ssrf.check_static(fields["config"]["url"])
    tool = {"id": "unsaved", "kind": "http", "config": fields["config"], **{k: fields[k] for k in ("key", "name")}}
    return _test(tool, payload, user)


@router.post("/tools/{tool_id}/test")
def test_saved_tool(tool_id: str, payload: ToolTestIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    tool = tools_by_ids([tool_id]).get(tool_id)
    if tool is None:
        raise AppError("工具不存在", 404)
    if not tool["enabled"]:
        raise AppError("工具已停用，请先启用再测试", 409)
    return _test(tool, payload, user)


@router.post("/tools/openapi/preview")
def preview_openapi(payload: OpenApiIn, _user: User = Depends(require_role(*EDITORS))) -> list[dict]:
    return openapi_import.preview(payload.spec)


@router.get("/tools/{tool_id}")
def read_tool(tool_id: str, _user: User = Depends(require_role(*EDITORS))) -> dict:
    tool = get_tool(tool_id)
    if tool is None:
        raise AppError("工具不存在", 404)
    return tool


@router.get("/secrets")
def read_secrets(_user: User = Depends(require_role(*EDITORS))) -> list[dict]:
    return list_secrets()


@router.post("/secrets")
def add_secret(payload: SecretIn, user: User = Depends(require_role("admin"))) -> dict:
    created = create_secret(payload.name, payload.value, payload.note, user.id, user.name)
    audit.record(user, "新增密钥", "secret", created["id"], created["name"])
    return created


@router.patch("/secrets/{secret_id}")
def change_secret(secret_id: str, payload: SecretPatch, user: User = Depends(require_role("admin"))) -> dict:
    updated = update_secret(secret_id, value=payload.value, note=payload.note)
    audit.record(user, "更新密钥", "secret", secret_id, updated["name"], "换了新值" if payload.value else "改了备注")
    return updated


@router.delete("/secrets/{secret_id}")
def remove_secret(secret_id: str, user: User = Depends(require_role("admin"))) -> dict:
    name = delete_secret(secret_id)
    audit.record(user, "删除密钥", "secret", secret_id, name)
    return {"deleted": True}
