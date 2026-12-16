"""定时和 Webhook 的触发。

节点自己不等待。到点或请求进来时，这里另开一次运行，从对应的入口往后跑。
同一分钟不会对同一个定时节点触发两次。错过的分钟不补跑。
"""

import json
import os
import threading
from datetime import datetime

from fastapi import Request
from fastapi.responses import Response

from .auth import User
from .db import transaction
from .errors import AppError
from .flow_schedule import cron_matches, effective_cron

_STARTED = False
_BODY_LIMIT = 1_000_000
_MISSING = "这个钩子地址不存在或还没发布"


def start_scheduler() -> None:
    """后台按分钟看哪些定时该触发。HUB_SCHEDULE_SECONDS=0 时不启动。"""
    global _STARTED
    try:
        seconds = int(os.environ.get("HUB_SCHEDULE_SECONDS", "20") or "0")
    except ValueError:
        seconds = 20
    if seconds <= 0 or _STARTED:
        return
    _STARTED = True

    def loop() -> None:
        while True:
            try:
                fire_due()
            except Exception:
                pass
            threading.Event().wait(seconds)

    threading.Thread(target=loop, name="flow-schedule", daemon=True).start()


def fire_due(moment: datetime | None = None) -> list[str]:
    """检查当前这一分钟，触发到点的定时节点。返回这次新开的运行入口编号。"""
    from zoneinfo import ZoneInfo

    moment = moment or datetime.now().astimezone()
    started: list[str] = []
    for item in _published_chatflows():
        flow = (item["config"].get("flow") or {})
        for node in flow.get("nodes") or []:
            if node.get("type") != "trigger_schedule":
                continue
            config = node.get("config") or {}
            expression = effective_cron(config)
            timezone = str(config.get("timezone") or "Asia/Shanghai")
            try:
                local = moment.astimezone(ZoneInfo(timezone))
            except Exception:
                continue
            if not expression or not cron_matches(expression, local):
                continue
            minute = local.strftime("%Y-%m-%dT%H:%M")
            key = f"{item['app_id']}:{node['id']}"
            if not _claim(key, minute):
                continue
            trigger_at = local.replace(second=0, microsecond=0).isoformat(timespec="seconds")
            _spawn(item, node["id"], trigger_at=trigger_at, label="定时触发")
            started.append(node["id"])
    return started


async def accept_webhook(token: str, request: Request) -> Response:
    """收一个钩子请求：立刻按节点上写的状态码和正文回应，流程在后台跑。"""
    if len(token) != 32 or any(char not in "0123456789abcdef" for char in token):
        raise AppError(_MISSING, 404)
    found = _find_webhook(token)
    if found is None:
        raise AppError(_MISSING, 404)
    item, node = found
    config = node["config"]
    if request.method.upper() != str(config.get("method") or "POST"):
        raise AppError("这个地址不接受这种请求方式", 405)
    raw = await request.body()
    if len(raw) > _BODY_LIMIT:
        raise AppError("请求内容超过 1 MB", 413)
    webhook = _webhook_payload(config, request, raw)
    status = int(config.get("statusCode") or 200)
    body = str(config.get("responseBody") or "")
    _spawn(item, node["id"], label="Webhook", webhook=webhook)
    return Response(content=body, status_code=status, media_type="text/plain; charset=utf-8")


def _webhook_payload(config: dict, request: Request, raw: bytes) -> dict:
    text = raw.decode("utf-8", errors="replace")
    if config.get("contentType") == "text/plain":
        body: object = text
    else:
        try:
            parsed = json.loads(text) if text.strip() else {}
        except json.JSONDecodeError:
            parsed = {}
        body = parsed if isinstance(parsed, dict) else {"value": parsed}
    headers = {}
    for item in config.get("headers") or []:
        name = str(item.get("name") or "")
        headers[name.lower()] = request.headers.get(name, "")
    # 同一个参数出现多次时收成列表，节点里会用顿号拼起来。
    query = {key: value if len(value) > 1 else value[0] for key, value in _as_lists(request).items()}
    return {"method": request.method.upper(), "headers": headers, "query": query, "body": body}


def _as_lists(request: Request) -> dict[str, list[str]]:
    grouped: dict[str, list[str]] = {}
    for key, value in request.query_params.multi_items():
        grouped.setdefault(key, []).append(value)
    return grouped


def _spawn(item: dict, entry_id: str, *, label: str, trigger_at: str = "", webhook: dict | None = None) -> None:
    mode = "schedule" if label == "定时触发" else "webhook"

    def run() -> None:
        from .flow_entry import iter_trigger_run

        try:
            for _event in iter_trigger_run(
                item["app"], item["config"], item["version"], item["user"], mode=mode, entry_id=entry_id,
                label=label, trigger_at=trigger_at, webhook=webhook,
            ):
                pass
        except Exception:
            return

    threading.Thread(target=run, name="flow-trigger", daemon=True).start()


def _claim(node_key: str, minute: str) -> bool:
    """抢下这一分钟。同一分钟再来一次返回 False。"""
    with transaction() as connection:
        cursor = connection.execute(
            """
            INSERT INTO trigger_fires(node_key, fired_minute) VALUES (?, ?)
            ON CONFLICT(node_key) DO UPDATE SET fired_minute = excluded.fired_minute
            WHERE trigger_fires.fired_minute != excluded.fired_minute
            """,
            (node_key, minute),
        )
        return cursor.rowcount > 0


def _published_chatflows() -> list[dict]:
    with transaction() as connection:
        rows = connection.execute(
            """
            SELECT apps.id AS app_id, apps.name, apps.owner_id, app_versions.config, app_versions.version_no
            FROM apps JOIN app_versions ON app_versions.id = apps.live_version_id
            WHERE apps.status = 'published' AND apps.type = 'chatflow'
            """
        ).fetchall()
    found = []
    for row in rows:
        try:
            config = json.loads(row["config"])
        except (TypeError, json.JSONDecodeError):
            continue
        if not isinstance(config, dict) or not isinstance(config.get("flow"), dict):
            continue
        found.append(_published_item(row, config))
    return found


def _find_webhook(token: str) -> tuple[dict, dict] | None:
    matches: list[tuple[dict, dict]] = []
    for item in _published_chatflows():
        for node in item["config"]["flow"].get("nodes") or []:
            if node.get("type") == "trigger_webhook" and str((node.get("config") or {}).get("token") or "") == token:
                matches.append((item, node))
    if len(matches) != 1:
        return None
    return matches[0]


def _published_item(row, config: dict) -> dict:
    return {
        "app": {"id": row["app_id"], "name": row["name"], "type": "chatflow"},
        "config": config,
        "version": int(row["version_no"] or 0),
        "user": _owner(row["owner_id"]),
        "app_id": row["app_id"],
    }


def _owner(user_id: str | None) -> User | None:
    if not user_id:
        return None
    with transaction() as connection:
        row = connection.execute(
            """
            SELECT id, account, name, role, dept_id, status, must_change_password, handoff_staff
            FROM users WHERE id = ?
            """,
            (user_id,),
        ).fetchone()
    if row is None:
        return None
    return User(
        id=row["id"], account=row["account"], name=row["name"], role=row["role"], dept_id=row["dept_id"],
        dept_name="", status=row["status"], must_change_password=bool(row["must_change_password"]),
        handoff_staff=bool(row["handoff_staff"]),
    )
