"""登录、当前用户、成员与部门管理、审计日志的接口。

  POST /api/auth/login      账号密码登录，成功后浏览器拿到登录 Cookie
  POST /api/auth/logout     退出登录，Cookie 立即作废
  GET  /api/auth/session    页面启动时确认是否已登录（没登录也返回 200，user 为空）
  GET  /api/me              我是谁（姓名、部门、角色）
  POST /api/me/password     改自己的密码
  GET/POST/PATCH /api/users 成员管理（仅平台管理员）
  GET/POST/PATCH/DELETE /api/departments  部门管理（读取所有人可用，修改仅平台管理员）
  GET  /api/directory       部门和成员的简要名单，给「选择可见范围/协作者」用
  GET  /api/audit-logs      审计日志（仅平台管理员，可按关键词、动作、起止日期筛）
  GET  /api/audit-logs/export  把筛选结果导出成 CSV（仅平台管理员）；登录成功 / 失败也会记进审计日志
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.responses import Response as RawResponse
from pydantic import BaseModel, ConfigDict, Field

from . import audit
from .auth import (
    LoginFailed,
    ROLE_LABELS,
    ROLES,
    SESSION_COOKIE,
    SESSION_DAYS,
    User,
    create_session,
    current_user,
    delete_session,
    delete_user_sessions,
    login,
    require_role,
    session_token,
    user_from_token,
    verify_password,
)
from .errors import AppError
from .store_users import (
    create_department,
    create_user,
    delete_department,
    get_password_hash,
    get_user,
    list_departments,
    list_users,
    update_department,
    update_user,
)

router = APIRouter(prefix="/api")


class LoginIn(BaseModel):
    account: str
    password: str


class PasswordIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    old_password: str = Field(alias="oldPassword")
    new_password: str = Field(alias="newPassword")


class UserIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    account: str
    name: str
    password: str
    role: str = "user"
    dept_id: str | None = Field(default=None, alias="deptId")
    # 要求这个人第一次登录后先改密码（管理员给别人设初始密码时勾选）。
    must_change_password: bool = Field(default=False, alias="mustChangePassword")
    handoff_staff: bool = Field(default=False, alias="handoffStaff")


class UserPatch(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    name: str | None = None
    role: str | None = None
    dept_id: str | None = Field(default=None, alias="deptId")
    status: str | None = None
    password: str | None = None
    must_change_password: bool | None = Field(default=None, alias="mustChangePassword")
    handoff_staff: bool | None = Field(default=None, alias="handoffStaff")


class DepartmentIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    name: str
    parent_id: str | None = Field(default=None, alias="parentId")


class DepartmentPatch(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    name: str | None = None
    parent_id: str | None = Field(default=None, alias="parentId")


def me_out(user: User) -> dict:
    return {
        "id": user.id,
        "account": user.account,
        "name": user.name,
        "role": user.role,
        "roleLabel": ROLE_LABELS[user.role],
        "deptId": user.dept_id,
        "deptName": user.dept_name,
        "mustChangePassword": user.must_change_password,
        "handoffStaff": user.is_handoff_staff,
    }


def _clean_text(value: str, label: str, limit: int) -> str:
    text = value.strip()
    if not text or len(text) > limit:
        raise AppError(f"{label}需要在 1 到 {limit} 个字符之间")
    return text


@router.post("/auth/login")
def login_route(payload: LoginIn, request: Request, response: Response) -> dict:
    where = f"来自 {request.client.host}" if request.client else "来源未知"
    try:
        user = login(payload.account, payload.password)
    except LoginFailed as error:
        # 登录失败也记审计：时间、填的账号、原因、来源 IP（绝不记密码）。
        audit.record(
            None, "登录失败", "login", "", payload.account.strip()[:60], f"{error.reason}；{where}",
            actor_name=payload.account.strip() or "（空账号）",
        )
        raise
    audit.record(user, "登录成功", "login", user.id, user.account, where)
    token, expires = create_session(user.id)
    # HttpOnly：页面上的脚本读不到这个 Cookie；SameSite=Lax：别的网站发起的请求不会带上它。
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=SESSION_DAYS * 24 * 3600,
        expires=expires.astimezone(timezone.utc),
        httponly=True,
        samesite="lax",
        path="/",
    )
    return {"user": me_out(user), "token": token, "expiresAt": expires.isoformat(timespec="seconds")}


@router.post("/auth/logout")
def logout_route(response: Response, token: str | None = Depends(session_token)) -> dict:
    if token:
        delete_session(token)
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"loggedOut": True}


@router.get("/auth/session")
def read_session(token: str | None = Depends(session_token)) -> dict:
    """页面启动时问一句「我登录了吗」：没登录也返回 200（user 为空），免得浏览器控制台出现一条红色的 401。"""
    user = user_from_token(token) if token else None
    return {"user": me_out(user) if user else None}


@router.get("/me")
def read_me(user: User = Depends(current_user)) -> dict:
    return me_out(user)


@router.post("/me/password")
def change_password(
    payload: PasswordIn,
    user: User = Depends(current_user),
    token: str | None = Depends(session_token),
) -> dict:
    stored = get_password_hash(user.id)
    if stored is None or not verify_password(payload.old_password, stored):
        raise AppError("原密码不对", 400)
    if payload.new_password == payload.old_password:
        raise AppError("新密码不能和原密码一样", 400)
    # 改密码的同时会清掉「必须改密码」标记（见 update_user）。
    update_user(user.id, {"password": payload.new_password})
    # 改完密码，其他地方登录的会话全部失效，只保留当前这个。
    delete_user_sessions(user.id, keep_token=token)
    audit.record(user, "修改自己的密码", "user", user.id, user.name)
    return {"changed": True}


@router.get("/users")
def read_users(_user: User = Depends(require_role("admin"))) -> list[dict]:
    return list_users()


@router.post("/users")
def create_user_route(payload: UserIn, user: User = Depends(require_role("admin"))) -> dict:
    account = _clean_text(payload.account, "账号", 40)
    name = _clean_text(payload.name, "姓名", 40)
    created = create_user(
        account, name, payload.password, payload.role, payload.dept_id, payload.must_change_password,
        payload.handoff_staff,
    )
    audit.record(user, "创建成员", "user", created["id"], name, f"账号 {account}，角色 {ROLE_LABELS[payload.role]}")
    return created


@router.patch("/users/{user_id}")
def patch_user(user_id: str, payload: UserPatch, user: User = Depends(require_role("admin"))) -> dict:
    existing = get_user(user_id)
    if existing is None:
        raise AppError("用户不存在", 404)
    changes: dict = {}
    notes: list[str] = []
    if payload.name is not None:
        changes["name"] = _clean_text(payload.name, "姓名", 40)
    if payload.role is not None:
        if payload.role not in ROLES:
            raise AppError("请选择角色")
        changes["role"] = payload.role
        if payload.role != existing["role"]:
            notes.append(f"角色改为 {ROLE_LABELS[payload.role]}")
    if "dept_id" in payload.model_fields_set:
        changes["deptId"] = payload.dept_id
        notes.append("调整了部门")
    if payload.status is not None:
        if payload.status not in {"active", "disabled"}:
            raise AppError("状态只能是启用或停用")
        changes["status"] = payload.status
        if payload.status != existing["status"]:
            notes.append("启用" if payload.status == "active" else "停用")
    if payload.password:
        changes["password"] = payload.password
        notes.append("重置了密码")
    if payload.must_change_password is not None:
        changes["mustChangePassword"] = payload.must_change_password
        if payload.must_change_password:
            notes.append("要求下次登录先改密码")
    if payload.handoff_staff is not None:
        changes["handoffStaff"] = payload.handoff_staff
        if payload.handoff_staff != existing.get("handoffStaff", False):
            notes.append("设为人工客服" if payload.handoff_staff else "取消人工客服")
    updated = update_user(user_id, changes)
    # 停用、改密码后，这个人已有的登录立刻失效。
    if updated["status"] != "active" or payload.password:
        delete_user_sessions(user_id)
    audit.record(user, "修改成员", "user", user_id, updated["name"], "；".join(notes))
    return updated


@router.get("/departments")
def read_departments(_user: User = Depends(current_user)) -> list[dict]:
    return list_departments()


@router.post("/departments")
def create_department_route(payload: DepartmentIn, user: User = Depends(require_role("admin"))) -> dict:
    name = _clean_text(payload.name, "部门名称", 40)
    created = create_department(name, payload.parent_id)
    audit.record(user, "创建部门", "department", created["id"], name)
    return created


@router.patch("/departments/{dept_id}")
def patch_department(dept_id: str, payload: DepartmentPatch, user: User = Depends(require_role("admin"))) -> dict:
    name = _clean_text(payload.name, "部门名称", 40) if payload.name is not None else None
    updated = update_department(
        dept_id, name, payload.parent_id, set_parent="parent_id" in payload.model_fields_set
    )
    audit.record(user, "修改部门", "department", dept_id, updated["name"])
    return updated


@router.delete("/departments/{dept_id}")
def remove_department(dept_id: str, user: User = Depends(require_role("admin"))) -> dict:
    name = next((item["name"] for item in list_departments() if item["id"] == dept_id), "")
    delete_department(dept_id)
    audit.record(user, "删除部门", "department", dept_id, name)
    return {"deleted": True}


@router.get("/directory")
def read_directory(_user: User = Depends(current_user)) -> dict:
    """部门和启用中成员的简要名单（不含账号和角色），用来选「可见范围」和「协作者」。"""
    return {
        "departments": [{"id": item["id"], "name": item["name"], "parentId": item["parentId"]} for item in list_departments()],
        "users": [
            {"id": item["id"], "name": item["name"], "deptId": item["deptId"], "deptName": item["deptName"]}
            for item in list_users()
            if item["status"] == "active"
        ],
    }


@router.get("/audit-logs")
def read_audit_logs(
    q: str | None = None,
    action: str | None = None,
    since: str | None = None,
    until: str | None = None,
    limit: int = Query(default=200, ge=1, le=500),
    _user: User = Depends(require_role("admin")),
) -> list[dict]:
    return audit.list_audit(q=q, action=action, limit=limit, since=since, until=until)


@router.get("/audit-logs/export")
def export_audit_logs(
    q: str | None = None,
    action: str | None = None,
    since: str | None = None,
    until: str | None = None,
    user: User = Depends(require_role("admin")),
) -> RawResponse:
    """把当前筛选结果导出成 CSV 下载（仅管理员）。导出这个动作本身也会记进审计日志。"""
    text, count = audit.export_csv(q=q, action=action, since=since, until=until)
    conditions = "；".join(
        f"{label} {value}" for label, value in (("关键词", q), ("动作", action), ("从", since), ("到", until)) if value
    )
    audit.record(user, "导出审计日志", "audit", "", "审计日志", f"{count} 行" + (f"（{conditions}）" if conditions else ""))
    filename = f"audit-logs-{datetime.now().strftime('%Y%m%d-%H%M%S')}.csv"
    return RawResponse(
        content=text.encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"},
    )
