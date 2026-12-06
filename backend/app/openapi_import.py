"""从 OpenAPI 文档（JSON）批量生成 HTTP 工具草稿。

只做「预览」：把每个接口翻译成一个工具草稿返回给页面，用户勾选后再逐个保存，
所以这里不碰数据库，也不联网（文档由用户粘贴进来）。
"""

import json
import re

from .errors import AppError

METHODS = ("get", "post", "put", "patch", "delete")
MAX_OPERATIONS = 30
_TYPES = {"string": "string", "integer": "integer", "number": "number", "boolean": "boolean"}


def _safe_key(value: str) -> str:
    key = re.sub(r"[^a-z0-9_]+", "_", value.lower()).strip("_")
    key = key if key[:1].isalpha() else f"api_{key}"
    return key[:40] or "api_tool"


def _param(name: str, schema: dict, required: bool, description: str) -> dict | None:
    kind = _TYPES.get(str(schema.get("type") or "string"))
    if kind is None or not re.match(r"^[A-Za-z_][A-Za-z0-9_]{0,39}$", name):
        return None
    options = [str(item) for item in schema.get("enum") or []][:20]
    return {"name": name, "type": kind, "required": required, "description": description[:200], "enum": options}


def preview(spec: object) -> list[dict]:
    if isinstance(spec, str):
        try:
            spec = json.loads(spec)
        except json.JSONDecodeError as error:
            raise AppError("文档不是合法的 JSON（第一版只支持 JSON 格式的 OpenAPI 3）") from error
    if not isinstance(spec, dict) or not str(spec.get("openapi", "")).startswith("3"):
        raise AppError("这看起来不是 OpenAPI 3 文档")
    servers = spec.get("servers") or []
    base = str(servers[0].get("url", "")).rstrip("/") if servers and isinstance(servers[0], dict) else ""
    if not base.startswith(("http://", "https://")):
        raise AppError("文档里没有写 servers 地址，请先在文档里补上服务地址")
    drafts: list[dict] = []
    for path, operations in (spec.get("paths") or {}).items():
        for method in METHODS:
            operation = (operations or {}).get(method)
            if not isinstance(operation, dict):
                continue
            parameters: list[dict] = []
            for item in operation.get("parameters") or []:
                if item.get("in") in {"query", "path"}:
                    row = _param(item.get("name", ""), item.get("schema") or {}, bool(item.get("required")),
                                 str(item.get("description") or item.get("name") or ""))
                    if row:
                        parameters.append(row)
            body = ""
            media = ((operation.get("requestBody") or {}).get("content") or {}).get("application/json") or {}
            schema = media.get("schema") or {}
            if schema.get("type") == "object":
                required = set(schema.get("required") or [])
                fields = []
                for name, prop in (schema.get("properties") or {}).items():
                    row = _param(name, prop or {}, name in required, str((prop or {}).get("description") or name))
                    if row:
                        parameters.append(row)
                        fields.append(f'"{name}": "{{{{{name}}}}}"')
                body = "{" + ", ".join(fields) + "}" if fields else ""
            title = str(operation.get("summary") or operation.get("operationId") or f"{method.upper()} {path}")
            drafts.append(
                {
                    "name": title[:30],
                    "key": _safe_key(str(operation.get("operationId") or f"{method}_{path}")),
                    "description": str(operation.get("description") or operation.get("summary") or title)[:300],
                    "method": method.upper(),
                    "url": base + re.sub(r"\{([^}]+)\}", r"{{\1}}", path),
                    "body": body,
                    "parameters": parameters,
                    "sideEffect": method != "get",
                }
            )
            if len(drafts) >= MAX_OPERATIONS:
                return drafts
    if not drafts:
        raise AppError("文档里没有找到可以导入的接口")
    return drafts
