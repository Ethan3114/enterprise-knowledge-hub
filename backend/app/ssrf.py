"""HTTP 工具的「防内网」保护（SSRF）。

SSRF 的意思是：有人把工具的网址配成内网地址（比如 http://127.0.0.1:8000/api/users、
云服务器的 http://169.254.169.254/ 元数据地址），让「服务器替他去访问」，从而偷看内网里的东西。

这里的做法：
  1. 只允许 http / https，网址里不能带「用户名:密码@」。
  2. 解析出主机名对应的所有 IP，只要有一个是内网 / 本机 / 链路本地 / 保留地址，就拒绝。
  3. 真正发请求时直接连「已经检查过的 IP」（再用原主机名做 Host 和 HTTPS 证书校验），
     这样别人没法在「检查」和「连接」之间把域名偷偷改指到内网（DNS 重绑定）。
  4. 重定向不自动跟随，每一跳都重新检查；跨站重定向不带自定义请求头（防止把密钥带给别人）。
  5. 白名单：确实要访问内网系统时，由部署的人设置环境变量 HUB_TOOL_ALLOW_HOSTS
     （逗号分隔，写主机名、IP 或「主机:端口」），页面里改不了，开发者也绕不过去。
"""

import ipaddress
import os
import socket
from dataclasses import dataclass
from urllib.parse import urlsplit, urlunsplit

import httpx

from .errors import AppError

ALLOW_ENV = "HUB_TOOL_ALLOW_HOSTS"
MAX_REDIRECTS = 3
MAX_BODY_BYTES = 512 * 1024


def allow_list() -> set[str]:
    """白名单：全部转成小写。条目可以是「主机」或「主机:端口」。"""
    raw = os.environ.get(ALLOW_ENV, "")
    return {item.strip().lower() for item in raw.split(",") if item.strip()}


def _allowed(host: str, port: int) -> bool:
    allow = allow_list()
    return host.lower() in allow or f"{host.lower()}:{port}" in allow


def resolve_host(host: str, port: int) -> list[str]:
    """把主机名解析成 IP 列表（测试里会替换成假的，不真的联网）。"""
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except socket.gaierror as error:
        raise AppError(f"无法解析域名 {host}，请检查网址是否写对") from error
    return list(dict.fromkeys(info[4][0] for info in infos))


def is_public_ip(value: str) -> bool:
    """是不是公网地址。内网、回环、链路本地、运营商共享（100.64/10）、保留段、组播都不是。"""
    ip = ipaddress.ip_address(value.split("%")[0])
    if ip.version == 6 and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    return ip.is_global and not ip.is_multicast


def check_static(url: str) -> None:
    """保存工具时的快速检查（不联网）：协议、账号密码、域名里不能有参数，本机和内网 IP 直接拒绝。
    域名指向哪里要到真正调用时才解析检查，因为那时才是真实情况。"""
    parts = urlsplit(url.replace("{{", "x").replace("}}", "x").strip())
    if parts.scheme not in {"http", "https"}:
        raise AppError("工具网址只支持 http 或 https 开头")
    if parts.username or parts.password:
        raise AppError("网址里不要写账号密码，请用「鉴权」里的密钥")
    host = (parts.hostname or "").lower()
    if not host:
        raise AppError("网址里缺少主机名")
    try:
        port = parts.port or (443 if parts.scheme == "https" else 80)
    except ValueError as error:
        raise AppError("网址里的端口不对") from error
    if "{{" in urlsplit(url.strip()).netloc:
        raise AppError("网址的域名部分不能使用参数，参数只能放在路径或查询里")
    literal = None
    try:
        literal = ipaddress.ip_address(host)
    except ValueError:
        pass
    local_name = host == "localhost" or host.endswith((".localhost", ".local", ".internal"))
    if (local_name or (literal is not None and not is_public_ip(host))) and not _allowed(host, port):
        raise AppError(
            f"为了安全，工具不能访问内网或本机地址（{host}）。"
            f"确实需要的话，请管理员把 {host}:{port} 加到环境变量 {ALLOW_ENV} 白名单里。"
        )


@dataclass
class Target:
    """检查通过的请求目标：原始网址、要连的 IP、主机名和端口。"""

    url: str
    scheme: str
    host: str
    port: int
    ip: str


def check_url(url: str) -> Target:
    """检查网址能不能访问；通过就返回要连的目标，不通过抛出中文错误。"""
    parts = urlsplit(url.strip())
    if parts.scheme not in {"http", "https"}:
        raise AppError("工具网址只支持 http 或 https 开头")
    if parts.username or parts.password:
        raise AppError("网址里不要写账号密码，请用「鉴权」里的密钥")
    host = parts.hostname
    if not host:
        raise AppError("网址里缺少主机名")
    try:
        port = parts.port or (443 if parts.scheme == "https" else 80)
    except ValueError as error:
        raise AppError("网址里的端口不对") from error
    ips = resolve_host(host, port)
    if not ips:
        raise AppError(f"无法解析域名 {host}")
    if not _allowed(host, port):
        blocked = [ip for ip in ips if not is_public_ip(ip)]
        if blocked:
            raise AppError(
                f"为了安全，工具不能访问内网或本机地址（{host} → {blocked[0]}）。"
                f"确实需要的话，请管理员把 {host}:{port} 加到环境变量 {ALLOW_ENV} 白名单里。"
            )
    return Target(url=url.strip(), scheme=parts.scheme, host=host, port=port, ip=ips[0])


@dataclass
class HttpReply:
    status: int
    text: str
    truncated: bool
    final_url: str


def _pinned(target: Target) -> tuple[str, dict]:
    """把网址里的主机名换成已检查的 IP；HTTPS 仍按原主机名校验证书。"""
    parts = urlsplit(target.url)
    ip = f"[{target.ip}]" if ":" in target.ip else target.ip
    default_port = 443 if target.scheme == "https" else 80
    netloc = ip if target.port == default_port and parts.port is None else f"{ip}:{target.port}"
    url = urlunsplit((parts.scheme, netloc, parts.path or "/", parts.query, ""))
    extensions = {"sni_hostname": target.host} if target.scheme == "https" else {}
    return url, extensions


def safe_request(
    method: str,
    url: str,
    *,
    headers: dict[str, str],
    body: bytes | None,
    timeout: float,
    transport: httpx.BaseTransport | None = None,
) -> HttpReply:
    """发一次 HTTP 请求（带防内网检查、重定向逐跳检查、响应大小上限）。"""
    current_url, current_method, current_body = url, method.upper(), body
    first_host = urlsplit(url).hostname
    for _hop in range(MAX_REDIRECTS + 1):
        target = check_url(current_url)
        pinned_url, extensions = _pinned(target)
        send_headers = dict(headers) if target.host == first_host else {}
        send_headers["Host"] = target.host if target.port in {80, 443} else f"{target.host}:{target.port}"
        with httpx.Client(transport=transport, timeout=timeout, follow_redirects=False) as client:
            with client.stream(
                current_method, pinned_url, headers=send_headers, content=current_body, extensions=extensions
            ) as response:
                if response.status_code in {301, 302, 303, 307, 308} and response.headers.get("location"):
                    location = response.headers["location"]
                    current_url = str(httpx.URL(current_url).join(location))
                    if response.status_code in {301, 302, 303} and current_method != "GET":
                        current_method, current_body = "GET", None
                    continue
                chunks: list[bytes] = []
                total = 0
                truncated = False
                for chunk in response.iter_bytes():
                    total += len(chunk)
                    if total > MAX_BODY_BYTES:
                        chunks.append(chunk[: max(0, MAX_BODY_BYTES - (total - len(chunk)))])
                        truncated = True
                        break
                    chunks.append(chunk)
                text = b"".join(chunks).decode(response.encoding or "utf-8", errors="replace")
                return HttpReply(response.status_code, text, truncated, current_url)
    raise AppError("网址重定向次数太多")
