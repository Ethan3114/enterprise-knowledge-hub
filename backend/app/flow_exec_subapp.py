"""子应用节点：调用当前用户有权使用的已发布应用，传进映射后的问题与输入字段，取回运行结果。

强制约束：
  - 只允许调用已发布版本（live_config），禁止跑未发布草稿；
  - 严格沿用当前用户的应用权限（access.ensure_can_use）与知识库权限（ctx.user 透传给检索）；
  - 维护 callStack 防止直接或间接递归，并限制最大嵌套深度。
"""

from __future__ import annotations

from collections.abc import Iterator

from . import access
from .app_engine import TurnOutput, prepare_turn, run_turn
from .app_store import CANVAS_TYPES, get_app, get_app_row
from .errors import AppError
from .flow_exec_common import ExecContext, NodeResult, clip
from .process_steps import StepLog
from .app_versions import live_config, live_version_number

MAX_SUBAPP_DEPTH = 5


def _consume_events(events: Iterator[dict]) -> tuple[str, list[dict]]:
    pieces: list[str] = []
    citations: list[dict] = []
    for event in events:
        kind = event.get("type")
        if kind == "token":
            pieces.append(str(event.get("text") or ""))
        elif kind == "citations":
            citations = list(event.get("items") or [])
        elif kind == "error":
            raise AppError(str(event.get("message") or "子应用运行出错"))
    return "".join(pieces).strip(), citations


def run_subapp(ctx: ExecContext, node: dict) -> Iterator[dict]:
    config = node["config"]
    target_id = str(config.get("appId") or "").strip()
    if not target_id:
        raise AppError("子应用节点还没有选择目标应用")
    row = get_app_row(target_id)
    if row is None:
        raise AppError("选择的子应用不存在或已被删除")
    if row["status"] != "published":
        raise AppError(f"子应用「{row['name']}」尚未发布，只能调用已发布版本")
    published = live_config(target_id)
    version = live_version_number(target_id)
    if published is None or version <= 0:
        raise AppError(f"子应用「{row['name']}」没有可用的已发布版本")
    if ctx.user is not None:
        access.ensure_can_use(ctx.user, row)

    parent_id = ctx.plan.app["id"] if ctx.plan and isinstance(ctx.plan.app, dict) else ""
    call_stack = list(ctx.state.get("callStack") or ([parent_id] if parent_id else []))
    if target_id in call_stack:
        raise AppError(f"检测到子应用「{row['name']}」的直接或间接递归调用，已阻止执行")
    if len(call_stack) >= MAX_SUBAPP_DEPTH:
        raise AppError(f"子应用嵌套层数超过上限（最多 {MAX_SUBAPP_DEPTH} 层），已阻止执行")

    app = get_app(target_id)
    assert app is not None
    question = ctx.pool.render(config.get("question", "")).strip()
    fields = {key: ctx.pool.render(val) for key, val in (config.get("fields") or {}).items()}
    next_stack = [*call_stack, target_id]

    if app["type"] in CANVAS_TYPES:
        from .flow_engine import FlowRun, new_state
        from .flow_entry import prepare
        from .store import new_id

        child_plan = prepare(
            app, published, question=question, fields=fields, upload_ids=[],
            user=ctx.user, version=version, channel="subapp",
        )
        child_state = new_state(published["flow"], child_plan, [], "subapp")
        child_state["callStack"] = next_stack
        child_run = FlowRun(child_plan, child_state, new_id(), debug=ctx.debug, auto=True)
        answer, citations = _consume_events(child_run.events())
    elif app["type"] == "simple":
        child_plan = prepare_turn(
            app, published, question=question, fields=fields,
            knowledge_base_ids=None, model_config_id=None, user=ctx.user, app_version=version,
        )
        output = TurnOutput(steps=StepLog())
        answer, citations = _consume_events(run_turn(child_plan, ("", ""), output))
    else:
        raise AppError(f"暂不支持把「{app['type']}」类型应用作为子应用调用")

    detail = f"调用「{app['name']}」v{version}"
    return NodeResult(
        {"回答": answer, "引用数量": str(len(citations))},
        detail=detail,
        output=clip(answer) or detail,
        inputs={"appId": target_id, "appName": app["name"], "version": version, "question": question, "fields": fields},
    )
    yield
