"""Chat Flow 的对外入口：对话里的一轮、画布整体调试、评测、用户答复后继续。

入口只负责「准备 + 落库」，真正按流程图一步步跑的是 flow_engine.FlowRun。每次运行在 flow_runs 里留一条记录：
  - 停下来等用户时存下完整进度（state），之后用 resume_flow_run 接着跑；
  - 跑完或出错时记下结果；同时写一条运行日志（对话日志、运营看板、评测都靠它）。
"""

import time
from collections.abc import Iterator

from . import agent_store, flow_store, run_expiry
from .app_engine import TurnPlan, _load_app, _log, build_request_text
from .app_store import CANVAS_TYPES, get_app
from .errors import AppError, redact
from .flow_engine import FlowRun, new_state, normalize_answer
from .flow_schema import normalize_flow, sync_start_fields
from .flow_service import live_refs
from .flow_validate import errors_only, validate_flow
from .store import (
    finish_message,
    get_model_bundle,
    insert_message,
    previous_messages,
    touch_conversation,
)
from .uploads import describe_uploads, load_attachments

HISTORY_PAIRS = 20


def knowledge_base_ids(flow: dict) -> list[str]:
    """流程里所有「知识库检索」节点用到的知识库（日志里显示、判断「没命中」用）。"""
    found: list[str] = []
    for node in flow["nodes"]:
        if node["type"] == "knowledge":
            found += [item for item in node["config"]["knowledgeBaseIds"] if item not in found]
    return found


def _model_label(flow: dict) -> str:
    for node in flow["nodes"]:
        model_id = node["config"].get("modelConfigId") if node["type"] in ("llm", "classify", "extract", "rewrite", "agent") else None
        bundle = get_model_bundle(model_id) if model_id else None
        if bundle:
            return bundle[1]["display_name"]
    return "（流程）"


def _history(rows: list[dict]) -> list[dict]:
    """过去成功的问答，给「AI 对话」节点按需带上。"""
    pairs: list[dict] = []
    pending_user: str | None = None
    for row in rows:
        if row["role"] == "user":
            pending_user = row["content"]
        elif row["role"] == "assistant" and row["status"] == "success" and pending_user is not None:
            pairs += [{"role": "user", "content": pending_user}, {"role": "assistant", "content": row["content"]}]
            pending_user = None
    return pairs[-HISTORY_PAIRS * 2:]


def ensure_runnable(flow: dict, app_id: str | None = None) -> None:
    """运行前再查一遍流程：发布之后模型、知识库、工具、子应用可能被删了。"""
    problems = errors_only(validate_flow(flow, live_refs(app_id)))
    if problems:
        shown = "；".join(item["message"] for item in problems[:3])
        more = f" 等共 {len(problems)} 处问题" if len(problems) > 3 else ""
        raise AppError(f"这条流程现在还不能运行：{shown}{more}", 409)


def prepare(app: dict, config: dict, *, question: str, fields: dict, upload_ids: list[str], user, version: int,
            channel: str = "", conversation_id: str | None = None, message_id: str | None = None) -> TurnPlan:
    flow = config["flow"]
    if not any(node["type"] == "start" for node in flow["nodes"]):
        raise AppError("这个流程没有「用户输入」，不能从对话或整体调试开始。定时和 Webhook 会各自触发。")
    ensure_runnable(flow, app.get("id"))
    request_text = build_request_text(config, fields, question, allow_empty_question=(app.get("type") == "workflow"))
    plan = TurnPlan(
        app, config, fields, request_text, knowledge_base_ids(flow), {}, {"id": "", "display_name": _model_label(flow)},
        user, version, conversation_id=conversation_id, message_id=message_id, log_channel=channel,
    )
    plan.question = (question or "").strip()
    plan.upload_ids = list(dict.fromkeys(upload_ids))
    plan.attachments, plan.attachment_names = load_attachments(upload_ids, user, config)
    plan.upload_files = describe_uploads(upload_ids, user, config)
    return plan


def _route(plan: TurnPlan, run_id: str) -> dict:
    return {"type": "route", "mode": "manual", "knowledgeBaseIds": plan.knowledge_base_ids, "appId": plan.app["id"], "runId": run_id}


# ---------- 对话里的一轮 ----------


def iter_flow_conversation_turn(app: dict, config: dict, version: int, conversation: dict, user, *, question: str,
                                fields: dict, upload_ids: list[str]) -> Iterator[dict]:
    conversation_id = conversation["id"]
    for waiting in flow_store.waiting_runs(conversation_id):
        flow_store.set_status(waiting["id"], "cancelled")
        agent_store.set_message_status(waiting["message_id"], "cancelled")
        agent_store.set_message_flags(waiting["message_id"], pending=None)
    plan = prepare(app, config, question=question, fields=fields, upload_ids=upload_ids, user=user, version=version,
                   conversation_id=conversation_id)
    previous_rows = previous_messages(conversation_id)
    turns = sum(1 for item in previous_rows if item["role"] == "user") + 1
    stored_question = plan.request_text
    if plan.attachment_names:
        stored_question += f"\n\n📎 附件：{'、'.join(plan.attachment_names)}"
    user_message_id = insert_message(conversation_id, "user", stored_question)
    title = conversation["title"]
    if title == "新对话":
        title = plan.request_text.splitlines()[0][:24] if plan.request_text else title
    touch_conversation(conversation_id, title, plan.knowledge_base_ids, "")
    assistant_id = insert_message(conversation_id, "assistant", "", "building")
    plan.message_id = assistant_id
    state = new_state(config["flow"], plan, _history(previous_rows), "chat")
    state.update(channel="", logPrefix="", turns=turns, userMessageId=user_message_id)
    run_id = flow_store.create_run(app_id=app["id"], app_version=version, user_id=user.id, mode="chat",
                                   question=plan.request_text, state=state, conversation_id=conversation_id,
                                   message_id=assistant_id)
    run = FlowRun(plan, state, run_id)
    yield _route(plan, run_id)
    yield from _drive(run, run.events(), plan, resumed=False)


# ---------- 画布整体调试 ----------


def iter_flow_debug(app_id: str, raw_flow: dict | None, *, question: str, fields: dict, upload_ids: list[str],
                    user) -> Iterator[dict]:
    """调试：优先用画布上还没保存的流程。调试不落对话，但会留运行记录和（调试渠道的）日志。"""
    app = get_app(app_id)
    if app is None or app["type"] not in CANVAS_TYPES:
        raise AppError("只有 Chat Flow 或 Workflow 应用能这样调试")
    config = {**app["draft"]}
    if raw_flow is not None:
        try:
            config["flow"] = normalize_flow(raw_flow)
        except ValueError as error:
            raise AppError(str(error)) from error
    config = sync_start_fields({**config, "experience": {**config["experience"]}})
    plan = prepare(app, config, question=question, fields=fields, upload_ids=upload_ids, user=user, version=0,
                   channel="debug")
    state = new_state(config["flow"], plan, [], "debug")
    state.update(channel="debug", logPrefix="【调试】", turns=1)
    run_id = flow_store.create_run(app_id=app_id, app_version=0, user_id=user.id, mode="debug",
                                   question=plan.request_text, state=state)
    run = FlowRun(plan, state, run_id, debug=True)
    yield _route(plan, run_id)
    yield from _drive(run, run.events(), plan, resumed=False)


# ---------- 评测（没有人在场，表单和选择自动作答） ----------


def iter_flow_stateless(app: dict, config: dict, version: int, *, question: str, fields: dict, user, channel: str,
                        log_prefix: str) -> Iterator[dict]:
    plan = prepare(app, config, question=question, fields=fields, upload_ids=[], user=user, version=version,
                   channel=channel)
    state = new_state(config["flow"], plan, [], channel)
    state.update(channel=channel, logPrefix=log_prefix, turns=1)
    run_id = flow_store.create_run(app_id=app["id"], app_version=version, user_id=user.id, mode=channel,
                                   question=plan.request_text, state=state)
    run = FlowRun(plan, state, run_id, debug=True, auto=True)
    yield from _drive(run, run.events(), plan, resumed=False)


def iter_flow_workflow_live(app: dict, config: dict, version: int, *, question: str, fields: dict,
                            upload_ids: list[str], user) -> Iterator[dict]:
    """已发布 Workflow 的真实用户运行：只使用线上版本，支持暂停等待与 /api/runs/{runId}/resume 续答。"""
    synced = sync_start_fields({**config, "experience": {**config["experience"]}})
    plan = prepare(app, synced, question=question, fields=fields, upload_ids=upload_ids, user=user, version=version,
                   channel="workbench")
    state = new_state(synced["flow"], plan, [], "workflow")
    state.update(channel="workbench", logPrefix="", turns=1)
    run_id = flow_store.create_run(app_id=app["id"], app_version=version, user_id=user.id, mode="workflow",
                                   question=plan.request_text, state=state)
    run = FlowRun(plan, state, run_id, debug=False, auto=False)
    yield _route(plan, run_id)
    yield from _drive(run, run.events(), plan, resumed=False)


# ---------- 匿名访问（分享链接 / 对外 API）：没有对话，进度存 flow_runs，续答凭证由 guest_run 管 ----------


def iter_flow_guest(app: dict, config: dict, version: int, *, question: str, fields: dict, history: list[dict], user,
                    channel: str, write_tools: str) -> Iterator[dict]:
    plan = prepare(app, config, question=question, fields=fields, upload_ids=[], user=user, version=version,
                   channel=channel)
    state = new_state(config["flow"], plan, _history(history), channel)
    state.update(channel=channel, logPrefix="", turns=1, guest={"writeTools": write_tools})
    run_id = flow_store.create_run(app_id=app["id"], app_version=version, user_id=user.id, mode=channel,
                                   question=plan.request_text, state=state)
    run = FlowRun(plan, state, run_id)
    yield _route(plan, run_id)
    yield from _drive(run, run.events(), plan, resumed=False)


def iter_trigger_run(app: dict, config: dict, version: int, user, *, mode: str, entry_id: str, label: str,
                     trigger_at: str = "", webhook: dict | None = None) -> Iterator[dict]:
    """定时或 Webhook 另开的一次运行。没有人在场，表单和选择自动作答。"""
    flow = config["flow"]
    ensure_runnable(flow, app.get("id"))
    plan = TurnPlan(
        app, config, {}, label, knowledge_base_ids(flow), {}, {"id": "", "display_name": _model_label(flow)},
        user, version, log_channel=mode,
    )
    plan.question = ""
    state = new_state(flow, plan, [], mode, entry_id=entry_id)
    state["triggerAt"] = trigger_at
    state["webhook"] = webhook or {}
    state.update(channel=mode, logPrefix="", turns=1)
    run_id = flow_store.create_run(app_id=app["id"], app_version=version, user_id=user.id if user else None, mode=mode,
                                   question=label, state=state)
    run = FlowRun(plan, state, run_id, auto=True)
    yield from _drive(run, run.events(), plan, resumed=False)


# ---------- 用户答复后继续 ----------


def resume_flow_run(run_id: str, payload: dict, user, app: dict | None = None) -> Iterator[dict]:
    """app 只有匿名续答时才传（访问者没有「使用应用」的登录权限，应用由调用方按分享链接 / 密钥确定）。"""
    stored = flow_store.get_run(run_id)
    if stored is None or stored["user_id"] != user.id:
        raise AppError("这次运行不存在", 404)
    if run_expiry.is_expired(stored):
        raise AppError("这次运行等得太久，已经自动过期了，请重新发起", 409)
    if stored["status"] != "waiting":
        raise AppError("这次运行已经处理过了", 409)
    app = app or _load_app(stored["app_id"], user)
    state = stored["state"]
    state["answer"] = normalize_answer(state["pending"], payload)
    plan = TurnPlan(
        app, {"security": state["settings"]["security"], "experience": state["settings"]["experience"], "fields": []},
        state["fields"], state["requestText"], state["kbIds"], {}, {"id": "", "display_name": state["modelName"]},
        user, state["version"], attachments=state["attachments"], attachment_names=state["attachmentNames"],
        conversation_id=stored["conversation_id"], message_id=stored["message_id"], log_channel=state["channel"],
    )
    # 先抢占再往下走：同一次答复被重复提交（双击、两个标签页）时，只有一个请求会真正继续跑，工具不会重复执行。
    if not flow_store.claim_waiting_run(run_id):
        raise AppError("这次运行已经处理过了", 409)
    if stored["message_id"]:
        agent_store.set_message_status(stored["message_id"], "building")
        agent_store.set_message_flags(stored["message_id"], pending=None)
    debug = state["mode"] == "debug"
    run = FlowRun(plan, state, run_id, debug=debug)
    yield _route(plan, run_id)
    yield {"type": "resumed", "messageId": stored["message_id"], "runId": run_id}
    yield from _drive(run, run.events(), plan, resumed=True)


# ---------- 跑一段并落库 ----------


def _drive(run: FlowRun, events: Iterator[dict], plan: TurnPlan, *, resumed: bool) -> Iterator[dict]:
    """跑一段（从头或从暂停处），并在停下、结束、出错、被中断时落库。"""
    started = time.perf_counter()
    state = run.state
    message_id, conversation_id = plan.message_id, plan.conversation_id
    prefix, channel, turns = state["logPrefix"], state["channel"], state.get("turns", 1)

    def elapsed() -> int:
        return state["elapsedMs"] + int((time.perf_counter() - started) * 1000)

    def settle(status: str, answer: str, error: str | None) -> None:
        """把这段运行的结果写进消息（对话里）和运行日志。"""
        output = run.output
        usage = state["usage"]
        if state["handoff"]:
            output.outcome_hint = "handoff"
        if message_id:
            finish_message(message_id, content=answer, citations=state["citations"] if status == "success" else [],
                           prompt_tokens=int(usage.get("input_tokens") or 0) if status == "success" else 0,
                           completion_tokens=int(usage.get("output_tokens") or 0) if status == "success" else 0,
                           duration_ms=elapsed(), status=status, steps=output.steps.steps)
            if state["handoff"]:
                agent_store.set_message_flags(message_id, handoff=True)
        _log(plan, prefix, conversation_id, status, error, elapsed(), output, channel=channel or "workbench",
             message_id=message_id, turns=turns)

    try:
        yield from events
        if run.status == "waiting":
            state["elapsedMs"] = elapsed()
            flow_store.save_run(run.run_id, "waiting", state, duration_ms=state["elapsedMs"])
            if message_id:
                finish_message(message_id, content="".join(state["pieces"]), citations=state["citations"],
                               prompt_tokens=0, completion_tokens=0, duration_ms=state["elapsedMs"], status="waiting",
                               steps=run.output.steps.steps)
                agent_store.set_message_flags(message_id, pending=_public_pending(state["pending"]))
            yield {"type": "paused", "messageId": message_id, "userMessageId": state.get("userMessageId"), "runId": run.run_id}
            return
        answer = run.output.answer
        if state["masked"]:
            run.output.steps.steps.append({"id": "output_check", "name": "输出检查", "status": "done",
                                           "detail": f"回答里有 {state['masked']} 处敏感词，已用 * 替换", "durationMs": 0})
        settle("success", answer, None)
        flow_store.save_run(run.run_id, "done", state, duration_ms=elapsed())
        usage = state["usage"]
        yield {"type": "done", "messageId": message_id, "userMessageId": state.get("userMessageId"), "runId": run.run_id,
               "promptTokens": int(usage.get("input_tokens") or 0), "completionTokens": int(usage.get("output_tokens") or 0),
               "durationMs": elapsed(), "outputs": state.get("endOutputs") or {}}
    except GeneratorExit:
        run.output.steps.stop_open_steps("已停止生成")
        settle("cancelled", "".join(state["pieces"]) or "回答已中断", None)
        flow_store.save_run(run.run_id, "cancelled", state, duration_ms=elapsed())
        raise
    except Exception as error:
        message = error.message if isinstance(error, AppError) else redact(str(error))
        run.output.steps.fail_open_steps(message)
        settle("failed", message, message)
        flow_store.save_run(run.run_id, "failed", state, error=message, duration_ms=elapsed())
        yield {"type": "error", "message": message, "runId": run.run_id}


def _public_pending(pending: dict | None) -> dict | None:
    """存进消息、给页面显示的待答复内容（去掉内部用的步骤编号）。"""
    if not pending:
        return None
    return {key: value for key, value in pending.items() if key != "stepId"}


def public_run(row: dict) -> dict:
    """一次运行的详情（运行记录页和调试面板刷新后恢复现场用）。"""
    state = row["state"]
    return {
        "id": row["id"], "appId": row["app_id"], "appVersion": row["app_version"], "mode": row["mode"],
        "status": row["status"], "question": row["question"], "error": row["error"], "durationMs": row["duration_ms"],
        "createdAt": row["created_at"], "steps": state["steps"], "pending": _public_pending(state["pending"]),
        "answer": "".join(state["pieces"]), "citations": state["citations"], "usage": state["usage"],
        "handoff": state["handoff"], "outputs": state.get("endOutputs") or {},
    }
