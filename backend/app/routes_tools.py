"""工具库和密钥库的 HTTP 接口。

权限：
  - 工具：平台管理员和应用开发者可以看、建、测试；改和删只限创建人和管理员；内置工具只有管理员能启停。
    业务使用者和知识库管理员连工具列表都看不到（工具配置属于应用内部细节）。
  - 密钥：开发者能看到名字（选鉴权用），只有管理员能新增、换值、删除；值永远不会从接口返回。
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field

from . import access, audit, github_tools, openapi_import, ssrf
from .auth import User, require_role
from .errors import AppError
from .store_tools import (
    clean_http_tool,
    create_secret,
    create_tool_credential,
    delete_secret,
    delete_tool,
    delete_tool_credential,
    get_tool,
    get_tool_credential,
    get_tool_credential_values,
    get_tool_row,
    insert_github_tool,
    insert_http_tool,
    list_secrets,
    list_tool_credentials,
    list_tools,
    record_credential_check,
    set_enabled,
    tools_by_ids,
    update_github_tool,
    update_http_tool,
    update_secret,
    update_tool_credential,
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


class GitHubToolIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    repo: str
    path: str
    ref: str = "main"
    source_mode: str = Field(default="github", alias="sourceMode")
    github_secret_id: str | None = Field(default=None, alias="githubSecretId")
    secret_bindings: dict[str, str] = Field(default_factory=dict, alias="secretBindings")


class GitHubToolSyncIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    ref: str | None = None
    source_mode: str | None = Field(default=None, alias="sourceMode")
    github_secret_id: str | None = Field(default=None, alias="githubSecretId")
    secret_bindings: dict[str, str] | None = Field(default=None, alias="secretBindings")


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
    if row["kind"] == "github":
        raise AppError("GitHub 溯源工具不能在网页直接改代码，请在 GitHub 提交后点击「同步更新」", 409)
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


@router.get("/tools/github/catalog")
def read_github_catalog(_user: User = Depends(require_role(*EDITORS))) -> list[dict]:
    """扫描当前项目 Git 仓库内 tools/ 下的可溯源工具清单，供一键注册。"""
    return github_tools.list_local_catalog()


@router.post("/tools/github/preview")
def preview_github_tool(payload: GitHubToolIn, _user: User = Depends(require_role(*EDITORS))) -> dict:
    """从 GitHub（或本机 Git 仓）预检工具清单、源码哈希与精确 commit SHA 溯源链接。"""
    fetched = github_tools.fetch_tool_source(
        repo=payload.repo,
        path=payload.path,
        ref=payload.ref,
        source_mode=payload.source_mode,
        github_secret_id=payload.github_secret_id,
    )
    return {"manifest": fetched["manifest"], "source": fetched["source"]}


@router.post("/tools/github")
def register_github_tool(payload: GitHubToolIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    """从 GitHub 注册可溯源工具，锁定 commit SHA 与代码哈希快照。"""
    fetched = github_tools.fetch_tool_source(
        repo=payload.repo,
        path=payload.path,
        ref=payload.ref,
        source_mode=payload.source_mode,
        github_secret_id=payload.github_secret_id,
    )
    manifest = fetched["manifest"]
    source = fetched["source"]
    bindings = github_tools.validate_secret_bindings(manifest["secrets"], payload.secret_bindings)
    github_tools.write_snapshot(
        manifest["key"], source["commitSha"], manifest["entrypoint"], fetched["manifestText"], fetched["codeText"]
    )
    config = {
        "category": manifest["category"],
        "entrypoint": manifest["entrypoint"],
        "parameters": manifest["parameters"],
        "outputs": manifest["outputs"],
        "secrets": manifest["secrets"],
        "sideEffect": manifest["sideEffect"],
        "secretBindings": bindings,
        "githubSecretId": payload.github_secret_id or None,
        "source": source,
    }
    created = insert_github_tool(
        {"key": manifest["key"], "name": manifest["name"], "description": manifest["description"], "config": config},
        user.id,
    )
    audit.record(
        user, "注册 GitHub 工具", "tool", created["id"], created["name"],
        f"{source['repo']}/{source['path']}@{source['commitSha'][:7]}",
    )
    return created


@router.post("/tools/{tool_id}/sync")
def sync_github_tool(tool_id: str, payload: GitHubToolSyncIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    """重新从 GitHub 拉取并更新工具快照、commit SHA 与元数据。"""
    row = _own_tool(tool_id, user)
    if row["kind"] != "github":
        raise AppError("只有 GitHub 溯源工具支持同步更新", 400)
    import json as _json

    old_cfg = _json.loads(row["config"])
    old_src = old_cfg.get("source") or {}
    ref = payload.ref or old_src.get("ref") or "main"
    mode = payload.source_mode or old_src.get("mode") or "github"
    gh_secret = payload.github_secret_id if payload.github_secret_id is not None else old_cfg.get("githubSecretId")
    fetched = github_tools.fetch_tool_source(
        repo=old_src.get("repo") or "",
        path=old_src.get("path") or "",
        ref=ref,
        source_mode=mode,
        github_secret_id=gh_secret,
        existing_key=row["key"],
    )
    manifest = fetched["manifest"]
    source = fetched["source"]
    raw_bindings = payload.secret_bindings if payload.secret_bindings is not None else (old_cfg.get("secretBindings") or {})
    bindings = github_tools.validate_secret_bindings(manifest["secrets"], raw_bindings)
    github_tools.write_snapshot(
        manifest["key"], source["commitSha"], manifest["entrypoint"], fetched["manifestText"], fetched["codeText"]
    )
    config = {
        "category": manifest["category"],
        "entrypoint": manifest["entrypoint"],
        "parameters": manifest["parameters"],
        "outputs": manifest["outputs"],
        "secrets": manifest["secrets"],
        "sideEffect": manifest["sideEffect"],
        "secretBindings": bindings,
        "githubSecretId": gh_secret or None,
        "source": source,
    }
    updated = update_github_tool(
        tool_id,
        {"key": manifest["key"], "name": manifest["name"], "description": manifest["description"], "config": config},
    )
    audit.record(
        user, "同步 GitHub 工具", "tool", tool_id, updated["name"],
        f"{source['repo']}/{source['path']}@{source['commitSha'][:7]}",
    )
    return updated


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


# ---------- 工具服务账号（外部凭据池） ----------


class ToolCredentialIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    tool_key: str = Field(alias="toolKey")
    name: str
    values: dict[str, str] = Field(default_factory=dict)
    note: str = ""
    is_default: bool = Field(default=False, alias="isDefault")
    enabled: bool = True
    verify: bool = False


class ToolCredentialPatch(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    name: str | None = None
    values: dict[str, str] | None = None
    note: str | None = None
    is_default: bool | None = Field(default=None, alias="isDefault")
    enabled: bool | None = None
    verify: bool = False


class ToolCredentialVerifyIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    tool_key: str = Field(alias="toolKey")
    values: dict[str, str] = Field(default_factory=dict)


def _find_tool_by_key(tool_key: str) -> dict:
    found = next((t for t in list_tools() if t["key"] == tool_key), None)
    if found is None:
        raise AppError(f"找不到工具「{tool_key}」", 404)
    return found


@router.get("/tool-credentials")
def read_tool_credentials(tool_key: str | None = None, _user: User = Depends(require_role(*EDITORS))) -> list[dict]:
    return list_tool_credentials(tool_key=tool_key)


@router.post("/tool-credentials/verify")
def verify_unsaved_tool_credential(
    payload: ToolCredentialVerifyIn, _user: User = Depends(require_role(*EDITORS))
) -> dict:
    tool = _find_tool_by_key(payload.tool_key)
    ok, msg = github_tools.verify_tool_credential(tool, payload.values)
    return {"ok": ok, "message": msg}


@router.post("/tool-credentials")
def add_tool_credential(
    payload: ToolCredentialIn, user: User = Depends(require_role(*EDITORS))
) -> dict:
    tool = _find_tool_by_key(payload.tool_key)
    check_res: tuple[bool, str] | None = None
    if payload.verify:
        ok, msg = github_tools.verify_tool_credential(tool, payload.values)
        if not ok:
            raise AppError(msg)
        check_res = (ok, msg)
    created = create_tool_credential(
        tool_key=tool["key"],
        name=payload.name,
        values=payload.values,
        note=payload.note,
        is_default=payload.is_default,
        enabled=payload.enabled,
        created_by=user.id,
        created_by_name=user.name,
        check_result=check_res,
    )
    audit.record(user, "新增工具服务账号", "tool_credential", created["id"], f"{tool['name']} / {created['name']}")
    return created


@router.patch("/tool-credentials/{cred_id}")
def change_tool_credential(
    cred_id: str, payload: ToolCredentialPatch, user: User = Depends(require_role(*EDITORS))
) -> dict:
    existing = get_tool_credential(cred_id)
    if existing is None:
        raise AppError("服务账号不存在", 404)
    tool = _find_tool_by_key(existing["toolKey"])
    check_res: tuple[bool, str] | None = None
    if payload.verify:
        _, current_vals = get_tool_credential_values(cred_id)
        merged = dict(current_vals)
        for k, v in (payload.values or {}).items():
            if str(v or "").strip():
                merged[k] = str(v).strip()
        ok, msg = github_tools.verify_tool_credential(tool, merged)
        if not ok:
            raise AppError(msg)
        check_res = (ok, msg)
    updated = update_tool_credential(
        cred_id,
        name=payload.name,
        values=payload.values,
        note=payload.note,
        is_default=payload.is_default,
        enabled=payload.enabled,
        check_result=check_res,
    )
    audit.record(user, "更新工具服务账号", "tool_credential", cred_id, f"{tool['name']} / {updated['name']}")
    return updated


@router.post("/tool-credentials/{cred_id}/verify")
def verify_saved_tool_credential(
    cred_id: str, _user: User = Depends(require_role(*EDITORS))
) -> dict:
    tool_key, vals = get_tool_credential_values(cred_id)
    tool = _find_tool_by_key(tool_key)
    ok, msg = github_tools.verify_tool_credential(tool, vals)
    updated = record_credential_check(cred_id, ok, msg)
    return {"ok": ok, "message": msg, "credential": updated}


@router.delete("/tool-credentials/{cred_id}")
def remove_tool_credential(cred_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    name = delete_tool_credential(cred_id)
    audit.record(user, "删除工具服务账号", "tool_credential", cred_id, name)
    return {"deleted": True}
