"""执行一次工具调用：内置工具直接跑代码，HTTP 工具按配置发请求。

返回统一的 ToolResult：
  ok       成没成功（参数不对、网络错、HTTP 非 2xx 都是失败，失败原因会交还给模型让它自己决定下一步）
  output   给模型看的文字（最长 3000 字）
  summary  给人看的一句话（过程条里显示）
  error    失败原因（中文）

安全约束：
  - 请求发出前过一遍防内网检查（ssrf.py）；
  - 密钥只在发请求时解密，放进请求头；日志和返回内容里出现的密钥值会被替换成 ***；
  - tool_calls 表只记成败和耗时，不记参数和返回内容。
"""

import json
import re
import time
from dataclasses import dataclass
from urllib.parse import quote, urlsplit

import httpx

from . import ssrf
from .errors import AppError, redact
from .store_tools import record_call, secret_value
from .tool_params import coerce_args
from .tool_registry import get_system_tool

MAX_OUTPUT = 3000
_PLACEHOLDER = re.compile(r"\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}")


@dataclass
class ToolResult:
    ok: bool
    output: str
    summary: str
    error: str = ""
    duration_ms: int = 0
    data: dict | None = None


def tool_parameters(tool: dict) -> list[dict]:
    """工具的参数表（内置工具来自代码，HTTP 工具来自配置）。"""
    config = tool["config"]
    if tool["kind"] == "system":
        system = get_system_tool(config.get("systemKey", ""))
        return system.parameters if system else []
    return config.get("parameters", [])


def needs_confirm_by_default(tool: dict) -> bool:
    config = tool["config"]
    if tool["kind"] == "system":
        system = get_system_tool(config.get("systemKey", ""))
        return bool(system and system.side_effect)
    return bool(config.get("sideEffect"))


def run_tool(tool: dict, args: object, *, app_id: str | None, user_id: str | None, actor: str,
             source: str = "agent", transport: httpx.BaseTransport | None = None,
             credential_id: str | None = None) -> ToolResult:
    """执行工具并记一条调用记录。永远不抛异常：失败也是一种结果。"""
    started = time.perf_counter()
    secrets_to_mask: list[str] = []
    try:
        clean = coerce_args(tool_parameters(tool), args)
        if tool["kind"] == "system":
            result = _run_system(tool, clean, actor)
        elif tool["kind"] == "github":
            from .github_tools import run_github_tool

            data, summary, used_secrets = run_github_tool(
                tool, clean, user_id=user_id, actor=actor, credential_id=credential_id
            )
            secrets_to_mask.extend(used_secrets)
            result = ToolResult(True, _clip(json.dumps(data, ensure_ascii=False)), summary, data=data)
        else:
            result, secret = _run_http(tool, clean, transport)
            if secret:
                secrets_to_mask.append(secret)
    except AppError as error:
        result = ToolResult(False, f"调用失败：{error.message}", error.message, error.message)
    except Exception as error:  # 工具里的任何意外都不能拖垮整个对话
        message = redact(str(error))
        result = ToolResult(False, f"调用失败：{message}", message, message)
    for secret in secrets_to_mask:
        if not secret:
            continue
        result.output = result.output.replace(secret, "***")
        result.error = result.error.replace(secret, "***")
        result.summary = result.summary.replace(secret, "***")
    result.duration_ms = int((time.perf_counter() - started) * 1000)
    record_call(tool["id"], app_id=app_id, user_id=user_id, source=source, ok=result.ok,
                duration_ms=result.duration_ms, error=result.error)
    return result


def _run_system(tool: dict, args: dict, actor: str) -> ToolResult:
    system = get_system_tool(tool["config"].get("systemKey", ""))
    if system is None:
        raise AppError("内置工具已不存在")
    data = system.run(args, actor)
    return ToolResult(True, _clip(json.dumps(data, ensure_ascii=False)), system.summarize(data))


def _clip(text: str) -> str:
    return text if len(text) <= MAX_OUTPUT else text[:MAX_OUTPUT] + "…（内容太长，已截断）"


def _fill_text(template: str, args: dict, *, encode) -> str:
    """把模板里的 {{参数}} 换成真实值（没传的参数换成空）。encode 决定怎么转义。"""
    return _PLACEHOLDER.sub(lambda match: encode(args.get(match.group(1))), template)


def _plain(value: object) -> str:
    if value is None:
        return ""
    return str(value).lower() if isinstance(value, bool) else str(value)


def _fill_body(template: str, args: dict) -> str:
    """请求体模板：整个字符串就是 "{{x}}" 时保留原来的类型（数字还是数字），
    嵌在别的文字里时按 JSON 字符串转义。"""
    whole = re.sub(
        r'"\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}"',
        lambda match: json.dumps(args.get(match.group(1)), ensure_ascii=False),
        template,
    )
    return _fill_text(whole, args, encode=lambda value: json.dumps(_plain(value), ensure_ascii=False)[1:-1])


def build_request(config: dict, args: dict) -> tuple[str, str, dict[str, str], bytes | None]:
    """按配置和参数拼出 (方法, 网址, 请求头, 请求体)。参数不能出现在网址的「协议+主机」部分。"""
    method = config["method"]
    template = config["url"]
    parts = urlsplit(template)
    if "{{" in f"{parts.scheme}://{parts.netloc}":
        raise AppError("网址的域名部分不能使用参数，参数只能放在路径或查询里")
    used = {match.group(1) for match in _PLACEHOLDER.finditer(template)}
    url = _fill_text(template, args, encode=lambda value: quote(_plain(value), safe=""))
    headers = {
        item["name"]: _fill_text(item["value"], args, encode=lambda value: _plain(value).replace("\n", " ").replace("\r", " "))
        for item in config.get("headers", [])
    }
    body: bytes | None = None
    body_template = config.get("body", "").strip()
    if body_template:
        used |= {match.group(1) for match in _PLACEHOLDER.finditer(body_template)}
        rendered = _fill_body(body_template, args)
        try:
            json.loads(rendered)
            headers.setdefault("Content-Type", "application/json")
        except json.JSONDecodeError:
            headers.setdefault("Content-Type", "text/plain; charset=utf-8")
        body = rendered.encode("utf-8")
    rest = {key: value for key, value in args.items() if key not in used}
    if rest and method in {"GET", "DELETE"}:
        query = "&".join(f"{quote(key, safe='')}={quote(_plain(value), safe='')}" for key, value in rest.items())
        url += ("&" if "?" in url else "?") + query
    elif rest and body is None:
        body = json.dumps(rest, ensure_ascii=False).encode("utf-8")
        headers.setdefault("Content-Type", "application/json")
    return method, url, headers, body


def _run_http(tool: dict, args: dict, transport: httpx.BaseTransport | None) -> tuple[ToolResult, str | None]:
    config = tool["config"]
    method, url, headers, body = build_request(config, args)
    secret: str | None = None
    auth = config.get("auth") or {}
    if auth.get("type") in {"bearer", "header"}:
        secret = secret_value(auth["secretId"])
        if auth["type"] == "bearer":
            headers["Authorization"] = f"Bearer {secret}"
        else:
            headers[auth.get("headerName") or "X-API-Key"] = secret
    retries = int(config.get("retries", 0))
    timeout = float(config.get("timeoutSec", 10))
    last_error = ""
    for attempt in range(retries + 1):
        try:
            reply = ssrf.safe_request(method, url, headers=headers, body=body, timeout=timeout, transport=transport)
        except httpx.TimeoutException:
            last_error = f"请求超时（{int(timeout)} 秒）"
        except httpx.TransportError as error:
            last_error = f"网络错误：{redact(type(error).__name__ + ' ' + str(error))}"
        else:
            if reply.status in {502, 503, 504} and method == "GET" and attempt < retries:
                last_error = f"服务返回 {reply.status}"
                continue
            ok = 200 <= reply.status < 300
            text = _clip(reply.text.strip() or "（空响应）")
            if ok:
                return ToolResult(True, text, f"HTTP {reply.status} · {len(reply.text)} 字"), secret
            message = f"HTTP {reply.status}"
            return ToolResult(False, f"调用失败：{message}。返回内容：{text}", message, message), secret
    return ToolResult(False, f"调用失败：{last_error}", last_error, last_error), secret
