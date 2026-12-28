"""Chat Flow 的接口：画布上的实时校验、整体调试、单节点调试、运行记录。

流程本身的读写走现有的草稿接口（GET/PUT /apps/{id}/draft），发布、版本、回滚也沿用现有接口。

  POST /api/apps/{id}/flow/validate     检查画布上的流程（可以是还没保存的）
  POST /api/apps/{id}/flow/run          整体调试（流式）。用画布上还没保存的流程，停下来时返回 runId
  POST /api/apps/{id}/flow/debug-node   只跑选中的一个节点（要先填好它引用的上游变量）
  GET  /api/apps/{id}/flow-runs         这个应用最近的运行记录（对话、调试、评测都有）
  GET  /api/flow-runs/{runId}           一次运行的详情：每个节点的状态、输出摘要、正在等什么

停下来的流程用现有的 POST /api/runs/{runId}/resume 继续（填表、选择、确认都走它）。
"""

import io
import json
import zipfile
from typing import Any
from urllib.parse import quote

from fastapi import APIRouter, Depends, Request
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel, ConfigDict, Field

from . import access
from .app_store import CANVAS_TYPES, get_app, get_app_row
from .app_versions import live_config
from .auth import User, current_user, require_role
from .errors import AppError
from .flow_debug import debug_node
from .flow_entry import iter_flow_debug, iter_flow_workflow_live, public_run
from .flow_exec_export import load_export_file
from .flow_service import check_flow
from .flow_store import find_latest_node_step, get_run, list_runs
from .routes_apps import _editable_row, _sse

router = APIRouter(prefix="/api")


class FlowValidateIn(BaseModel):
    flow: dict


class FlowRunIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    flow: dict | None = None
    question: str = ""
    fields: dict[str, Any] = Field(default_factory=dict)
    upload_ids: list[str] = Field(default_factory=list, alias="uploadIds")


class NodeDebugIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    flow: dict | None = None
    node_id: str = Field(alias="nodeId")
    inputs: dict[str, str] = Field(default_factory=dict)
    needs_only: bool = Field(default=False, alias="needsOnly")


@router.post("/apps/{app_id}/flow/validate")
def validate_app_flow(
    app_id: str, payload: FlowValidateIn, user: User = Depends(require_role(*access.APP_EDIT_ROLES))
) -> dict:
    """检查画布上的流程（可以是还没保存的）。返回 issues 列表；没有 error 级问题才能发布。"""
    row = _editable_row(app_id, user)
    if row["type"] not in CANVAS_TYPES:
        raise AppError("只有 Chat Flow 或 Workflow 应用有流程图")
    issues = check_flow(payload.flow, app_id=app_id)
    return {"issues": issues, "ok": not any(item["level"] == "error" for item in issues)}


@router.post("/apps/{app_id}/flow/run")
def run_app_flow(app_id: str, payload: FlowRunIn, user: User = Depends(require_role(*access.APP_EDIT_ROLES))):
    """整体调试：从「开始」跑到「结束」，边跑边把每个节点的状态和输出摘要发回来。"""
    _editable_row(app_id, user)
    return _sse(iter_flow_debug(app_id, payload.flow, question=payload.question, fields=payload.fields,
                                upload_ids=payload.upload_ids, user=user))


@router.post("/apps/{app_id}/flow/debug-node")
def debug_app_flow_node(app_id: str, payload: NodeDebugIn,
                        user: User = Depends(require_role(*access.APP_EDIT_ROLES))) -> dict:
    from .app_store import get_app

    row = _editable_row(app_id, user)
    if row["type"] not in CANVAS_TYPES:
        raise AppError("只有 Chat Flow 或 Workflow 应用有流程图")
    app = get_app(app_id)
    assert app is not None
    return debug_node(app, payload.flow, payload.node_id, payload.inputs, user, needs_only=payload.needs_only)


@router.post("/apps/{app_id}/workflow/run")
def run_published_workflow(app_id: str, payload: FlowRunIn, user: User = Depends(current_user)):
    """运行已发布 Workflow 的线上版本（只允许有使用权限且包含手动用户输入入口的已发布工作流）。"""
    row = get_app_row(app_id)
    if row is None:
        raise AppError("应用不存在", 404)
    access.ensure_can_use(user, row)
    if row["type"] != "workflow":
        raise AppError("只有 Workflow 应用使用工作流运行接口")
    if row["status"] != "published":
        raise AppError("应用尚未发布，请先在编排页发布后再使用", 409)
    config = live_config(app_id)
    if not config or not config.get("flow"):
        raise AppError("找不到已发布版本", 409)
    nodes = (config.get("flow") or {}).get("nodes") or []
    if not any(n.get("type") == "start" for n in nodes):
        raise AppError("该工作流没有手动用户输入入口，仅支持触发器运行", 409)
    app = get_app(app_id)
    assert app is not None
    version = int(app.get("liveVersion") or 1)
    return _sse(iter_flow_workflow_live(
        app, config, version, question=payload.question, fields=payload.fields,
        upload_ids=payload.upload_ids, user=user,
    ))


@router.get("/apps/{app_id}/nodes/{node_id}/last-run")
def read_node_last_run(app_id: str, node_id: str, user: User = Depends(require_role(*access.APP_EDIT_ROLES))) -> dict:
    """返回该节点在最近一次真实运行中的步骤记录（敏感字段已脱敏）。"""
    _editable_row(app_id, user)
    return find_latest_node_step(app_id, node_id)


@router.get("/apps/{app_id}/flow-runs")
def read_flow_runs(app_id: str, mode: str | None = None, limit: int = 30,
                   user: User = Depends(require_role(*access.APP_EDIT_ROLES))) -> list[dict]:
    _editable_row(app_id, user)
    return list_runs(app_id, mode=mode, limit=max(1, min(limit, 100)))


@router.api_route("/hooks/{token}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"])
async def receive_hook(token: str, request: Request):
    """对外钩子。地址本身就是凭证，不需要登录。"""
    from .flow_trigger import accept_webhook

    return await accept_webhook(token, request)


@router.get("/flow-runs/{run_id}")
def read_flow_run(run_id: str, user: User = Depends(current_user)) -> dict:
    """运行详情：编辑者能看这个应用所有的运行，其他人只能看自己的。"""
    row = get_run(run_id)
    if row is None:
        raise AppError("这次运行不存在", 404)
    if row["user_id"] != user.id:
        app_row = get_app_row(row["app_id"])
        if app_row is None:
            raise AppError("这次运行不存在", 404)
        _editable_row(row["app_id"], user)
    return public_run(row)


def _bundle_entry_name(item: dict, fallback_idx: int) -> str:
    raw = str(item.get("originalName") or item.get("name") or f"file_{fallback_idx}").strip()
    if "/" in raw or "\\" in raw:
        raw = raw.replace("\\", "/").rsplit("/", 1)[-1]
    if not item.get("originalName") and item.get("partId"):
        prefix = f"{item['partId']}_"
        if raw.startswith(prefix) and len(raw) > len(prefix):
            raw = raw[len(prefix):]
    return raw or f"file_{fallback_idx}"


@router.get("/flow-runs/{run_id}/bundle.zip")
def download_flow_run_bundle(run_id: str, user: User = Depends(current_user)) -> Response:
    """把一次运行的所有产出（Markdown 正文、PDF、提取的图片目录等）一键打包为 .zip 下载。"""
    from .uploads import load_download_file

    row = get_run(run_id)
    if row is None:
        raise AppError("这次运行不存在", 404)
    app_row = get_app_row(row["app_id"])
    if row["user_id"] != user.id:
        if app_row is None:
            raise AppError("这次运行不存在", 404)
        _editable_row(row["app_id"], user)

    state = row["state"] or {}
    outputs = state.get("endOutputs") or {}
    answer = "".join(state.get("pieces") or []).strip()
    if not outputs and not answer:
        raise AppError("这次运行没有可下载的输出产物", 404)

    buf = io.BytesIO()
    meta_summary: dict[str, object] = {}
    written_names: set[str] = set()

    def _add_unique(zf: zipfile.ZipFile, arcname: str, data: bytes) -> None:
        name = arcname
        stem, dot, ext = name.rpartition(".")
        if not dot:
            stem, ext = name, ""
        i = 2
        while name in written_names:
            name = f"{stem}_{i}.{ext}" if ext else f"{stem}_{i}"
            i += 1
        written_names.add(name)
        zf.writestr(name, data)

    def _is_file_obj(val: object) -> bool:
        return isinstance(val, dict) and bool(val.get("id")) and bool(val.get("name") or val.get("downloadUrl"))

    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for key, raw in outputs.items():
            val: object = raw
            if isinstance(raw, str):
                trimmed = raw.strip()
                if (trimmed.startswith("{") and trimmed.endswith("}")) or (trimmed.startswith("[") and trimmed.endswith("]")):
                    try:
                        val = json.loads(trimmed)
                    except Exception:
                        val = raw
            if _is_file_obj(val):
                try:
                    fpath, fname = load_download_file(str(val["id"]), user)  # type: ignore[index]
                    _add_unique(zf, fname or f"{key}.bin", fpath.read_bytes())
                except AppError:
                    meta_summary[key] = f"文件已过期或不可用（{val.get('name') or val.get('id')}）"  # type: ignore[union-attr]
            elif isinstance(val, list) and val and all(_is_file_obj(x) for x in val):
                folder = "images" if "image" in key.lower() or "img" in key.lower() else key
                for idx, item in enumerate(val, 1):
                    try:
                        fpath, _ = load_download_file(str(item["id"]), user)
                        arc = f"{folder}/{_bundle_entry_name(item, idx)}"
                        _add_unique(zf, arc, fpath.read_bytes())
                    except AppError:
                        continue
            elif isinstance(val, str):
                is_md = any(tok in key.lower() for tok in ("markdown", "md"))
                if is_md or len(val) > 120 or "\n" in val:
                    ext = "md" if is_md else "txt"
                    _add_unique(zf, f"{key}.{ext}", val.encode("utf-8"))
                else:
                    meta_summary[key] = val
            else:
                meta_summary[key] = val

        if answer and not any(k.endswith(".md") for k in written_names):
            _add_unique(zf, "result.md", answer.encode("utf-8"))
        if meta_summary:
            _add_unique(zf, "summary.json", json.dumps(meta_summary, ensure_ascii=False, indent=2).encode("utf-8"))

    app_name = (app_row["name"] if app_row else "workflow").strip() or "workflow"
    safe_ascii = f"result-{run_id[:8]}.zip"
    utf8_name = quote(f"{app_name}_{run_id[:8]}.zip")
    return Response(
        content=buf.getvalue(),
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename=\"{safe_ascii}\"; filename*=UTF-8''{utf8_name}"},
    )


@router.get("/flow-exports/{export_id}")
def download_flow_export(export_id: str, user: User = Depends(current_user)) -> FileResponse:
    """导出文件下载：校验登录态与文件归属/应用编辑权限。"""
    path, meta = load_export_file(export_id, user)
    return FileResponse(path, media_type=meta["mimeType"], filename=meta["filename"])
