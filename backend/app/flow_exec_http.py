"""HTTP 请求节点：按写好的地址调用外部接口，把状态码和正文交给后面的节点。

只允许 http 和 https。本机、内网和云主机的元数据地址拒绝，避免流程去探服务器自己。
"""

from __future__ import annotations

import ipaddress
from collections.abc import Iterator
from urllib.parse import urlparse

import httpx

from .errors import AppError
from .flow_exec_common import ExecContext, NodeResult, clip

BODY_MAX = 200_000
BLOCKED_HOSTS = {"localhost", "metadata.google.internal"}


def run_http(ctx: ExecContext, node: dict) -> Iterator[dict]:
    config = node["config"]
    url = ctx.pool.render(config["url"]).strip()
    _check_url(url)
    headers = _headers(ctx.pool.render(config["headers"]))
    body = ctx.pool.render(config["body"])
    method = config["method"].upper()
    timeout = config["timeout"]
    try:
        with httpx.Client(timeout=timeout, follow_redirects=False) as client:
            response = client.request(method, url, headers=headers, content=body.encode("utf-8") if body else None)
    except httpx.HTTPError as error:
        raise AppError("请求外部接口失败，请检查地址或稍后重试") from error
    text = response.text[:BODY_MAX]
    outputs = {"状态码": str(response.status_code), "响应正文": text}
    detail = f"{method} {response.status_code}"
    return NodeResult(outputs, detail=detail, output=clip(text) or detail)
    yield


def _headers(text: str) -> dict[str, str]:
    headers: dict[str, str] = {}
    for line in text.splitlines():
        if not line.strip():
            continue
        if ":" not in line:
            raise AppError("请求头要写成「名称: 值」，一行一个")
        name, value = line.split(":", 1)
        name, value = name.strip(), value.strip()
        if not name or "\n" in value or "\r" in value:
            raise AppError("请求头的名称或值不对")
        headers[name] = value
    return headers


def _check_url(url: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise AppError("请求地址只支持 http 或 https")
    host = parsed.hostname.lower().rstrip(".")
    if host in BLOCKED_HOSTS or host.endswith(".local") or host.endswith(".internal"):
        raise AppError("请求地址不能指向本机或内网")
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        return
    if (
        address.is_private or address.is_loopback or address.is_link_local
        or address.is_reserved or address.is_multicast or address.is_unspecified
    ):
        raise AppError("请求地址不能指向本机或内网")
