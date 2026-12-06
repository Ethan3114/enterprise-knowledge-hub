"""停着没人理的运行自动过期（B3）。

Agent 等用户确认工具、Chat Flow 等用户填表 / 选择时，运行会「停下来」存进数据库。用户走开了再也没回来，
这条记录就一直停在「等待中」：既占着位置，也可能让一个很久以前的确认在很久以后还能被点（工具会真的执行）。
所以：停下超过 HUB_RUN_WAIT_TTL_MIN 分钟（默认 120）没有答复的，自动取消，并给发起人发一条站内通知。

没有后台定时器依赖：服务启动后有一个每 60 秒扫一次的小线程（HUB_SWEEP_SECONDS=0 可关闭），
另外读通知、读转人工列表、续答之前也会顺手扫一次，所以即使线程没跑，用户看到的状态也是对的。
匿名访问者的运行由 guest_store 自己管（B1），这里不碰。
"""

import os
import threading
import time
from datetime import datetime, timedelta

from . import notify
from .db import transaction
from .store import now

EXPIRED_NOTE = "长时间没有答复，已自动过期"
_lock = threading.Lock()


def ttl_minutes() -> int:
    try:
        return max(1, int(os.environ.get("HUB_RUN_WAIT_TTL_MIN", "120")))
    except ValueError:
        return 120


def sweep_seconds() -> int:
    try:
        return max(0, int(os.environ.get("HUB_SWEEP_SECONDS", "60")))
    except ValueError:
        return 60


def _cutoff(at: datetime | None) -> str:
    moment = at or datetime.now().astimezone()
    return (moment - timedelta(minutes=ttl_minutes())).isoformat(timespec="seconds")[:19]


def sweep(at: datetime | None = None) -> int:
    """把过期还停着的运行取消，通知发起人，返回这次取消了几条。at 只给测试用（假装现在是什么时候）。"""
    cutoff = _cutoff(at)
    expired: list[dict] = []
    with _lock, transaction() as connection:
        agent_rows = connection.execute(
            "SELECT id, conversation_id, message_id, app_id, user_id FROM agent_runs "
            "WHERE status = 'waiting' AND substr(updated_at, 1, 19) <= ?",
            (cutoff,),
        ).fetchall()
        # 匿名访问者的 flow_runs 在 guest_runs 里有同编号的记录，由 B1 的过期逻辑负责。
        flow_rows = connection.execute(
            "SELECT id, conversation_id, message_id, app_id, user_id, mode FROM flow_runs "
            "WHERE status = 'waiting' AND substr(updated_at, 1, 19) <= ? AND id NOT IN (SELECT id FROM guest_runs)",
            (cutoff,),
        ).fetchall()
        stamp = now()
        for row in agent_rows:
            connection.execute("UPDATE agent_runs SET status = 'expired', updated_at = ? WHERE id = ?", (stamp, row["id"]))
            expired.append({**dict(row), "what": "需要你确认的操作"})
        for row in flow_rows:
            connection.execute(
                "UPDATE flow_runs SET status = 'cancelled', error = ?, updated_at = ? WHERE id = ?", (EXPIRED_NOTE, stamp, row["id"])
            )
            expired.append({**dict(row), "what": "需要你填写或选择的步骤"})
        notice = f"这次操作超过 {ttl_minutes()} 分钟没有答复，已自动取消。需要的话请重新发起。"
        for item in expired:
            if item["message_id"]:
                connection.execute(
                    "UPDATE messages SET status = 'cancelled', pending = '', "
                    "content = CASE WHEN content = '' THEN ? ELSE content END WHERE id = ? AND status = 'waiting'",
                    (notice, item["message_id"]),
                )
        app_ids = sorted({item["app_id"] for item in expired})
        names = {}
        if app_ids:
            marks = ",".join("?" * len(app_ids))
            names = {row["id"]: row["name"] for row in connection.execute(f"SELECT id, name FROM apps WHERE id IN ({marks})", app_ids)}
    for item in expired:
        # 调试运行没有对话，用户在编排页自己看得到，不发通知。
        if not item["conversation_id"]:
            continue
        link = f"/apps/{item['app_id']}?conversation={item['conversation_id']}"
        notify.create(
            item["user_id"], "run_expired", "有一次操作已自动过期",
            f"你在「{names.get(item['app_id'], '应用')}」里{item['what']}，超过 {ttl_minutes()} 分钟没有答复，已自动取消。需要的话请重新发起。",
            link,
        )
    return len(expired)


def is_expired(stored: dict) -> bool:
    """续答时用：这条运行是不是被自动过期取消的（用来给出准确的提示）。"""
    return stored.get("status") == "expired" or stored.get("error") == EXPIRED_NOTE


_started = False


def start_sweeper() -> None:
    """启动定时扫描线程（服务启动时调一次；重复调用无效；间隔为 0 不启动）。"""
    global _started
    interval = sweep_seconds()
    if _started or interval <= 0:
        return
    _started = True

    def loop() -> None:
        while True:
            time.sleep(interval)
            try:
                sweep()
            except Exception:  # 扫描失败不能让线程退出；下一轮再试
                continue

    threading.Thread(target=loop, name="run-expiry-sweeper", daemon=True).start()
