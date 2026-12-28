"""工具库和密钥库的数据读写。

这个文件只管数据库，不判断「谁能做」，权限判断在 routes_tools.py。
密钥的值用 secret_box 加密后才写库，读出来也只在真正发请求的那一刻解密，接口和日志都拿不到明文。
"""

import json
import re
import sqlite3
import uuid
from datetime import datetime, timedelta

from . import secret_box
from .db import transaction
from .errors import AppError
from .store import new_id, now
from .tool_params import clean_parameters
from .tool_registry import SYSTEM_TOOLS, get_system_tool

# 给模型用的调用名：英文小写开头，字母数字下划线。这几个名字被引擎自己占用。
KEY_PATTERN = re.compile(r"^[a-z][a-z0-9_]{1,39}$")
RESERVED_KEYS = {"knowledge_search", "handoff"}
METHODS = {"GET", "POST", "PUT", "PATCH", "DELETE"}
AUTH_TYPES = {"none", "bearer", "header"}
HEADER_NAME = re.compile(r"^[A-Za-z0-9-]{1,40}$")


# ---------- 密钥库 ----------


def secret_out(row, used_by: list[str] | None = None) -> dict:
    """密钥给页面看的样子：没有值，只有名字、备注和被哪些工具用着。"""
    return {
        "id": row["id"],
        "name": row["name"],
        "note": row["note"],
        "createdByName": row["created_by_name"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
        "usedBy": used_by or [],
        # tool：工具鉴权用的；provider：模型服务商的 API Key（自动管理，只给模型调用用）
        "purpose": row["purpose"] if "purpose" in row.keys() else "tool",
    }


def _secret_users(connection) -> dict[str, list[str]]:
    """每个密钥被哪些工具、哪些模型服务商引用。"""
    usage: dict[str, list[str]] = {}
    for row in connection.execute("SELECT name, secret_id FROM providers WHERE secret_id IS NOT NULL"):
        usage.setdefault(row["secret_id"], []).append(f"模型服务商「{row['name']}」")
    for row in connection.execute("SELECT name, config FROM tools WHERE kind IN ('http', 'github')"):
        cfg = json.loads(row["config"])
        secret_id = (cfg.get("auth") or {}).get("secretId")
        if secret_id:
            usage.setdefault(secret_id, []).append(row["name"])
        for sid in (cfg.get("secretBindings") or {}).values():
            if sid:
                usage.setdefault(sid, []).append(row["name"])
        gh_sid = cfg.get("githubSecretId")
        if gh_sid:
            usage.setdefault(gh_sid, []).append(row["name"])
    return usage


def list_secrets() -> list[dict]:
    with transaction() as connection:
        usage = _secret_users(connection)
        rows = connection.execute("SELECT * FROM secrets ORDER BY created_at, rowid").fetchall()
    return [secret_out(row, usage.get(row["id"])) for row in rows]


def _clean_secret_name(value: str) -> str:
    name = value.strip()
    if not name or len(name) > 40:
        raise AppError("密钥名称需要在 1 到 40 个字符之间")
    return name


def create_secret(name: str, value: str, note: str, created_by: str | None, created_by_name: str) -> dict:
    value = value.strip()
    if not value:
        raise AppError("请填写密钥的值")
    if len(value) > 2000:
        raise AppError("密钥的值太长了")
    secret_id = new_id()
    try:
        with transaction() as connection:
            connection.execute(
                """
                INSERT INTO secrets(id, name, value, note, created_by, created_by_name, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (secret_id, _clean_secret_name(name), secret_box.encrypt(value), note.strip()[:100], created_by,
                 created_by_name, now(), now()),
            )
    except sqlite3.IntegrityError as error:
        raise AppError("已经有同名的密钥", 409) from error
    return get_secret(secret_id)  # type: ignore[return-value]


def get_secret(secret_id: str) -> dict | None:
    with transaction() as connection:
        row = connection.execute("SELECT * FROM secrets WHERE id = ?", (secret_id,)).fetchone()
        usage = _secret_users(connection) if row else {}
    return secret_out(row, usage.get(secret_id)) if row else None


def update_secret(secret_id: str, *, value: str | None, note: str | None) -> dict:
    """换新值（轮换密钥）或改备注。名称不能改，因为工具是按编号引用的，改名没有意义。"""
    with transaction() as connection:
        row = connection.execute("SELECT * FROM secrets WHERE id = ?", (secret_id,)).fetchone()
        if row is None:
            raise AppError("密钥不存在", 404)
        new_value = row["value"]
        if value is not None and value.strip():
            new_value = secret_box.encrypt(value.strip())
        connection.execute(
            "UPDATE secrets SET value = ?, note = ?, updated_at = ? WHERE id = ?",
            (new_value, (note if note is not None else row["note"]).strip()[:100], now(), secret_id),
        )
    return get_secret(secret_id)  # type: ignore[return-value]


def delete_secret(secret_id: str) -> str:
    """删除密钥；还有工具在用就拒绝（免得工具悄悄失效）。返回被删密钥的名字。"""
    with transaction() as connection:
        row = connection.execute("SELECT name FROM secrets WHERE id = ?", (secret_id,)).fetchone()
        if row is None:
            raise AppError("密钥不存在", 404)
        users = _secret_users(connection).get(secret_id)
        if users:
            raise AppError(f"这个密钥还被「{'、'.join(users)}」使用，请先改掉它们（服务商的密钥随服务商一起删除）", 409)
        connection.execute("DELETE FROM secrets WHERE id = ?", (secret_id,))
    return row["name"]


def secret_value(secret_id: str) -> str:
    """取出密钥明文。只有真正发请求时才会调用，结果不能写日志、不能返回给页面。"""
    with transaction() as connection:
        row = connection.execute("SELECT value, purpose FROM secrets WHERE id = ?", (secret_id,)).fetchone()
    if row is None:
        raise AppError("工具使用的密钥已被删除，请重新选择")
    if row["purpose"] != "tool":
        raise AppError("模型服务商的密钥只能用于调用模型，不能给工具做鉴权")
    return secret_box.decrypt(row["value"])


# ---------- 工具库 ----------


def _http_config(raw: dict) -> dict:
    """检查并整理 HTTP 工具的配置。网址是否安全（防内网）在 routes_tools 里另外检查。"""
    method = str(raw.get("method") or "GET").upper()
    if method not in METHODS:
        raise AppError("请求方法不支持")
    url = str(raw.get("url") or "").strip()
    if not url.lower().startswith(("http://", "https://")):
        raise AppError("请填写以 http:// 或 https:// 开头的网址")
    if len(url) > 500:
        raise AppError("网址太长了")
    headers = []
    for item in raw.get("headers") or []:
        name = str(item.get("name") or "").strip()
        if not name:
            continue
        if not HEADER_NAME.match(name):
            raise AppError(f"请求头名称「{name}」不合法")
        if name.lower() in {"host", "content-length", "authorization"}:
            raise AppError(f"请求头「{name}」由系统管理，鉴权请使用下面的「鉴权方式」")
        headers.append({"name": name, "value": str(item.get("value") or "").replace("\n", " ")[:300]})
    auth = raw.get("auth") or {}
    auth_type = str(auth.get("type") or "none")
    if auth_type not in AUTH_TYPES:
        raise AppError("鉴权方式不支持")
    secret_id = auth.get("secretId") or None
    header_name = str(auth.get("headerName") or "X-API-Key").strip()
    if auth_type != "none":
        chosen = get_secret(secret_id) if secret_id else None
        if chosen is None:
            raise AppError("请选择鉴权要用的密钥")
        if chosen["purpose"] != "tool":
            raise AppError("模型服务商的密钥只能用于调用模型，不能给工具做鉴权，请换一个密钥")
        if auth_type == "header" and not HEADER_NAME.match(header_name):
            raise AppError("鉴权的请求头名称不合法")
    else:
        secret_id = None
    timeout = raw.get("timeoutSec", 10)
    retries = raw.get("retries", 0)
    if not isinstance(timeout, (int, float)) or not 1 <= timeout <= 30:
        raise AppError("超时时间要在 1 到 30 秒之间")
    if not isinstance(retries, int) or not 0 <= retries <= 2:
        raise AppError("失败重试最多 2 次")
    body = str(raw.get("body") or "")
    if len(body) > 4000:
        raise AppError("请求体模板太长了")
    return {
        "method": method,
        "url": url,
        "headers": headers,
        "body": body,
        "auth": {"type": auth_type, "headerName": header_name, "secretId": secret_id},
        "parameters": clean_parameters(raw.get("parameters")),
        "timeoutSec": timeout,
        "retries": retries,
        "sideEffect": bool(raw.get("sideEffect", method != "GET")),
    }


def clean_http_tool(payload: dict, *, existing_key: str | None = None) -> dict:
    """页面提交的 HTTP 工具 → 可以直接存库的字段（名称、调用名、说明、配置）。"""
    name = str(payload.get("name") or "").strip()
    if not name or len(name) > 30:
        raise AppError("工具名称需要在 1 到 30 个字符之间")
    description = str(payload.get("description") or "").strip()
    if not description or len(description) > 300:
        raise AppError("请用一两句话写清楚工具的作用（模型靠它判断什么时候调用），最多 300 字")
    key = str(payload.get("key") or "").strip() or existing_key or f"http_{uuid.uuid4().hex[:6]}"
    if not KEY_PATTERN.match(key):
        raise AppError("调用名只能用小写英文字母、数字和下划线，并以字母开头（至少 2 位）")
    if key in RESERVED_KEYS or (get_system_tool(key) is not None and key != existing_key):
        raise AppError(f"调用名「{key}」已被系统占用")
    return {"name": name, "key": key, "description": description, "config": _http_config(payload)}


def tool_out(row, ctx: dict) -> dict:
    """数据库一行 → 页面用的字典。HTTP/GitHub 工具的鉴权只带出密钥的名字，不带值。"""
    config = json.loads(row["config"])
    system = get_system_tool(config.get("systemKey", "")) if row["kind"] == "system" else None
    source_meta: dict | None = None
    outputs: list[dict] = []
    category = ""
    if system:
        parameters, side_effect = system.parameters, system.side_effect
        public_config: dict = {}
    elif row["kind"] == "github":
        parameters = config.get("parameters", [])
        outputs = config.get("outputs", [])
        side_effect = bool(config.get("sideEffect"))
        category = str(config.get("category") or "业务工具")
        source_meta = config.get("source") or {}
        bindings = config.get("secretBindings") or {}
        public_config = {
            "category": category,
            "entrypoint": config.get("entrypoint", "run.py"),
            "secrets": config.get("secrets", []),
            "secretBindings": {k: {"secretId": v, "secretName": ctx["secrets"].get(v, "")} for k, v in bindings.items()},
            "githubSecretId": config.get("githubSecretId") or None,
            "githubSecretName": ctx["secrets"].get(config.get("githubSecretId") or "", ""),
        }
    else:
        parameters, side_effect = config.get("parameters", []), bool(config.get("sideEffect"))
        auth = config.get("auth") or {}
        public_config = {
            "method": config["method"],
            "url": config["url"],
            "headers": config.get("headers", []),
            "body": config.get("body", ""),
            "authType": auth.get("type", "none"),
            "authHeader": auth.get("headerName", "X-API-Key"),
            "secretId": auth.get("secretId"),
            "secretName": ctx["secrets"].get(auth.get("secretId") or "", ""),
            "timeoutSec": config.get("timeoutSec", 10),
            "retries": config.get("retries", 0),
        }
    stat = ctx["stats"].get(row["id"], {"total": 0, "ok": 0, "ms": 0})
    return {
        "id": row["id"],
        "key": row["key"],
        "name": row["name"],
        "kind": row["kind"],
        "category": category,
        "description": row["description"],
        "enabled": bool(row["enabled"]),
        "builtin": bool(row["builtin"]),
        "ownerId": row["owner_id"],
        "ownerName": ctx["users"].get(row["owner_id"] or "", "系统" if row["builtin"] else ""),
        "parameters": parameters,
        "outputs": outputs,
        "source": source_meta,
        "sideEffect": side_effect,
        "config": public_config,
        "stats": {
            "calls7d": stat["total"],
            "successRate": round(stat["ok"] / stat["total"], 3) if stat["total"] else None,
            "avgMs": int(stat["ms"] / stat["total"]) if stat["total"] else None,
            "usedByApps": len(ctx["usage"].get(row["id"], [])),
        },
        "usedByAppNames": ctx["usage"].get(row["id"], []),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def _app_usage(connection) -> dict[str, list[str]]:
    """每个工具被哪些应用用着（看草稿和线上版本两处）。"""
    usage: dict[str, list[str]] = {}
    sources = connection.execute(
        """
        SELECT apps.id, apps.name, apps.type, apps.draft_config, live.config AS live_config
        FROM apps LEFT JOIN app_versions live ON live.id = apps.live_version_id
        WHERE apps.type IN ('agent', 'chatflow', 'workflow')
        """
    ).fetchall()
    for row in sources:
        used: set[str] = set()
        for raw in (row["draft_config"], row["live_config"]):
            if not raw:
                continue
            parsed = json.loads(raw)
            for item in (parsed.get("agent") or {}).get("tools", []):
                if item.get("toolId"):
                    used.add(item["toolId"])
            for node in (parsed.get("flow") or {}).get("nodes", []):
                nc = node.get("config") or {}
                if node.get("type") == "tool" and nc.get("toolId"):
                    used.add(nc["toolId"])
                if node.get("type") == "agent":
                    for tid in nc.get("toolIds") or []:
                        if tid:
                            used.add(tid)
        for tool_id in used:
            usage.setdefault(tool_id, []).append(row["name"])
    return usage


def _context(connection) -> dict:
    since = (datetime.now().astimezone() - timedelta(days=7)).isoformat(timespec="seconds")
    stats = {
        row["tool_id"]: {"total": row["total"], "ok": row["ok"], "ms": row["ms"]}
        for row in connection.execute(
            """
            SELECT tool_id, COUNT(*) AS total, SUM(ok) AS ok, SUM(duration_ms) AS ms
            FROM tool_calls WHERE created_at >= ? AND source = 'agent' GROUP BY tool_id
            """,
            (since,),
        )
    }
    return {
        "users": {row["id"]: row["name"] for row in connection.execute("SELECT id, name FROM users")},
        "secrets": {row["id"]: row["name"] for row in connection.execute("SELECT id, name FROM secrets")},
        "stats": stats,
        "usage": _app_usage(connection),
    }


def list_tools() -> list[dict]:
    with transaction() as connection:
        rows = connection.execute("SELECT * FROM tools ORDER BY builtin DESC, created_at, rowid").fetchall()
        ctx = _context(connection)
    return [tool_out(row, ctx) for row in rows]


def get_tool(tool_id: str) -> dict | None:
    with transaction() as connection:
        row = connection.execute("SELECT * FROM tools WHERE id = ?", (tool_id,)).fetchone()
        ctx = _context(connection) if row else {}
    return tool_out(row, ctx) if row else None


def get_tool_row(tool_id: str):
    with transaction() as connection:
        return connection.execute("SELECT * FROM tools WHERE id = ?", (tool_id,)).fetchone()


def get_tool_by_key(key: str) -> dict | None:
    with transaction() as connection:
        row = connection.execute("SELECT id FROM tools WHERE key = ?", (key,)).fetchone()
    return {"id": row["id"]} if row else None


def tools_by_ids(tool_ids: list[str]) -> dict[str, dict]:
    """运行时用：按编号取一批工具（含完整配置，不经过 tool_out 的脱敏）。"""
    if not tool_ids:
        return {}
    placeholders = ",".join("?" * len(tool_ids))
    with transaction() as connection:
        rows = connection.execute(f"SELECT * FROM tools WHERE id IN ({placeholders})", tool_ids).fetchall()
    return {row["id"]: {**dict(row), "config": json.loads(row["config"])} for row in rows}


def insert_http_tool(fields: dict, owner_id: str | None) -> dict:
    tool_id = new_id()
    try:
        with transaction() as connection:
            connection.execute(
                """
                INSERT INTO tools(id, key, name, kind, description, config, enabled, builtin, owner_id, created_at, updated_at)
                VALUES (?, ?, ?, 'http', ?, ?, 1, 0, ?, ?, ?)
                """,
                (tool_id, fields["key"], fields["name"], fields["description"],
                 json.dumps(fields["config"], ensure_ascii=False), owner_id, now(), now()),
            )
    except sqlite3.IntegrityError as error:
        raise AppError("已经有同名或同调用名的工具", 409) from error
    return get_tool(tool_id)  # type: ignore[return-value]


def update_http_tool(tool_id: str, fields: dict) -> dict:
    try:
        with transaction() as connection:
            connection.execute(
                "UPDATE tools SET key = ?, name = ?, description = ?, config = ?, updated_at = ? WHERE id = ?",
                (fields["key"], fields["name"], fields["description"],
                 json.dumps(fields["config"], ensure_ascii=False), now(), tool_id),
            )
    except sqlite3.IntegrityError as error:
        raise AppError("已经有同名或同调用名的工具", 409) from error
    return get_tool(tool_id)  # type: ignore[return-value]


def insert_github_tool(fields: dict, owner_id: str | None) -> dict:
    tool_id = new_id()
    try:
        with transaction() as connection:
            connection.execute(
                """
                INSERT INTO tools(id, key, name, kind, description, config, enabled, builtin, owner_id, created_at, updated_at)
                VALUES (?, ?, ?, 'github', ?, ?, 1, 0, ?, ?, ?)
                """,
                (tool_id, fields["key"], fields["name"], fields["description"],
                 json.dumps(fields["config"], ensure_ascii=False), owner_id, now(), now()),
            )
    except sqlite3.IntegrityError as error:
        raise AppError("已经有同名或同调用名的工具，如需更新请直接点击「从 GitHub 同步更新」", 409) from error
    return get_tool(tool_id)  # type: ignore[return-value]


def update_github_tool(tool_id: str, fields: dict) -> dict:
    try:
        with transaction() as connection:
            connection.execute(
                "UPDATE tools SET key = ?, name = ?, description = ?, config = ?, updated_at = ? WHERE id = ?",
                (fields["key"], fields["name"], fields["description"],
                 json.dumps(fields["config"], ensure_ascii=False), now(), tool_id),
            )
    except sqlite3.IntegrityError as error:
        raise AppError("工具名称或调用名与其他工具冲突", 409) from error
    return get_tool(tool_id)  # type: ignore[return-value]


def set_enabled(tool_id: str, enabled: bool) -> dict:
    with transaction() as connection:
        connection.execute("UPDATE tools SET enabled = ?, updated_at = ? WHERE id = ?", (1 if enabled else 0, now(), tool_id))
    return get_tool(tool_id)  # type: ignore[return-value]


def delete_tool(tool_id: str) -> None:
    """删除工具；还有 Agent 在用就拒绝。"""
    with transaction() as connection:
        users = _app_usage(connection).get(tool_id)
        if users:
            raise AppError(f"这个工具还被应用「{'、'.join(users)}」使用，请先从这些应用里移除", 409)
        connection.execute("DELETE FROM tools WHERE id = ?", (tool_id,))
        connection.execute("DELETE FROM tool_calls WHERE tool_id = ?", (tool_id,))


def record_call(tool_id: str, *, app_id: str | None, user_id: str | None, source: str, ok: bool,
                duration_ms: int, error: str = "") -> None:
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO tool_calls(id, tool_id, app_id, user_id, source, ok, duration_ms, error, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (new_id(), tool_id, app_id, user_id, source, 1 if ok else 0, duration_ms, error[:200], now()),
        )


def seed_system_tools() -> None:
    """保证内置工具存在。已经存在的不动（管理员可能停用了它）。"""
    with transaction() as connection:
        for tool in SYSTEM_TOOLS:
            if connection.execute("SELECT 1 FROM tools WHERE key = ?", (tool.key,)).fetchone():
                continue
            connection.execute(
                """
                INSERT INTO tools(id, key, name, kind, description, config, enabled, builtin, owner_id, created_at, updated_at)
                VALUES (?, ?, ?, 'system', ?, ?, 1, 1, NULL, ?, ?)
                """,
                (new_id(), tool.key, tool.name, tool.description, json.dumps({"systemKey": tool.key}), now(), now()),
            )


def reset_tools() -> None:
    """「清除原型数据」：删掉自建工具、密钥、调用记录、转人工记录、上传文件，内置工具恢复成启用。"""
    from .demo_data import reset_demo_data

    with transaction() as connection:
        for table in ("agent_runs", "flow_runs", "guest_runs", "handoffs", "notifications", "chat_uploads", "tool_calls", "secrets"):
            connection.execute(f"DELETE FROM {table}")
        connection.execute("DELETE FROM tools WHERE builtin = 0")
        connection.execute("UPDATE tools SET enabled = 1")
    reset_demo_data()
    seed_system_tools()
