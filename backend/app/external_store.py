"""对外访问的数据读写：分享链接和 API 密钥。只管数据，不判断权限（权限在 routes_external.py）。

安全设计：
  - API 密钥是 32 字节随机数，只存 SHA-256 哈希，明文只在创建时返回一次，数据库里找不回来；
    页面上看到的「zs-app-····3f2a」是前缀 + 末 4 位。
  - 分享链接的码同样用哈希查找；另存一份加密（secret_box）的链接码，让应用的编辑者以后还能再复制链接。
  - 日志、审计、错误信息里都不写明文（errors.redact 也认得 zs-app-/zs-share- 开头的串）。
"""

import hashlib
import secrets
from datetime import datetime, timedelta

from . import secret_box
from .db import transaction
from .errors import AppError
from .store import new_id, now

API_KEY_PREFIX = "zs-app-"
SHARE_PREFIX = "zs-share-"
MAX_KEYS_PER_APP = 20
MAX_LINKS_PER_APP = 50
DEFAULT_RATE_PER_MIN = 30
MAX_RATE_PER_MIN = 600


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _today() -> str:
    return datetime.now().astimezone().strftime("%Y-%m-%d")


# ---------- API 密钥 ----------


def key_out(row, used_today: int = 0) -> dict:
    return {
        "id": row["id"],
        "appId": row["app_id"],
        "name": row["name"],
        "masked": f"{row['key_prefix']}····{row['key_hint']}",
        "dailyTokenQuota": row["daily_token_quota"],
        "usedToday": used_today,
        "rateLimitPerMin": row["rate_limit_per_min"],
        "writeTools": row["write_tools"],
        "lastUsedAt": row["last_used_at"],
        "revoked": row["revoked_at"] is not None,
        "createdByName": row["created_by_name"],
        "createdAt": row["created_at"],
    }


def create_api_key(app_id: str, name: str, quota: int | None, rate: int, user, *, write_tools: str = "off") -> tuple[dict, str]:
    name = name.strip()
    if not name or len(name) > 40:
        raise AppError("密钥名称需要在 1 到 40 个字符之间")
    if quota is not None and quota < 1:
        raise AppError("每天 token 额度需要大于 0（不限制请留空）")
    if not 1 <= rate <= MAX_RATE_PER_MIN:
        raise AppError(f"每分钟调用上限需要在 1 到 {MAX_RATE_PER_MIN} 之间")
    plaintext = API_KEY_PREFIX + secrets.token_urlsafe(32)
    with transaction() as connection:
        active = connection.execute(
            "SELECT COUNT(*) AS n FROM api_keys WHERE app_id = ? AND revoked_at IS NULL", (app_id,)
        ).fetchone()["n"]
        if active >= MAX_KEYS_PER_APP:
            raise AppError(f"一个应用最多同时有 {MAX_KEYS_PER_APP} 个有效密钥，请先吊销不用的")
        key_id = new_id()
        connection.execute(
            """
            INSERT INTO api_keys(id, app_id, name, key_hash, key_prefix, key_hint, daily_token_quota,
                                 rate_limit_per_min, write_tools, created_by, created_by_name, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (key_id, app_id, name, hash_token(plaintext), API_KEY_PREFIX, plaintext[-4:], quota, rate, write_tools,
             user.id, user.name, now()),
        )
        row = connection.execute("SELECT * FROM api_keys WHERE id = ?", (key_id,)).fetchone()
    return key_out(row), plaintext


def list_api_keys(app_id: str) -> list[dict]:
    with transaction() as connection:
        rows = connection.execute(
            "SELECT * FROM api_keys WHERE app_id = ? ORDER BY created_at DESC, rowid DESC", (app_id,)
        ).fetchall()
        usage = {
            row["key_id"]: row["tokens"]
            for row in connection.execute("SELECT key_id, tokens FROM api_key_usage WHERE day = ?", (_today(),))
        }
    return [key_out(row, usage.get(row["id"], 0)) for row in rows]


def get_api_key(app_id: str, key_id: str):
    with transaction() as connection:
        return connection.execute("SELECT * FROM api_keys WHERE id = ? AND app_id = ?", (key_id, app_id)).fetchone()


def update_api_key(key_id: str, quota: int | None, rate: int, *, write_tools: str | None = None) -> None:
    if quota is not None and quota < 1:
        raise AppError("每天 token 额度需要大于 0（不限制请留空）")
    if not 1 <= rate <= MAX_RATE_PER_MIN:
        raise AppError(f"每分钟调用上限需要在 1 到 {MAX_RATE_PER_MIN} 之间")
    with transaction() as connection:
        if write_tools is None:
            connection.execute(
                "UPDATE api_keys SET daily_token_quota = ?, rate_limit_per_min = ? WHERE id = ?", (quota, rate, key_id)
            )
        else:
            connection.execute(
                "UPDATE api_keys SET daily_token_quota = ?, rate_limit_per_min = ?, write_tools = ? WHERE id = ?",
                (quota, rate, write_tools, key_id),
            )


def revoke_api_key(app_id: str, key_id: str) -> bool:
    with transaction() as connection:
        return connection.execute(
            "UPDATE api_keys SET revoked_at = ? WHERE id = ? AND app_id = ? AND revoked_at IS NULL",
            (now(), key_id, app_id),
        ).rowcount > 0


def authenticate_key(plaintext: str):
    """用密钥明文找到对应的有效密钥行；不存在或已吊销返回 None。"""
    if not plaintext.startswith(API_KEY_PREFIX) or len(plaintext) > 200:
        return None
    with transaction() as connection:
        return connection.execute(
            "SELECT * FROM api_keys WHERE key_hash = ? AND revoked_at IS NULL", (hash_token(plaintext),)
        ).fetchone()


def tokens_today(key_id: str) -> int:
    with transaction() as connection:
        row = connection.execute(
            "SELECT tokens FROM api_key_usage WHERE key_id = ? AND day = ?", (key_id, _today())
        ).fetchone()
    return row["tokens"] if row else 0


def add_usage(key_id: str, tokens: int) -> None:
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO api_key_usage(key_id, day, tokens, calls) VALUES (?, ?, ?, 1)
            ON CONFLICT(key_id, day) DO UPDATE SET tokens = tokens + excluded.tokens, calls = calls + 1
            """,
            (key_id, _today(), max(0, tokens)),
        )
        connection.execute("UPDATE api_keys SET last_used_at = ? WHERE id = ?", (now(), key_id))


# ---------- 分享链接 ----------


def link_status(row) -> str:
    if row["revoked_at"]:
        return "revoked"
    if row["expires_at"] and row["expires_at"][:19] <= now()[:19]:
        return "expired"
    if row["max_uses"] is not None and row["uses"] >= row["max_uses"]:
        return "used_up"
    return "active"


def link_out(row, *, with_token: bool = False) -> dict:
    payload = {
        "id": row["id"],
        "appId": row["app_id"],
        "name": row["name"],
        "expiresAt": row["expires_at"],
        "maxUses": row["max_uses"],
        "uses": row["uses"],
        "views": row["views"],
        "writeTools": row["write_tools"],
        "status": link_status(row),
        "lastUsedAt": row["last_used_at"],
        "createdByName": row["created_by_name"],
        "createdAt": row["created_at"],
    }
    if with_token:
        payload["token"] = secret_box.decrypt(row["token_enc"])
    return payload


def create_link(app_id: str, name: str, expires_days: int | None, max_uses: int | None, user, *, write_tools: str = "off") -> dict:
    name = name.strip()
    if len(name) > 40:
        raise AppError("链接备注不能超过 40 个字符")
    if expires_days is not None and not 1 <= expires_days <= 365:
        raise AppError("有效期需要在 1 到 365 天之间（永久有效请留空）")
    if max_uses is not None and max_uses < 1:
        raise AppError("使用次数上限需要大于 0（不限制请留空）")
    token = SHARE_PREFIX + secrets.token_urlsafe(24)
    expires_at = (
        (datetime.now().astimezone() + timedelta(days=expires_days)).isoformat(timespec="seconds")
        if expires_days else None
    )
    with transaction() as connection:
        active = connection.execute(
            "SELECT COUNT(*) AS n FROM share_links WHERE app_id = ? AND revoked_at IS NULL", (app_id,)
        ).fetchone()["n"]
        if active >= MAX_LINKS_PER_APP:
            raise AppError(f"一个应用最多同时有 {MAX_LINKS_PER_APP} 条分享链接，请先撤销不用的")
        link_id = new_id()
        connection.execute(
            """
            INSERT INTO share_links(id, app_id, name, token_hash, token_enc, expires_at, max_uses, write_tools,
                                    created_by, created_by_name, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (link_id, app_id, name, hash_token(token), secret_box.encrypt(token), expires_at, max_uses, write_tools,
             user.id, user.name, now()),
        )
        row = connection.execute("SELECT * FROM share_links WHERE id = ?", (link_id,)).fetchone()
    return link_out(row, with_token=True)


def list_links(app_id: str) -> list[dict]:
    with transaction() as connection:
        rows = connection.execute(
            "SELECT * FROM share_links WHERE app_id = ? ORDER BY created_at DESC, rowid DESC", (app_id,)
        ).fetchall()
    return [link_out(row, with_token=link_status(row) == "active") for row in rows]


def set_link_policy(app_id: str, link_id: str, write_tools: str) -> dict:
    """改一条还有效的分享链接：访客能不能改数据。不改链接码。"""
    with transaction() as connection:
        row = connection.execute(
            "SELECT * FROM share_links WHERE id = ? AND app_id = ? AND revoked_at IS NULL", (link_id, app_id)
        ).fetchone()
        if row is None:
            raise AppError("链接不存在或已经撤销", 404)
        connection.execute("UPDATE share_links SET write_tools = ? WHERE id = ?", (write_tools, link_id))
        row = connection.execute("SELECT * FROM share_links WHERE id = ?", (link_id,)).fetchone()
    return link_out(row, with_token=True)


def revoke_link(app_id: str, link_id: str) -> bool:
    with transaction() as connection:
        return connection.execute(
            "UPDATE share_links SET revoked_at = ? WHERE id = ? AND app_id = ? AND revoked_at IS NULL",
            (now(), link_id, app_id),
        ).rowcount > 0


def find_link(token: str):
    if not token.startswith(SHARE_PREFIX) or len(token) > 200:
        return None
    with transaction() as connection:
        return connection.execute("SELECT * FROM share_links WHERE token_hash = ?", (hash_token(token),)).fetchone()


def record_view(link_id: str) -> None:
    with transaction() as connection:
        connection.execute("UPDATE share_links SET views = views + 1 WHERE id = ?", (link_id,))


def claim_use(link_id: str) -> bool:
    """占用一次使用次数：没到上限才成功（一条 SQL 里判断并加一，并发提问也不会超）。"""
    with transaction() as connection:
        return connection.execute(
            """
            UPDATE share_links SET uses = uses + 1, last_used_at = ?
            WHERE id = ? AND revoked_at IS NULL AND (max_uses IS NULL OR uses < max_uses)
            """,
            (now(), link_id),
        ).rowcount > 0


def release_use(link_id: str) -> None:
    """这次提问根本没开始回答（比如应用已下线），把占用的次数还回去。"""
    with transaction() as connection:
        connection.execute("UPDATE share_links SET uses = MAX(0, uses - 1) WHERE id = ?", (link_id,))
