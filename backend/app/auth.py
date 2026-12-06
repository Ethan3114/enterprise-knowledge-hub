"""登录与身份：密码哈希、登录会话、当前用户。

- 密码：用 Python 自带的 scrypt 加盐哈希，数据库里只有哈希值。
- 登录态：登录成功后给浏览器一个随机令牌（HttpOnly Cookie，JS 读不到）。
  数据库只存令牌的 SHA-256，所以数据库泄露也没法直接冒用；7 天后过期；退出登录立刻作废。
- 接口也认 `Authorization: Bearer <令牌>`，方便脚本和测试调用。
- 登录防爆破：同一账号连续输错 5 次，锁定 5 分钟。
"""

import hashlib
import hmac
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Annotated

from fastapi import Cookie, Depends, Header, Request

from .db import transaction
from .errors import AppError

SESSION_COOKIE = "hub_session"
SESSION_DAYS = 7
MAX_FAILURES = 5
LOCK_MINUTES = 5
ROLES = ("admin", "developer", "manager", "user")
ROLE_LABELS = {
    "admin": "平台管理员",
    "developer": "应用开发者",
    "manager": "知识库管理员",
    "user": "业务使用者",
}
_SCRYPT = {"n": 2**14, "r": 8, "p": 1}
_ACTIVE_TOUCH_SECONDS = 60


@dataclass(frozen=True)
class User:
    """当前请求的登录用户。"""

    id: str
    account: str
    name: str
    role: str
    dept_id: str | None
    dept_name: str
    status: str
    # 是否还在用初始密码：为 True 时，除了改密码，其他接口一律拒绝（见 current_user）。
    must_change_password: bool = False
    # 人工客服：可以处理转人工（管理员不靠这个标记，见 is_handoff_staff）。
    handoff_staff: bool = False

    @property
    def is_admin(self) -> bool:
        return self.role == "admin"

    @property
    def is_handoff_staff(self) -> bool:
        """能不能进「人工接管台」：管理员，或者被管理员标成人工客服的人。"""
        return self.role == "admin" or self.handoff_staff


def _now() -> datetime:
    return datetime.now().astimezone()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, **_SCRYPT)
    return f"scrypt${_SCRYPT['n']}${_SCRYPT['r']}${_SCRYPT['p']}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _name, n, r, p, salt_hex, digest_hex = stored.split("$")
        digest = hashlib.scrypt(
            password.encode("utf-8"), salt=bytes.fromhex(salt_hex), n=int(n), r=int(r), p=int(p)
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(digest.hex(), digest_hex)


def check_password_rule(password: str) -> None:
    if len(password) < 8:
        raise AppError("密码至少 8 位")
    if len(password) > 128:
        raise AppError("密码不能超过 128 位")


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_session(user_id: str) -> tuple[str, datetime]:
    """登录成功后新建一个会话，返回要交给浏览器的令牌和过期时间。"""
    token = secrets.token_urlsafe(32)
    created = _now()
    expires = created + timedelta(days=SESSION_DAYS)
    with transaction() as connection:
        # 顺手清掉已经过期的会话，表不会越积越大。
        connection.execute("DELETE FROM sessions WHERE expires_at < ?", (created.isoformat(timespec="seconds"),))
        connection.execute(
            "INSERT INTO sessions(token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
            (_token_hash(token), user_id, created.isoformat(timespec="seconds"), expires.isoformat(timespec="seconds")),
        )
    return token, expires


def delete_session(token: str) -> None:
    with transaction() as connection:
        connection.execute("DELETE FROM sessions WHERE token_hash = ?", (_token_hash(token),))


def delete_user_sessions(user_id: str, *, keep_token: str | None = None) -> None:
    """让某个用户的会话全部失效（改密码、停用账号时用）。keep_token 是要保留的当前会话。"""
    with transaction() as connection:
        if keep_token:
            connection.execute(
                "DELETE FROM sessions WHERE user_id = ? AND token_hash != ?", (user_id, _token_hash(keep_token))
            )
        else:
            connection.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))


def user_from_token(token: str) -> User | None:
    """令牌 → 用户。令牌不存在、过期、账号被停用都返回 None。"""
    with transaction() as connection:
        row = connection.execute(
            """
            SELECT users.*, departments.name AS dept_name, sessions.expires_at
            FROM sessions
            JOIN users ON users.id = sessions.user_id
            LEFT JOIN departments ON departments.id = users.dept_id
            WHERE sessions.token_hash = ?
            """,
            (_token_hash(token),),
        ).fetchone()
        if row is None or row["status"] != "active":
            return None
        if datetime.fromisoformat(row["expires_at"]) < _now():
            return None
        last = row["last_active_at"]
        if not last or (_now() - datetime.fromisoformat(last)).total_seconds() > _ACTIVE_TOUCH_SECONDS:
            connection.execute(
                "UPDATE users SET last_active_at = ? WHERE id = ?",
                (_now().isoformat(timespec="seconds"), row["id"]),
            )
    return User(
        id=row["id"],
        account=row["account"],
        name=row["name"],
        role=row["role"],
        dept_id=row["dept_id"],
        dept_name=row["dept_name"] or "",
        status=row["status"],
        must_change_password=bool(row["must_change_password"]),
        handoff_staff=bool(row["handoff_staff"]),
    )


class LoginFailed(AppError):
    """登录失败。reason 是写进审计日志的具体原因（页面上只提示笼统的「账号或密码不对」，免得被人用来探测账号）。"""

    def __init__(self, message: str, status_code: int, reason: str, account_exists: bool) -> None:
        super().__init__(message, status_code)
        self.reason = reason
        self.account_exists = account_exists


def login(account: str, password: str) -> User:
    """校验账号密码。输错会累计次数，连续 5 次锁定 5 分钟。"""
    account = account.strip()
    with transaction() as connection:
        row = connection.execute(
            """
            SELECT users.*, departments.name AS dept_name
            FROM users LEFT JOIN departments ON departments.id = users.dept_id
            WHERE users.account = ?
            """,
            (account,),
        ).fetchone()
        if row is None:
            # 账号不存在也走一遍哈希计算，避免通过响应快慢猜出账号是否存在。
            verify_password(password, hash_password("placeholder"))
            raise LoginFailed("账号或密码不对", 401, "账号不存在", False)
        locked_until = row["locked_until"]
        if locked_until and datetime.fromisoformat(locked_until) > _now():
            minutes = max(1, int((datetime.fromisoformat(locked_until) - _now()).total_seconds() // 60) + 1)
            raise LoginFailed(f"密码输错次数太多，账号已暂时锁定，请 {minutes} 分钟后再试", 429, "账号被锁定，登录被拒绝", True)
        if not verify_password(password, row["password_hash"]):
            failures = row["failed_attempts"] + 1
            lock = None
            if failures >= MAX_FAILURES:
                lock = (_now() + timedelta(minutes=LOCK_MINUTES)).isoformat(timespec="seconds")
                failures = 0
            connection.execute(
                "UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?", (failures, lock, row["id"])
            )
            connection.commit()
            raise LoginFailed("账号或密码不对", 401, "密码错误" + ("，账号已被锁定" if lock else ""), True)
        if row["status"] != "active":
            raise LoginFailed("这个账号已被停用，请联系管理员", 403, "账号已停用", True)
        connection.execute(
            "UPDATE users SET failed_attempts = 0, locked_until = NULL, last_active_at = ? WHERE id = ?",
            (_now().isoformat(timespec="seconds"), row["id"]),
        )
    return User(
        id=row["id"],
        account=row["account"],
        name=row["name"],
        role=row["role"],
        dept_id=row["dept_id"],
        dept_name=row["dept_name"] or "",
        status=row["status"],
        must_change_password=bool(row["must_change_password"]),
        handoff_staff=bool(row["handoff_staff"]),
    )


def read_token(cookie_token: str | None, authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip() or None
    return cookie_token or None


def session_token(
    hub_session: Annotated[str | None, Cookie(alias=SESSION_COOKIE)] = None,
    authorization: Annotated[str | None, Header()] = None,
) -> str | None:
    """依赖：取出请求带来的登录令牌（可能没有）。"""
    return read_token(hub_session, authorization)


# 还没改初始密码的账号，只允许访问这几个接口（看自己是谁、改密码）。
PASSWORD_CHANGE_PATHS = {"/api/me", "/api/me/password"}


def current_user(request: Request, token: Annotated[str | None, Depends(session_token)]) -> User:
    """依赖：当前登录用户。没登录或登录已过期就是 401；还在用初始密码就只能去改密码（403）。"""
    user = user_from_token(token) if token else None
    if user is None:
        raise AppError("请先登录", 401)
    if user.must_change_password and request.url.path not in PASSWORD_CHANGE_PATHS:
        raise AppError("请先修改初始密码，再继续使用", 403)
    return user


def require_role(*allowed: str):
    """依赖：要求登录，并且角色在 allowed 里（否则 403）。返回当前用户。"""

    def dependency(user: Annotated[User, Depends(current_user)]) -> User:
        if user.role not in allowed:
            raise AppError("当前账号没有权限执行此操作", 403)
        return user

    return dependency
