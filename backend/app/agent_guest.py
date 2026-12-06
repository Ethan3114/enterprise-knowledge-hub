"""Agent 应用的匿名访问（分享链接 / 对外 API）。

和对话里的 Agent 共用同一个循环（agent_engine.AgentRun），区别：
  1. 没有对话：运行进度存在 guest_runs.state（不是 agent_runs），转人工不落转人工记录；
  2. 会改数据的工具按链接 / 密钥上的「匿名写操作」策略处理：off 不提供给模型，confirm 每次都要访问者确认；
  3. 暂停后只能凭「续答凭证」继续（凭证的发放和校验在 guest_run.py / guest_store.py）。
事件和对话里完全一致：route / step / token / confirm_required / paused / done / error。
"""

import time
from collections.abc import Iterator

from . import guest_store
from .agent_engine import (
    AgentRun,
    TurnOutput,
    _error_message,
    _outcome_hint,
    _precheck,
    _route,
    history_messages,
    new_state,
)
from .app_engine import TurnPlan, _log, prepare_turn
from .dialogue import _bundle
from .errors import AppError
from .store import new_id


def iter_agent_guest(app: dict, config: dict, version: int, *, question: str, fields: dict, history: list[dict], user,
                     channel: str, source_id: str, write_tools: str) -> Iterator[dict]:
    plan = prepare_turn(app, config, question=question, fields=fields, knowledge_base_ids=None, model_config_id=None,
                        user=user, app_version=version)
    plan.log_channel = channel
    yield _route(plan)
    output = TurnOutput()
    started = time.perf_counter()
    run_id = new_id()
    try:
        yield from _precheck(plan, output)
        if output.pieces:
            yield {"type": "citations", "items": []}
            yield from _finish(plan, run_id, output, started, 0, None)
            return
        guest = {"writeTools": write_tools}
        state = new_state(plan, history_messages(history, config["agent"]["historyTurns"]), 1, guest)
        run = AgentRun(plan, state, run_id, debug=False)
        yield from _drive(run, run.events(), plan, started, channel, source_id)
    except Exception as error:
        message = _error_message(error)
        output.steps.fail_open_steps(message)
        _log(plan, "", None, "failed", message, int((time.perf_counter() - started) * 1000), output, channel=channel)
        yield {"type": "error", "message": message}


def resume_agent_guest(row: dict, approve: bool, user, app: dict) -> Iterator[dict]:
    """访问者点了「确认」或「取消」：从暂停处继续。row 是 guest_store.verify 返回的那一行（含进度）。"""
    state = row["state"]
    if not state:
        raise AppError("这次运行已经结束，不能再续答", 409)
    provider, model = _bundle(state["modelId"], "llm", "对话")
    plan = TurnPlan(
        app, state["config"], state["fields"], state["requestText"], state["kbIds"], provider, model, user,
        state["version"], attachment_names=state.get("attachmentNames", []), log_channel=row["channel"],
    )
    state["decision"] = "approve" if approve else "deny"
    run = AgentRun(plan, state, row["id"], debug=False)
    yield _route(plan)
    yield {"type": "resumed", "runId": row["id"], "approved": approve}
    yield from _drive(run, run.events(), plan, time.perf_counter(), row["channel"], row["source_id"])


def _drive(run: AgentRun, events: Iterator[dict], plan: TurnPlan, started: float, channel: str, source_id: str) -> Iterator[dict]:
    state = run.state

    def elapsed() -> int:
        return state["elapsedMs"] + int((time.perf_counter() - started) * 1000)

    try:
        yield from events
        if run.status == "waiting":
            state["elapsedMs"] = elapsed()
            guest_store.save_agent_state(run.run_id, plan.app["id"], channel, source_id, state)
            yield {"type": "paused", "runId": run.run_id}
            return
        run.output.outcome_hint = _outcome_hint(run)
        yield from _finish(plan, run.run_id, run.output, started, state["elapsedMs"], run)
    except GeneratorExit:
        run.output.steps.fail_open_steps("已中断")
        _log(plan, "", None, "cancelled", None, elapsed(), run.output, channel=channel)
        guest_store.finish(run.run_id, "cancelled")
        raise
    except Exception as error:
        message = _error_message(error)
        run.output.steps.fail_open_steps(message)
        _log(plan, "", None, "failed", message, elapsed(), run.output, channel=channel)
        guest_store.finish(run.run_id, "failed")
        yield {"type": "error", "message": message}


def _finish(plan: TurnPlan, run_id: str, output: TurnOutput, started: float, base_ms: int, run: AgentRun | None) -> Iterator[dict]:
    duration_ms = base_ms + int((time.perf_counter() - started) * 1000)
    _log(plan, "", None, "success", None, duration_ms, output, channel=plan.log_channel)
    guest_store.finish(run_id, "done")
    yield {
        "type": "done", "runId": run_id,
        "promptTokens": int(output.usage.get("input_tokens") or 0),
        "completionTokens": int(output.usage.get("output_tokens") or 0),
        "durationMs": duration_ms,
    }

