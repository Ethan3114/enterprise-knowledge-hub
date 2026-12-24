"""原生应用 DSL 与应用包的 HTTP 接口。

复用现有登录态与角色/资源级权限校验（APP_EDIT_ROLES），禁止绕过接口直接写库：
  GET  /api/dsl/schema                  查询所有节点 JSON Schema、必填项、默认值、出口与变量写法
  GET  /api/dsl/schema/{node_type}      查询单个节点的 Schema 与示例
  POST /api/dsl/node-inspect            按实际配置动态计算节点的可用出口与输出字段
  GET  /api/dsl/resources               查询当前用户可用的模型、知识库、工具和已发布子应用
  POST /api/dsl/validate                校验 YAML 文本或上传的 YAML/ZIP 文件
  POST /api/dsl/preview                 导入前预检：摘要、资源绑定、布局、并发检查与变更差异
  POST /api/dsl/import                  事务导入为新建未发布草稿，或带并发校验更新目标草稿
  GET  /api/apps/{app_id}/export        导出 Chatflow / Workflow 为 app.yaml 或 ZIP 应用包
"""

from __future__ import annotations

import base64
import json
from urllib.parse import quote

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field

from . import access
from .auth import User, require_role
from .dsl_package import MAX_ZIP_BYTES
from .dsl_resources import list_accessible_resources
from .dsl_schema import inspect_node_spec, node_catalog_schema
from .dsl_service import commit_import, evaluate_dsl, export_app_dsl, preview_import
from .errors import AppError

router = APIRouter(prefix="/api")
EDITORS = access.APP_EDIT_ROLES


class NodeInspectIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    type: str
    config: dict = Field(default_factory=dict)


async def _parse_dsl_request(request: Request) -> dict:
    """兼容 application/json（yaml 或 packageBase64）与 multipart/form-data（file 上传）。"""
    content_type = (request.headers.get("content-type") or "").lower()
    if "multipart/form-data" in content_type:
        form = await request.form()
        upload = form.get("file")
        yaml_text = str(form.get("yaml") or "") or None
        package_bytes: bytes | None = None
        if upload is not None and hasattr(upload, "read"):
            raw = await upload.read(MAX_ZIP_BYTES + 1)
            if len(raw) > MAX_ZIP_BYTES:
                raise AppError("上传文件超过大小上限", 413)
            filename = (getattr(upload, "filename", "") or "").lower()
            if filename.endswith(".zip") or raw[:2] == b"PK":
                package_bytes = raw
            else:
                try:
                    yaml_text = raw.decode("utf-8")
                except UnicodeDecodeError as error:
                    raise AppError("YAML 文件必须是 UTF-8 编码", 400) from error
        bindings_raw = form.get("bindings")
        bindings = json.loads(str(bindings_raw)) if bindings_raw else None
        auto_layout_raw = str(form.get("autoLayout") if form.get("autoLayout") is not None else "true").lower()
        return {
            "yaml_text": yaml_text,
            "package_bytes": package_bytes,
            "target_app_id": str(form.get("targetAppId") or "").strip() or None,
            "expected_fingerprint": str(form.get("expectedFingerprint") or "").strip() or None,
            "expected_saved_at": str(form.get("expectedSavedAt") or "").strip() or None,
            "bindings": bindings,
            "apply_auto_layout": auto_layout_raw not in ("false", "0", "no"),
        }

    try:
        body = await request.json()
    except Exception as error:  # noqa: BLE001
        raise AppError("请求正文必须是合法 JSON 或 multipart 表单", 400) from error
    if not isinstance(body, dict):
        raise AppError("请求正文必须是 JSON 对象", 400)
    package_bytes = None
    if body.get("packageBase64"):
        try:
            package_bytes = base64.b64decode(str(body["packageBase64"]), validate=True)
        except Exception as error:  # noqa: BLE001
            raise AppError("packageBase64 不是有效的 Base64 数据", 400) from error
    return {
        "yaml_text": body.get("yaml"),
        "package_bytes": package_bytes,
        "target_app_id": str(body.get("targetAppId") or "").strip() or None,
        "expected_fingerprint": str(body.get("expectedFingerprint") or "").strip() or None,
        "expected_saved_at": str(body.get("expectedSavedAt") or "").strip() or None,
        "bindings": body.get("bindings"),
        "apply_auto_layout": bool(body.get("autoLayout", True)),
    }


@router.get("/dsl/schema")
def read_dsl_schema(_user: User = Depends(require_role(*EDITORS))) -> dict:
    return node_catalog_schema()


@router.get("/dsl/schema/{node_type}")
def read_node_schema(node_type: str, _user: User = Depends(require_role(*EDITORS))) -> dict:
    return inspect_node_spec(node_type)


@router.post("/dsl/node-inspect")
def inspect_node(payload: NodeInspectIn, _user: User = Depends(require_role(*EDITORS))) -> dict:
    return inspect_node_spec(payload.type, payload.config)


@router.get("/dsl/resources")
def read_dsl_resources(user: User = Depends(require_role(*EDITORS))) -> dict:
    return list_accessible_resources(user)


@router.post("/dsl/validate")
async def validate_dsl_endpoint(request: Request, user: User = Depends(require_role(*EDITORS))) -> dict:
    parsed = await _parse_dsl_request(request)
    res = evaluate_dsl(
        yaml_text=parsed["yaml_text"],
        package_bytes=parsed["package_bytes"],
        user=user,
        target_app_id=parsed["target_app_id"],
        bindings=parsed["bindings"],
        apply_auto_layout=parsed["apply_auto_layout"],
    )
    return {
        "ok": res["ok"],
        "sourceKind": res["sourceKind"],
        "app": res["app"],
        "bindings": res["bindings"],
        "layout": res["layout"],
        "diagnostics": res["diagnostics"],
        "candidateFingerprint": res.get("candidateFingerprint"),
        "assets": res.get("assets", []),
    }


@router.post("/dsl/preview")
async def preview_dsl_endpoint(request: Request, user: User = Depends(require_role(*EDITORS))) -> dict:
    parsed = await _parse_dsl_request(request)
    return preview_import(
        yaml_text=parsed["yaml_text"],
        package_bytes=parsed["package_bytes"],
        user=user,
        target_app_id=parsed["target_app_id"],
        expected_fingerprint=parsed["expected_fingerprint"],
        expected_saved_at=parsed["expected_saved_at"],
        bindings=parsed["bindings"],
        apply_auto_layout=parsed["apply_auto_layout"],
    )


@router.post("/dsl/import")
async def import_dsl_endpoint(request: Request, user: User = Depends(require_role(*EDITORS))):
    parsed = await _parse_dsl_request(request)
    res = commit_import(
        yaml_text=parsed["yaml_text"],
        package_bytes=parsed["package_bytes"],
        user=user,
        target_app_id=parsed["target_app_id"],
        expected_fingerprint=parsed["expected_fingerprint"],
        expected_saved_at=parsed["expected_saved_at"],
        bindings=parsed["bindings"],
        apply_auto_layout=parsed["apply_auto_layout"],
    )
    status_code = int(res.pop("statusCode", 200))
    return JSONResponse(content=res, status_code=status_code)


@router.get("/apps/{app_id}/export")
def export_app_endpoint(
    app_id: str,
    format: str = Query(default="yaml"),
    user: User = Depends(require_role(*EDITORS)),
) -> Response:
    content, media_type, filename = export_app_dsl(app_id, user, export_format=format)
    encoded_name = quote(filename)
    headers = {
        "Content-Disposition": f"attachment; filename=\"app.{format}\"; filename*=UTF-8''{encoded_name}",
        "X-Export-Filename": encoded_name,
    }
    return Response(content=content, media_type=media_type, headers=headers)
