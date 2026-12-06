"""匿名访问者的运行凭证读写（B1）。只管数据和有效性判断，不管谁能调用（路由里负责）。

安全设计：
  - 凭证是 24 字节随机数，只存 SHA-256 哈希；明文只在第一次暂停时返回给访问者一次；
  - 凭证只对「这一次运行」有效，并且必须来自同一个分享链接 / API 密钥（source_id）；
  - 每次暂停都重新计时（默认 30 分钟，环境变量 HUB_GUEST_RUN_TTL_MIN），过期后不能续答，运行被标为已过期；
  - 同一个链接 / 密钥同时停着的运行数有上限（HUB_GUEST_MAX_WAITING，默认 30），防止被灌满数据库；
  - 一次运行最多续答 MAX_RESUMES 次。
"""

import hashlib
import json
import os
import secrets
from datetime import datetime, timedelta

from .db import transaction
from .errors import AppError
from .store import now

TOKEN_PREFIX = "zs-run-"
MAX_RESUMES = 30


def _env_int(name: str, default: int) -> int:
    try:
        return max(1, int(os.environ.get(name, default)))
    except ValueError:
        return default


def ttl_minutes() -> int:
    return _env_int("HUB_GUEST_RUN_TTL_MIN", 30)


def max_waiting() -> int:
    return _env_int("HUB_GUEST_MAX_WAITING", 30)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _deadline() -> str:
    return (datetime.now().astimezone() + timedelta(minutes=ttl_minutes())).isoformat(timespec="seconds")


def _expired(row) -> bool:
    return row["expires_at"][:19] <= now()[:19]


def sweep() -> None:
    """把过期还停着的匿名运行标成已过期（Chat Flow 的进度记录一并取消）。"""
    with transaction() as connection:
        stale = connection.execute(
            "SELECT id, kind FROM guest_runs WHERE status = 'waiting' AND substr(expires_at, 1, 19) <= ?", (now()[:19],)
        ).fetchall()
        for row in stale:
            connection.execute("UPDATE guest_runs SET status = 'expired', state = '', updated_at = ? WHERE id = ?", (now(), row["id"]))
            if row["kind"] == "flow":
                connection.execute(
                    "UPDATE flow_runs SET status = 'cancelled', error = '匿名访问者长时间没有答复，已过期', updated_at = ? "
                    "WHERE id = ? AND status = 'waiting'", (now(), row["id"]),
                )


def waiting_count(source_id: str) -> int:
    with transaction() as connection:
        return connection.execute(
            "SELECT COUNT(*) AS n FROM guest_runs WHERE source_id = ? AND status = 'waiting'", (source_id,)
        ).fetchone()["n"]


def ensure_capacity(source_id: str) -> None:
    sweep()
    if waiting_count(source_id) >= max_waiting():
        raise AppError("现在等待答复的会话太多了，请稍后再试", 429)


def save_agent_state(run_id: str, app_id: str, channel: str, source_id: str, state: dict) -> None:
    """Agent 暂停时存进度。第一次会建行（还没有凭证），再次暂停只更新进度。"""
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO guest_runs(id, kind, app_id, channel, source_id, state, expires_at, created_at, updated_at)
            VALUES (?, 'agent', ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET state = excluded.state, status = 'waiting', updated_at = excluded.updated_at
            """,
            (run_id, app_id, channel, source_id, json.dumps(state, ensure_ascii=False), _deadline(), now(), now()),
        )


def issue(run_id: str, kind: str, app_id: str, channel: str, source_id: str) -> tuple[str | None, str]:
    """第一次暂停时发凭证，返回（明文凭证, 过期时间）；这次运行已经有凭证时只续期，明文返回 None。"""
    token = TOKEN_PREFIX + secrets.token_urlsafe(24)
    deadline = _deadline()
    with transaction() as connection:
        row = connection.execute("SELECT token_hash FROM guest_runs WHERE id = ?", (run_id,)).fetchone()
        if row is None:
            connection.execute(
                "INSERT INTO guest_runs(id, kind, app_id, channel, source_id, token_hash, expires_at, created_at, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (run_id, kind, app_id, channel, source_id, _hash(token), deadline, now(), now()),
            )
            return token, deadline
        if not row["token_hash"]:
            connection.execute(
                "UPDATE guest_runs SET token_hash = ?, status = 'waiting', expires_at = ?, updated_at = ? WHERE id = ?",
                (_hash(token), deadline, now(), run_id),
            )
            return token, deadline
        connection.execute(
            "UPDATE guest_runs SET status = 'waiting', expires_at = ?, updated_at = ? WHERE id = ?", (deadline, now(), run_id)
        )
    return None, deadline


def verify(run_id: str, token: str, channel: str, source_id: str) -> dict:
    """校验凭证并占用一次续答（运行期间状态是 running，同一张凭证不能同时续答两次）。凭证不对、不是这个入口的、已用完 / 过期都拒绝；对外说法统一，不透露细节。"""
    sweep()
    with transaction() as connection:
        row = connection.execute("SELECT * FROM guest_runs WHERE id = ?", (run_id,)).fetchone()
        valid = (
            row is not None and bool(token) and secrets.compare_digest(row["token_hash"], _hash(token))
            and row["channel"] == channel and row["source_id"] == source_id
        )
        if not valid:
            raise AppError("续答凭证无效", 403)
        if row["status"] == "expired" or (row["status"] == "waiting" and _expired(row)):
            raise AppError("这次会话已过期，请重新开始", 410)
        if row["status"] != "waiting":
            raise AppError("这次运行已经结束，不能再续答", 409)
        if row["resumes"] >= MAX_RESUMES:
            raise AppError("这次运行续答次数过多，请重新开始", 429)
        connection.execute(
            "UPDATE guest_runs SET resumes = resumes + 1, status = 'running', updated_at = ? WHERE id = ?", (now(), run_id)
        )
    return {**dict(row), "state": json.loads(row["state"]) if row["state"] else None}


def finish(run_id: str, status: str) -> None:
    """运行结束（完成 / 出错 / 取消）：凭证作废，Agent 的进度清掉。"""
    with transaction() as connection:
        connection.execute("UPDATE guest_runs SET status = ?, state = '', updated_at = ? WHERE id = ?", (status, now(), run_id))


def update_state(run_id: str, state: dict) -> None:
    with transaction() as connection:
        connection.execute("UPDATE guest_runs SET state = ?, updated_at = ? WHERE id = ?", (json.dumps(state, ensure_ascii=False), now(), run_id))


def reopen(run_id: str) -> None:
    """续答的内容不合格（比如必填项没填）：运行还停在原处，恢复成等待状态让访问者改了再交。"""
    with transaction() as connection:
        connection.execute("UPDATE guest_runs SET status = 'waiting', updated_at = ? WHERE id = ? AND status = 'running'", (now(), run_id))
