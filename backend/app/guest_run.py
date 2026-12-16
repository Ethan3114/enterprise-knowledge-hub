"""匿名访问者（分享链接 / 对外 API）运行三类应用的统一入口，并负责「续答凭证」。

  - 普通问答应用：和以前一样，一问一答；
  - Chat Flow / Agent：可能停下来等访问者填表、选择、确认。停下时发一张凭证（只在第一次暂停时给明文），
    访问者带着 runId + 凭证调用续答接口，才能继续自己的这次运行；
  - 运行结束（完成 / 出错 / 中断）凭证立即作废。
暂停事件（paused）在这里补上 resumeToken（第一次暂停才有）和 expiresAt。
"""

from collections.abc import Iterator
from itertools import chain

from . import guest_store
from .agent_guest import iter_agent_guest, resume_agent_guest
from .auth import User
from .errors import AppError
from .external_run import clean_history, iter_external
from .flow_entry import iter_flow_guest, resume_flow_run

WRITE_POLICIES = ("off", "confirm")
PAUSE_EVENTS = ("input_required", "confirm_required")


def normalize_policy(value: str | None) -> str:
    """匿名写操作策略只有两档；不认识的一律按最严格的「关闭」处理。"""
    return value if value in WRITE_POLICIES else "off"


def iter_guest_run(app: dict, config: dict, version: int, *, question: str, fields: dict, history: list[dict],
                   guest: User, channel: str, source_id: str, write_tools: str) -> Iterator[dict]:
    if app["type"] == "workflow":
        raise AppError("Workflow 不从对话开始，请在编排页运行调试")
    if app["type"] == "simple":
        yield from iter_external(app, config, version, question=question, fields=fields, history=history, guest=guest,
                                 channel=channel)
        return
    question = question.strip()
    if len(question) > 4000:
        raise AppError("问题不能超过 4000 个字符")
    guest_store.ensure_capacity(source_id)
    history = clean_history(history)
    policy = normalize_policy(write_tools)
    if app["type"] == "chatflow":
        events = iter_flow_guest(app, config, version, question=question, fields=fields, history=history, user=guest,
                                 channel=channel, write_tools=policy)
    else:
        events = iter_agent_guest(app, config, version, question=question, fields=fields, history=history, user=guest,
                                  channel=channel, source_id=source_id, write_tools=policy)
    yield from _with_credential(events, app, channel, source_id, presented_token=None)


def resume_guest_run(app: dict, *, run_id: str, token: str, payload: dict, guest: User, channel: str,
                     source_id: str) -> Iterator[dict]:
    """校验凭证后继续这次运行。凭证不对 / 过期 / 已结束都会直接抛错（还没有开始流式输出）。"""
    row = guest_store.verify(run_id, token, channel, source_id)
    if row["app_id"] != app["id"]:
        raise AppError("续答凭证无效", 403)
    # 校验之后任何一步失败（答复不合格：必填没填、选项不存在、缺 approve），运行都还停在原处，
    # 要把凭证恢复成可用，访客改了再交。
    try:
        if row["kind"] == "flow":
            events = resume_flow_run(run_id, payload, guest, app=app)
        else:
            approve = payload.get("approve")
            if not isinstance(approve, bool):
                raise AppError("请告诉我是确认还是取消（approve 为 true 或 false）")
            events = resume_agent_guest(row, approve, guest, app)
        first = next(events)
    except AppError:
        guest_store.reopen(run_id)
        raise
    return _with_credential(chain([first], events), app, channel, source_id, presented_token=token)


def _with_credential(events: Iterator[dict], app: dict, channel: str, source_id: str, *, presented_token: str | None) -> Iterator[dict]:
    kind = "flow" if app["type"] == "chatflow" else "agent"
    run_id = ""
    try:
        for event in events:
            if event.get("runId"):
                run_id = event["runId"]
            kind_of = event["type"]
            if kind_of == "paused":
                token, expires_at = guest_store.issue(run_id, kind, app["id"], channel, source_id)
                yield {**event, "resumeToken": token or presented_token, "expiresAt": expires_at}
                continue
            if kind_of in ("done", "error") and run_id:
                guest_store.finish(run_id, "done" if kind_of == "done" else "failed")
            yield event
    except GeneratorExit:
        if run_id:
            guest_store.finish(run_id, "cancelled")
        raise
