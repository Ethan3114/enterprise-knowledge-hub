"""对外访问（M5）的 HTTP 接口：分享链接、API 密钥、OpenAI 兼容的对话接口。

管理（需要登录，权限和「修改这个应用」一致）：
  GET/POST /api/apps/{id}/share-links、PATCH/DELETE /api/apps/{id}/share-links/{link_id}
  GET/POST /api/apps/{id}/api-keys、PATCH/DELETE /api/apps/{id}/api-keys/{key_id}
免登录（凭链接码）：
  GET /api/share/{token}          链接对应的应用信息（名字、开场白、表单、推荐问题）
  POST /api/share/{token}/ask     提问（流式）
  POST /api/share/{token}/resume  Chat Flow / Agent 停下来等答复后，凭「续答凭证」继续（B1）
对外 API（凭密钥，不走登录）：
  POST /v1/chat/completions       OpenAI 兼容，支持 stream
  POST /v1/runs/{run_id}/resume   Chat Flow / Agent 停下来后，凭 resume_token 继续（B1，见 external_pause.py）
  GET  /v1/models                 这个密钥能用的「模型」（其实就是它绑定的那个应用）

安全：密钥/链接码只存哈希；认证失败、每个密钥每分钟调用数、每天 token 额度、分享链接每个访客每分钟提问数都有限制；
返回内容只有回答和引用的文档名/位置，不含提示词、模型配置、工具配置；日志里不记密钥。
"""

import json
import os
import time
import uuid
from collections.abc import Iterator

from fastapi import APIRouter, Body, Depends, Request
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from . import access, audit, external_store, rate_limit
from .auth import User, require_role
from .errors import AppError, redact
from .external_pause import action_from_events, fallback_text
from .external_run import guest_user, runnable_app
from .guest_run import iter_guest_run, normalize_policy, resume_guest_run
from .routes_apps import _editable_row, _sse

router = APIRouter(prefix="/api")
v1 = APIRouter(prefix="/v1")
EDITORS = access.APP_EDIT_ROLES


def _env_int(name: str, default: int) -> int:
    try:
        return max(1, int(os.environ.get(name, default)))
    except ValueError:
        return default


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


# ---------- 管理：分享链接 ----------


class LinkIn(CamelModel):
    name: str = ""
    # 有效天数，不填 = 永久有效；使用次数上限，不填 = 不限。
    expires_in_days: int | None = 7
    max_uses: int | None = None
    # 匿名访问时「会改数据的工具」怎么处理（只对 Agent / Chat Flow 有意义）：off 关闭 / confirm 每次都要访客确认。
    write_tools: str = "off"


def _checked_policy(value: str) -> str:
    if value not in ("off", "confirm"):
        raise AppError("访客改数据只能是「不允许」或「每次都要访客自己点确认」")
    return normalize_policy(value)


@router.get("/apps/{app_id}/share-links")
def read_links(app_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    _editable_row(app_id, user)
    return {"items": external_store.list_links(app_id)}


@router.post("/apps/{app_id}/share-links")
def create_link(app_id: str, payload: LinkIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = _editable_row(app_id, user)
    policy = _checked_policy(payload.write_tools)
    link = external_store.create_link(app_id, payload.name, payload.expires_in_days, payload.max_uses, user, write_tools=policy)
    audit.record(user, "创建分享链接", "app", app_id, row["name"],
                 f"备注：{link['name'] or '无'}，有效期 {payload.expires_in_days or '永久'} 天，匿名写操作：{policy}")
    return link


class LinkPatchIn(CamelModel):
    # 不传的字段保持原样。清空有效期或次数要显式打开对应的开关，避免和「没填」混在一起。
    expires_in_days: int | None = None
    clear_expiry: bool = False
    max_uses: int | None = None
    clear_max_uses: bool = False
    write_tools: str | None = None


@router.patch("/apps/{app_id}/share-links/{link_id}")
def patch_link(app_id: str, link_id: str, payload: LinkPatchIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    """改有效期、次数，以及访客能不能改数据。链接码不变，已经发出去的网址还能用。"""
    row = _editable_row(app_id, user)
    policy = _checked_policy(payload.write_tools) if payload.write_tools is not None else None
    link = external_store.update_link(
        app_id, link_id, expires_in_days=payload.expires_in_days, clear_expiry=payload.clear_expiry,
        max_uses=payload.max_uses, clear_max_uses=payload.clear_max_uses, write_tools=policy,
    )
    if link is None:
        raise AppError("链接不存在或已经撤销", 404)
    audit.record(
        user, "修改分享链接", "app", app_id, row["name"],
        f"备注：{link['name'] or '无'}，访客改数据：{link['writeTools']}",
    )
    return link


@router.delete("/apps/{app_id}/share-links/{link_id}")
def revoke_link(app_id: str, link_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = _editable_row(app_id, user)
    if not external_store.revoke_link(app_id, link_id):
        raise AppError("链接不存在或已经撤销", 404)
    audit.record(user, "撤销分享链接", "app", app_id, row["name"])
    return {"ok": True}


# ---------- 管理：API 密钥 ----------


class KeyIn(CamelModel):
    name: str
    daily_token_quota: int | None = None
    rate_limit_per_min: int = external_store.DEFAULT_RATE_PER_MIN
    write_tools: str = "off"


class KeyPatchIn(CamelModel):
    daily_token_quota: int | None = None
    rate_limit_per_min: int = external_store.DEFAULT_RATE_PER_MIN
    # 不传就保持原来的策略。默认仍然是不允许访客改数据。
    write_tools: str | None = None


@router.get("/apps/{app_id}/api-keys")
def read_keys(app_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    _editable_row(app_id, user)
    return {"items": external_store.list_api_keys(app_id)}


@router.post("/apps/{app_id}/api-keys")
def create_key(app_id: str, payload: KeyIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    """创建密钥。明文密钥只在这个响应里出现一次，之后任何接口都查不到。"""
    row = _editable_row(app_id, user)
    policy = _checked_policy(payload.write_tools)
    key, plaintext = external_store.create_api_key(
        app_id, payload.name, payload.daily_token_quota, payload.rate_limit_per_min, user, write_tools=policy
    )
    audit.record(user, "创建 API 密钥", "app", app_id, row["name"], f"名称：{key['name']}（{key['masked']}），匿名写操作：{policy}")
    return {"key": key, "secret": plaintext}


@router.patch("/apps/{app_id}/api-keys/{key_id}")
def patch_key(app_id: str, key_id: str, payload: KeyPatchIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = _editable_row(app_id, user)
    key = external_store.get_api_key(app_id, key_id)
    if key is None or key["revoked_at"]:
        raise AppError("密钥不存在或已吊销", 404)
    policy = _checked_policy(payload.write_tools) if payload.write_tools is not None else None
    external_store.update_api_key(key_id, payload.daily_token_quota, payload.rate_limit_per_min, write_tools=policy)
    detail = f"{key['name']}（{key['key_prefix']}····{key['key_hint']}）"
    if policy is not None:
        detail += f"，访客改数据：{policy}"
    audit.record(user, "修改 API 密钥限额", "app", app_id, row["name"], detail)
    return next(item for item in external_store.list_api_keys(app_id) if item["id"] == key_id)


@router.delete("/apps/{app_id}/api-keys/{key_id}")
def revoke_key(app_id: str, key_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = _editable_row(app_id, user)
    key = external_store.get_api_key(app_id, key_id)
    if key is None or not external_store.revoke_api_key(app_id, key_id):
        raise AppError("密钥不存在或已吊销", 404)
    audit.record(user, "吊销 API 密钥", "app", app_id, row["name"], f"{key['name']}（{key['key_prefix']}····{key['key_hint']}）")
    return {"ok": True}


# ---------- 免登录：分享链接 ----------

SHARE_BAD = "share-bad:"


def _usable_link(token: str, request: Request, *, resuming: bool = False):
    """凭链接码找到可用的链接。猜链接码太频繁会被限流；失效的链接给出具体原因。
    resuming：续答一次已经开始的运行不再占用次数，所以「次数已用完」的链接也允许续答（撤销、过期仍然拒绝）。"""
    ip = client_ip(request)
    if rate_limit.peek(SHARE_BAD + ip, _env_int("HUB_SHARE_BAD_PER_MIN", 20)):
        raise AppError("尝试太频繁，请稍后再试", 429)
    link = external_store.find_link(token)
    if link is None:
        rate_limit.hit(SHARE_BAD + ip, 10**6)
        raise AppError("链接无效或已失效", 404)
    status = external_store.link_status(link)
    messages = {"revoked": "这个链接已被撤销", "expired": "这个链接已过期", "used_up": "这个链接的使用次数已用完"}
    if status != "active" and not (resuming and status == "used_up"):
        raise AppError(messages[status], 410)
    return link


class ShareAskIn(CamelModel):
    question: str = ""
    fields: dict = Field(default_factory=dict)
    history: list[dict] = Field(default_factory=list)


@router.get("/share/{token}")
def read_share(token: str, request: Request) -> dict:
    link = _usable_link(token, request)
    try:
        app, config, _version = runnable_app(link["app_id"])
    except AppError as error:
        raise AppError("这个应用已下线", 410) from error
    external_store.record_view(link["id"])
    remaining = None if link["max_uses"] is None else max(0, link["max_uses"] - link["uses"])
    experience = config["experience"]
    return {
        "name": app["name"],
        "description": app["description"],
        "icon": app["icon"],
        "color": app["color"],
        "fields": config["fields"],
        "opening": experience["opening"],
        "suggestions": experience["suggestions"],
        "outputFormat": experience["outputFormat"],
        "remainingUses": remaining,
        "expiresAt": link["expires_at"],
    }


@router.post("/share/{token}/ask")
def ask_share(token: str, payload: ShareAskIn, request: Request) -> StreamingResponse:
    link = _usable_link(token, request)
    allowed, wait = rate_limit.hit(
        f"share:{link['id']}:{client_ip(request)}", _env_int("HUB_SHARE_RATE_PER_MIN", 20)
    )
    if not allowed:
        raise AppError(f"提问太频繁，请 {wait} 秒后再试", 429)
    try:
        app, config, version = runnable_app(link["app_id"])
    except AppError as error:
        raise AppError("这个应用已下线", 410) from error
    if not external_store.claim_use(link["id"]):
        raise AppError("这个链接的使用次数已用完", 410)
    guest = guest_user("share", link["id"], "分享链接访客")
    return _sse(
        iter_guest_run(
            app, config, version, question=payload.question, fields=payload.fields, history=payload.history,
            guest=guest, channel="share", source_id=link["id"], write_tools=link["write_tools"],
        )
    )


class ShareResumeIn(CamelModel):
    run_id: str
    resume_token: str
    approve: bool | None = None
    answer: dict | None = None
    choice: str | None = None
    note: str = ""


@router.post("/share/{token}/resume")
def resume_share(token: str, payload: ShareResumeIn, request: Request) -> StreamingResponse:
    """访客答复了表单 / 选择 / 确认卡片：凭续答凭证继续自己的那次运行。不占用链接的使用次数，但有独立的限流。"""
    link = _usable_link(token, request, resuming=True)
    allowed, wait = rate_limit.hit(
        f"share-resume:{link['id']}:{client_ip(request)}", _env_int("HUB_SHARE_RESUME_PER_MIN", 30)
    )
    if not allowed:
        raise AppError(f"操作太频繁，请 {wait} 秒后再试", 429)
    try:
        app, _config, _version = runnable_app(link["app_id"])
    except AppError as error:
        raise AppError("这个应用已下线", 410) from error
    guest = guest_user("share", link["id"], "分享链接访客")
    events = resume_guest_run(
        app, run_id=payload.run_id, token=payload.resume_token,
        payload={"approve": payload.approve, "answer": payload.answer, "choice": payload.choice, "note": payload.note},
        guest=guest, channel="share", source_id=link["id"],
    )
    return _sse(events)


# ---------- 对外 API：OpenAI 兼容 ----------


def openai_error(status: int, message: str, code: str, kind: str = "invalid_request_error", headers: dict | None = None):
    return JSONResponse(
        {"error": {"message": message, "type": kind, "code": code}}, status_code=status, headers=headers or {}
    )


def authenticate(request: Request):
    """校验 Authorization: Bearer 密钥。成功返回密钥行；失败返回 OpenAI 格式的错误响应。
    不管是格式不对、不存在还是已吊销，对外都是同一句话，不透露哪一种。认证失败太频繁的 IP 会被暂时拦住。"""
    ip = client_ip(request)
    if rate_limit.peek("api-bad:" + ip, _env_int("HUB_API_BAD_PER_MIN", 10)):
        return openai_error(429, "认证失败次数过多，请稍后再试", "too_many_auth_failures", "rate_limit_error", {"Retry-After": "60"})
    header = request.headers.get("authorization", "")
    token = header[7:].strip() if header.lower().startswith("bearer ") else ""
    key = external_store.authenticate_key(token) if token else None
    if key is None:
        rate_limit.hit("api-bad:" + ip, 10**6)
        return openai_error(401, "API 密钥无效或已被吊销", "invalid_api_key", "authentication_error")
    return key


def check_limits(key):
    """每分钟次数和每天 token 额度。超了返回 429 响应，没超返回 None。"""
    allowed, wait = rate_limit.hit(f"api-key:{key['id']}", key["rate_limit_per_min"])
    if not allowed:
        return openai_error(
            429, f"调用太频繁，每分钟最多 {key['rate_limit_per_min']} 次，请 {wait} 秒后重试", "rate_limit_exceeded",
            "rate_limit_error", {"Retry-After": str(wait)},
        )
    quota = key["daily_token_quota"]
    if quota is not None and external_store.tokens_today(key["id"]) >= quota:
        return openai_error(429, "今天的 token 额度已用完，明天再试或联系管理员调高额度", "insufficient_quota", "insufficient_quota")
    return None


def _text_of(content) -> str:
    """OpenAI 的 content 可以是字符串，也可以是 [{type: "text", text: ...}] 的分段，这里统一取成文字。"""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(part.get("text", "") for part in content if isinstance(part, dict) and part.get("type") == "text")
    return ""


def parse_chat_body(payload: dict) -> tuple[str, list[dict], dict, bool, bool]:
    messages = payload.get("messages")
    if not isinstance(messages, list) or not messages:
        raise AppError("messages 不能为空")
    texts = [
        {"role": item.get("role"), "content": _text_of(item.get("content"))}
        for item in messages if isinstance(item, dict)
    ]
    # system 消息一律忽略：提示词只能由应用自己的配置决定，调用方不能改写。
    chat = [item for item in texts if item["role"] in {"user", "assistant"}]
    if not chat or chat[-1]["role"] != "user" or not chat[-1]["content"].strip():
        raise AppError("最后一条消息必须是用户的提问（role = user）")
    fields = payload.get("fields") if isinstance(payload.get("fields"), dict) else {}
    options = payload.get("stream_options") if isinstance(payload.get("stream_options"), dict) else {}
    return chat[-1]["content"], chat[:-1], fields, bool(payload.get("stream")), bool(options.get("include_usage"))


def _chunk(completion_id: str, created: int, model: str, delta: dict, finish: str | None) -> str:
    body = {
        "id": completion_id, "object": "chat.completion.chunk", "created": created, "model": model,
        "choices": [{"index": 0, "delta": delta, "finish_reason": finish}],
    }
    return f"data: {json.dumps(body, ensure_ascii=False)}\n\n"


@v1.post("/chat/completions")
def chat_completions(request: Request, payload: dict = Body(...)):
    key = authenticate(request)
    if isinstance(key, JSONResponse):
        return key
    limited = check_limits(key)
    if limited is not None:
        return limited
    try:
        question, history, fields, stream, include_usage = parse_chat_body(payload)
        app, config, version = runnable_app(key["app_id"])
        guest = guest_user("api", key["id"], f"API：{key['name']}")
        events = iter_guest_run(
            app, config, version, question=question, fields=fields, history=history, guest=guest, channel="api",
            source_id=key["id"], write_tools=key["write_tools"],
        )
        first = next(events, None)  # 先启动一步：开始回答前的错误（比如缺少必填项）能返回正确的状态码
    except AppError as error:
        return openai_error(error.status_code, error.message, "invalid_request")
    return _respond(key, _prepend(first, events), app["name"], stream, include_usage)


class RunResumeIn(BaseModel):
    resume_token: str = ""
    approve: bool | None = None
    answer: dict | None = None
    choice: str | None = None
    note: str = ""
    stream: bool = False


@v1.post("/runs/{run_id}/resume")
def resume_run(run_id: str, request: Request, payload: RunResumeIn):
    """流程 / Agent 停下来后继续。必须同时有 API 密钥（Authorization）和这次运行的 resume_token。"""
    key = authenticate(request)
    if isinstance(key, JSONResponse):
        return key
    limited = check_limits(key)
    if limited is not None:
        return limited
    try:
        app, _config, _version = runnable_app(key["app_id"])
        guest = guest_user("api", key["id"], f"API：{key['name']}")
        events = resume_guest_run(
            app, run_id=run_id, token=payload.resume_token,
            payload={"approve": payload.approve, "answer": payload.answer, "choice": payload.choice, "note": payload.note},
            guest=guest, channel="api", source_id=key["id"],
        )
    except AppError as error:
        return openai_error(error.status_code, error.message, "invalid_request")
    return _respond(key, events, app["name"], payload.stream, False)


def _prepend(first: dict | None, events: Iterator[dict]) -> Iterator[dict]:
    if first is not None:
        yield first
    yield from events


def _respond(key, events: Iterator[dict], model_name: str, stream: bool, include_usage: bool):
    completion_id, created = f"chatcmpl-{uuid.uuid4().hex[:24]}", int(time.time())
    if not stream:
        return _complete(key, events, completion_id, created, model_name)

    def generate() -> Iterator[str]:
        usage = {"prompt_tokens": 0, "completion_tokens": 0}
        failed = False
        pending: dict | None = None
        paused: dict | None = None
        try:
            yield _chunk(completion_id, created, model_name, {"role": "assistant", "content": ""}, None)
            for event in events:
                if event["type"] == "token":
                    yield _chunk(completion_id, created, model_name, {"content": event["text"]}, None)
                elif event["type"] in ("input_required", "confirm_required"):
                    pending = event
                elif event["type"] == "paused":
                    paused = event
                elif event["type"] == "done":
                    usage = {"prompt_tokens": event["promptTokens"], "completion_tokens": event["completionTokens"]}
                elif event["type"] == "error":
                    failed = True
                    error = {"error": {"message": event["message"], "type": "server_error", "code": "answer_failed"}}
                    yield f"data: {json.dumps(error, ensure_ascii=False)}\n\n"
            if not failed:
                yield _chunk(completion_id, created, model_name, {}, "stop")
                action = action_from_events(pending, paused)
                if action is not None:
                    # 停下来等人：finish_reason 之后多发一个没有 choices 的块，客户端据此知道要继续。
                    extra = {
                        "id": completion_id, "object": "chat.completion.chunk", "created": created, "model": model_name,
                        "choices": [], "requires_action": action,
                    }
                    yield f"data: {json.dumps(extra, ensure_ascii=False)}\n\n"
                if include_usage:
                    final = {
                        "id": completion_id, "object": "chat.completion.chunk", "created": created, "model": model_name,
                        "choices": [], "usage": {**usage, "total_tokens": sum(usage.values())},
                    }
                    yield f"data: {json.dumps(final)}\n\n"
            yield "data: [DONE]\n\n"
        finally:
            external_store.add_usage(key["id"], sum(usage.values()))

    return StreamingResponse(generate(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})


def _complete(key, events: Iterator[dict], completion_id: str, created: int, model_name: str):
    pieces: list[str] = []
    citations: list[dict] = []
    usage = {"prompt_tokens": 0, "completion_tokens": 0}
    error = None
    pending: dict | None = None
    paused: dict | None = None
    try:
        for event in events:
            if event["type"] == "token":
                pieces.append(event["text"])
            elif event["type"] in ("input_required", "confirm_required"):
                pending = event
            elif event["type"] == "paused":
                paused = event
            elif event["type"] == "citations":
                citations = [
                    {"documentName": item.get("documentName", ""), "location": item.get("location", "")}
                    for item in event.get("items", [])
                ]
            elif event["type"] == "done":
                usage = {"prompt_tokens": event["promptTokens"], "completion_tokens": event["completionTokens"]}
            elif event["type"] == "error":
                error = event["message"]
    except AppError as exc:
        error = exc.message
    except Exception as exc:  # noqa: BLE001
        error = redact(str(exc))
    external_store.add_usage(key["id"], sum(usage.values()))
    if error:
        return openai_error(500, error, "answer_failed", "server_error")
    content = "".join(pieces).strip()
    action = action_from_events(pending, paused)
    if action is not None and not content:
        content = fallback_text(action)
    body = {
        "id": completion_id,
        "object": "chat.completion",
        "created": created,
        "model": model_name,
        "choices": [{"index": 0, "message": {"role": "assistant", "content": content}, "finish_reason": "stop"}],
        "usage": {**usage, "total_tokens": sum(usage.values())},
        "citations": citations,
    }
    if action is not None:
        body["requires_action"] = action
    return body


@v1.get("/models")
def list_models(request: Request):
    key = authenticate(request)
    if isinstance(key, JSONResponse):
        return key
    try:
        app, _config, _version = runnable_app(key["app_id"])
    except AppError as error:
        return openai_error(error.status_code, error.message, "invalid_request")
    return {"object": "list", "data": [{"id": app["name"], "object": "model", "created": 0, "owned_by": "knowledge-hub"}]}
