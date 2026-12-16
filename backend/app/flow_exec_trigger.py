"""定时和 Webhook 的执行。

这两个节点都不去等、也不去听端口。平台已经把这一次触发放进运行状态，节点只按配置把值交出去。
"""

import json
from collections.abc import Iterator
from datetime import datetime

from .errors import AppError
from .flow_exec_common import ExecContext, NodeResult, clip


def run_schedule(ctx: ExecContext, node: dict) -> Iterator[dict]:
    moment = ctx.state.get("triggerAt") or datetime.now().astimezone().isoformat(timespec="seconds")
    return NodeResult({"触发时间": moment}, detail=moment, output=moment)
    yield


def run_webhook(ctx: ExecContext, node: dict) -> Iterator[dict]:
    payload = ctx.state.get("webhook") or {}
    outputs = _webhook_outputs(node["config"], payload)
    detail = f"{payload.get('method') or '请求'} · {len(outputs) - 1} 个字段"
    return NodeResult(outputs, detail=detail, output=clip(outputs.get("原始请求", "")))
    yield


def _webhook_outputs(config: dict, payload: dict) -> dict[str, str]:
    headers = {str(key).lower(): value for key, value in (payload.get("headers") or {}).items()}
    query = payload.get("query") or {}
    body = payload.get("body")
    outputs: dict[str, str] = {}
    for item in config.get("headers") or []:
        outputs[item["name"]] = _required(item, _cell(headers.get(item["name"].lower())))
    for item in config.get("params") or []:
        outputs[item["name"]] = _required(item, _cell(query.get(item["name"])))
    for item in config.get("body") or []:
        if config.get("contentType") == "text/plain":
            value = body if isinstance(body, str) else ""
        elif isinstance(body, dict):
            value = body.get(item["name"])
        else:
            value = None
        outputs[item["name"]] = _required(item, _cell(value))
    raw = {"method": payload.get("method") or "", "query": query, "headers": headers, "body": body}
    outputs["原始请求"] = json.dumps(raw, ensure_ascii=False)[:100000]
    return outputs


def _required(item: dict, value: str) -> str:
    if item.get("required") and not value:
        raise AppError(f"请提供「{item['name']}」")
    return value


def _cell(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return "、".join(_cell(item) for item in value)
    return json.dumps(value, ensure_ascii=False)
