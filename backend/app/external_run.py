"""对外调用（API、分享链接）回答一个问题。

和工作台共用同一套回答引擎，区别只有三点：
  1. 提问人是一个「访客」账号（没有部门、没有任何知识库权限）。检索时按访客身份过滤，
     所以限定了部门可见的文档，对外永远检索不到——对外只会用到公开资料；
  2. 只能用「已发布的线上版本」，应用下线后立刻失效；
  3. Agent 应用不开放：它需要「等待确认」的对话来承载，而且会真正执行工具，对外暂不支持。
日志记在 api / share 渠道，算业务数据，但不算「活跃用户」。
"""

from collections.abc import Iterator

from .app_engine import _iter_stateless
from .app_store import get_app, get_app_row
from .app_versions import live_config, live_version_number
from .auth import User
from .errors import AppError

MAX_QUESTION = 4000
MAX_HISTORY = 20


def guest_user(kind: str, ident: str, label: str) -> User:
    """kind 是 api 或 share；日志里的 user_id 形如 api:<密钥编号>，看板据此把它们排除在「活跃用户」之外。"""
    return User(
        id=f"{kind}:{ident}", account=f"{kind}-guest", name=label, role="user", dept_id=None, dept_name="",
        status="active", must_change_password=False,
    )


def runnable_app(app_id: str) -> tuple[dict, dict, int]:
    """取对外可用的应用和线上配置。没发布、不存在、是 Agent 都拒绝。"""
    row = get_app_row(app_id)
    if row is None or row["status"] != "published":
        raise AppError("这个应用当前没有上线", 404)
    app = get_app(app_id)
    assert app is not None
    if app["type"] == "agent":
        raise AppError("Agent 应用暂不支持对外 API 和分享链接", 400)
    config = live_config(app_id)
    if config is None:
        raise AppError("这个应用当前没有上线", 404)
    return app, config, live_version_number(app_id)


def clean_history(history: list[dict]) -> list[dict]:
    """只留最近几条文字消息；对外传进来的历史一律当作「已成功」的普通问答。"""
    cleaned = []
    for item in history[-MAX_HISTORY:]:
        role, content = item.get("role"), item.get("content")
        if role in {"user", "assistant"} and isinstance(content, str) and content.strip():
            cleaned.append({"role": role, "content": content[:4000], "status": "success"})
    return cleaned


def iter_external(
    app: dict, config: dict, version: int, *, question: str, fields: dict, history: list[dict], guest: User, channel: str
) -> Iterator[dict]:
    from .dialogue import previous_exchange

    question = question.strip()
    if len(question) > MAX_QUESTION:
        raise AppError(f"问题不能超过 {MAX_QUESTION} 个字符")
    yield from _iter_stateless(
        app, config, question=question, fields=fields, knowledge_base_ids=None, model_config_id=None,
        previous=previous_exchange(clean_history(history)), user=guest, log_prefix="", channel=channel,
        app_version=version,
    )
