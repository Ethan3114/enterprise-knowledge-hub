"""Agent 引擎：模型自己决定「要不要调用工具、调用哪个」，调完把结果再交给模型，直到它给出最终回答。

和简易应用的区别：简易应用是「检索一次 → 回答一次」；Agent 是一个循环：

    模型想一想（规划）→ 要调工具？ ──否──→ 直接回答，结束
                          │是
                          ├─ 需要用户确认的工具 → 暂停，等用户在对话里点「确认 / 取消」
                          ├─ 转人工            → 记一条转人工记录，结束
                          └─ 其他工具           → 执行，把结果交回模型，回到最前面

安全阀：
  - 最大步数（agent.maxSteps）：一次回答最多调用这么多次工具，用完模型必须直接回答；
  - 需要确认的工具，用户不点确认就不会执行（调试时一律不真正执行）；
  - 工具失败不会让对话崩溃，失败原因交给模型，由它决定怎么告诉用户。

暂停的实现：所有进度（对话消息、已执行的步骤、还没处理的工具调用）存在 agent_runs 表的 state 里，
用户点确认后，从 state 恢复继续跑。运行中的 state 是一个普通 JSON，所以进程重启也不会丢。

事件（SSE）：route / step / citations / token / confirm_required / handoff / paused / done / error。
"""

import time
from collections.abc import Iterator
from dataclasses import dataclass

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage

from . import access, agent_store, clients, guardrails, run_expiry
from .app_engine import (
    FORBIDDEN_ANSWER,
    TurnOutput,
    TurnPlan,
    _forbidden_topic,
    _load_app,
    _log,
    _retrieval_overrides,
    _variables,
    render_prompt,
)
from .dialogue import _bundle, hit_out, retrieve_knowledge_bases
from .errors import AppError, redact
from .handoff import record_handoff
from .process_steps import StepLog
from .store import (
    finish_message,
    insert_message,
    new_id,
    previous_messages,
    touch_conversation,
)
from .store_kb import bump_hit_counts
from .store_tools import tools_by_ids
from .tool_params import to_json_schema
from .tool_runner import needs_confirm_by_default, run_tool, tool_parameters

SEARCH_KEY = "knowledge_search"
HANDOFF_KEY = "handoff"
DEBUG_SKIPPED = "【调试模式】这是需要用户确认的操作，调试时不会真正执行。请假设用户已确认且操作成功，继续回答，并在回复里注明这是调试演示。"
DENIED = "用户拒绝了这次操作，没有执行。请告诉用户已取消，并问问还有什么可以帮忙。"


@dataclass
class Binding:
    """模型能看到的一个工具。kind：tool（工具库里的）/ search（知识库搜索）/ handoff（转人工）。"""

    key: str
    name: str
    kind: str
    description: str
    schema: dict
    tool: dict | None = None
    confirm: bool = False
    args_schema: dict | None = None

    def spec(self) -> dict:
        return {"type": "function", "function": {"name": self.key, "description": self.description, "parameters": self.schema}}


def build_bindings(draft: dict, knowledge_base_ids: list[str], guest: dict | None = None) -> dict[str, Binding]:
    """按应用配置整理出模型可用的工具：工具库里启用的 + 知识库搜索（绑了知识库才有）+ 转人工（开了开关才有）。

    guest 是匿名访问的策略 {"writeTools": "off" | "confirm"}：会改数据的工具要么不提供给模型（off），
    要么无论应用里怎么配，都强制每次由访问者确认（confirm）。只读工具不受影响。"""
    agent = draft["agent"]
    bindings: dict[str, Binding] = {}
    loaded = tools_by_ids([item["toolId"] for item in agent["tools"]])
    for item in agent["tools"]:
        tool = loaded.get(item["toolId"])
        if tool is None or not tool["enabled"]:
            continue
        confirm = bool(item["confirm"])
        if guest and needs_confirm_by_default(tool):
            if guest["writeTools"] != "confirm":
                continue
            confirm = True
        bindings[tool["key"]] = Binding(
            key=tool["key"],
            name=tool["name"],
            kind="tool",
            description=tool["description"],
            schema=to_json_schema(tool_parameters(tool)),
            tool=tool,
            confirm=confirm,
        )
    if knowledge_base_ids:
        bindings[SEARCH_KEY] = Binding(
            SEARCH_KEY, "知识库搜索", "search",
            "在企业知识库里搜索资料。回答需要依据制度、产品、流程等文档时调用，query 写成适合检索的关键问题。",
            {"type": "object", "properties": {"query": {"type": "string", "description": "要搜索的问题"}}, "required": ["query"]},
        )
    if agent["handoff"]:
        bindings[HANDOFF_KEY] = Binding(
            HANDOFF_KEY, "转人工", "handoff",
            "把对话转给人工客服。用户明确要求人工、要投诉或索赔、情绪激动，或你无法解决问题时调用。",
            {"type": "object", "properties": {"reason": {"type": "string", "description": "转人工的原因，一句话"}}, "required": ["reason"]},
        )
    return bindings


def _system_prompt(plan: TurnPlan, draft: dict, bindings: dict[str, Binding]) -> str:
    prompt = render_prompt(draft["prompt"], _variables(draft, plan.fields)).strip()
    parts = [prompt or f"你是企业智能助手「{plan.app['name']}」，使用简体中文。"]
    if bindings:
        parts.append(
            "使用工具的规则：\n"
            "1. 需要事实数据（订单、客户、资料等）时调用工具获取，不要编造。\n"
            "2. 缺少调用工具必需的信息时，先向用户询问，不要猜。\n"
            f"3. 一次回答最多调用 {draft['agent']['maxSteps']} 次工具，用完后直接回答。\n"
            "4. 工具返回失败时，如实告诉用户，不要假装成功。"
        )
    if SEARCH_KEY in bindings and draft["security"]["requireCitation"]:
        parts.append("回答里用到知识库资料中的事实时，在句末用 [编号] 标注来源，编号对应搜索结果前面的序号。")
    output_format = draft["experience"]["outputFormat"]
    if output_format == "plain":
        parts.append("输出纯文本，不要使用 Markdown 语法。")
    elif output_format == "json":
        parts.append("只输出一个合法的 JSON，不要加任何解释或代码围栏。")
    return "\n\n".join(parts)


def _human_text(plan: TurnPlan) -> str:
    text = plan.request_text
    if plan.attachments:
        text += f"\n\n用户上传的文件（仅供本次对话参考）：\n{plan.attachments}"
    return text


def history_messages(rows: list[dict], turns: int) -> list[dict]:
    """把过去的问答（只取成功的回答）整理成给模型的历史，最多带 turns 轮。"""
    pairs: list[tuple[str, str]] = []
    pending_user: str | None = None
    for row in rows:
        if row["role"] == "user":
            pending_user = row["content"]
        elif row["role"] == "assistant" and row["status"] == "success" and pending_user is not None:
            pairs.append((pending_user, row["content"]))
            pending_user = None
    messages: list[dict] = []
    for question, answer in pairs[-turns:] if turns else []:
        messages.append({"role": "user", "content": question})
        messages.append({"role": "assistant", "content": answer})
    return messages


def new_state(plan: TurnPlan, history: list[dict], turns: int, guest: dict | None = None) -> dict:
    """一次 Agent 运行的全部进度。是纯 JSON，暂停时原样存库。guest 只有匿名访问才有（见 build_bindings）。"""
    draft = plan.draft
    bindings = build_bindings(draft, plan.knowledge_base_ids, guest)
    return {
        "guest": guest,
        "config": draft,
        "version": plan.app_version,
        "kbIds": plan.knowledge_base_ids,
        "modelId": plan.model["id"],
        "fields": plan.fields,
        "requestText": plan.request_text,
        "attachmentNames": plan.attachment_names,
        "turns": turns,
        "messages": [
            {"role": "system", "content": _system_prompt(plan, draft, bindings)},
            *history,
            {"role": "user", "content": _human_text(plan)},
        ],
        "queue": [],
        "pending": None,
        "decision": None,
        "round": 0,
        "toolCalls": 0,
        "stepSeq": 0,
        "steps": [],
        "citations": [],
        "pieces": [],
        "usage": {"input_tokens": 0, "output_tokens": 0},
        "elapsedMs": 0,
        "kbSearches": 0,
        "handoff": None,
        "gap": False,
    }


def _to_langchain(messages: list[dict]) -> list:
    converted: list = []
    for item in messages:
        role = item["role"]
        if role == "system":
            converted.append(SystemMessage(content=item["content"]))
        elif role == "user":
            converted.append(HumanMessage(content=item["content"]))
        elif role == "tool":
            converted.append(ToolMessage(content=item["content"], tool_call_id=item["toolCallId"]))
        else:
            calls = [{"id": call["id"], "name": call["name"], "args": call.get("args") or {}} for call in item.get("toolCalls", [])]
            converted.append(AIMessage(content=item["content"], tool_calls=calls))
    return converted


def _brief(args: dict) -> str:
    """把参数缩成一行给人看：{"order_no": "SO1"} → order_no=SO1。"""
    text = "、".join(f"{key}={value}" for key, value in args.items())
    return text if len(text) <= 60 else text[:60] + "…"


def _clip(text: str, limit: int = 300) -> str:
    return text if len(text) <= limit else text[:limit] + "…"


class AgentRun:
    """跑 Agent 循环。events() 是一个生成器：边跑边发事件，跑完时 status 是 done 或 waiting（等用户确认）。"""

    def __init__(self, plan: TurnPlan, state: dict, run_id: str, *, debug: bool) -> None:
        self.plan, self.state, self.run_id, self.debug = plan, state, run_id, debug
        self.steps = StepLog.restore(state["steps"])
        # 下面几项和 state 共用同一份列表/字典，所以模型和工具改动 state 时，TurnOutput 同步可见。
        self.output = TurnOutput(
            steps=self.steps, citations=state["citations"], pieces=state["pieces"], usage=state["usage"]
        )
        self.draft = state["config"]
        self.bindings = build_bindings(self.draft, state["kbIds"], state.get("guest"))
        self.status = "running"

    # ---------- 主循环 ----------

    def events(self) -> Iterator[dict]:
        state = self.state
        max_steps = self.draft["agent"]["maxSteps"]
        while True:
            while state["queue"]:
                outcome = yield from self._handle(state["queue"][0])
                if outcome == "pause":
                    self.status = "waiting"
                    return
                state["queue"].pop(0)
                if outcome == "handoff":
                    state["queue"].clear()
                    self.status = "done"
                    return
            # 工具次数用完后只再问一次模型（不给工具），让它直接给出答复。
            final = state["toolCalls"] >= max_steps
            calls = yield from self._model_round(with_tools=not final)
            if not calls or final:
                break
            # 复制一份：处理工具调用时会从队列里 pop，不能连带清空消息里记着的 toolCalls
            # （否则下一轮发给模型的历史里「工具结果」前面没有对应的「工具调用」，真实接口会直接报 400）。
            state["queue"] = list(calls)
        self.status = "done"

    # ---------- 一次模型调用 ----------

    def _emit(self, text: str) -> Iterator[dict]:
        """发出一段文字。工具调用之后的新一段文字前面补一个段落间隔。"""
        state = self.state
        if state["gap"] and state["pieces"] and text.strip():
            state["pieces"].append("\n\n")
            yield {"type": "token", "text": "\n\n"}
        if text.strip():
            state["gap"] = False
        state["pieces"].append(text)
        yield {"type": "token", "text": text}

    def _model_round(self, with_tools: bool) -> Iterator[dict]:
        state = self.state
        state["round"] += 1
        step_id = f"plan{state['round']}"
        yield self.steps.start_with(step_id, "规划" if state["round"] == 1 else "继续规划", kind="plan")
        model_settings = self.draft["model"]
        words = self.draft["security"]["sensitiveWords"]
        schemas = [item.spec() for item in self.bindings.values()] if with_tools else []
        usage_box: dict = {}
        texts: list[str] = []
        calls: list[dict] = []
        for kind, payload in clients.stream_agent(
            self.plan.provider,
            self.plan.model,
            _to_langchain(state["messages"]),
            schemas,
            usage_box,
            temperature=model_settings["temperature"],
            max_tokens=model_settings["maxTokens"],
        ):
            if kind == "text":
                texts.append(str(payload))
                if not words:
                    yield from self._emit(str(payload))
            else:
                calls = list(payload)  # type: ignore[arg-type]
        text = "".join(texts)
        if words and text:
            text, count = guardrails.mask(words, text)
            if count:
                state["masked"] = state.get("masked", 0) + count
            yield from self._emit(text)
        state["gap"] = True
        for key in ("input_tokens", "output_tokens"):
            state["usage"][key] = int(state["usage"].get(key) or 0) + int(usage_box.get(key) or 0)
        state["messages"].append({"role": "assistant", "content": text, "toolCalls": calls})
        names = [self.bindings[item["name"]].name if item["name"] in self.bindings else item["name"] for item in calls]
        yield self.steps.finish(step_id, f"调用：{'、'.join(names)}" if names else "生成回答")
        return calls

    # ---------- 处理一个工具调用 ----------

    def _tool_message(self, call: dict, content: str) -> None:
        self.state["messages"].append({"role": "tool", "toolCallId": call["id"], "content": content})

    def _handle(self, call: dict) -> Iterator[dict]:
        """处理队列里的第一个调用。返回 ok（处理完，继续下一个）/ pause（等确认）/ handoff（已转人工）。"""
        state = self.state
        binding = self.bindings.get(call["name"])
        args = call.get("args") or {}
        if "stepId" not in call:
            state["stepSeq"] += 1
            call["stepId"] = f"t{state['stepSeq']}"
            name = binding.name if binding else (call["name"] or "未知工具")
            yield self.steps.start_with(call["stepId"], name, kind="tool", args=args)
            problem = None
            if binding is None:
                problem = "模型调用了一个不存在的工具"
            elif call.get("error"):
                problem = call["error"]
            elif state["toolCalls"] >= self.draft["agent"]["maxSteps"]:
                problem = f"已达到最大步数（{self.draft['agent']['maxSteps']}），不能再调用工具"
            state["toolCalls"] += 1
            if problem:
                self._tool_message(call, f"调用失败：{problem}")
                yield self.steps.finish(call["stepId"], problem, "failed")
                return "ok"
        step_id = call["stepId"]
        assert binding is not None
        name = binding.name

        if binding.confirm and binding.kind == "tool":
            decision = state["decision"]
            if decision is None:
                if self.debug:
                    self._tool_message(call, DEBUG_SKIPPED)
                    yield self.steps.finish(step_id, "调试模式：需要确认的操作不会真正执行", "done", args=args)
                    return "ok"
                state["pending"] = {"callId": call["id"], "stepId": step_id}
                yield self.steps.finish(step_id, "等待你确认", "running")
                yield {
                    "type": "confirm_required",
                    "runId": self.run_id,
                    "callId": call["id"],
                    "toolName": name,
                    "description": binding.description,
                    "args": args,
                }
                return "pause"
            state["decision"], state["pending"] = None, None
            if decision == "deny":
                self._tool_message(call, DENIED)
                yield self.steps.finish(step_id, "你取消了这次操作，未执行", "done")
                return "ok"

        if binding.kind == "handoff":
            return (yield from self._do_handoff(str(args.get("reason") or "用户需要人工服务"), step_id))
        if binding.kind == "search":
            return (yield from self._do_search(call, args, step_id))

        assert binding.tool is not None
        user = self.plan.user
        result = run_tool(
            binding.tool, args, app_id=self.plan.app["id"], user_id=user.id if user else None,
            actor=user.name if user else "", source="agent",
        )
        self._tool_message(call, result.output)
        yield self.steps.finish(
            step_id, f"{_brief(args)} → {result.summary}" if args else result.summary,
            "done" if result.ok else "failed", duration_ms=result.duration_ms,
            output=_clip(result.output),
        )
        return "ok"

    def _do_search(self, call: dict, args: dict, step_id: str) -> Iterator[dict]:
        state = self.state
        query = str(args.get("query") or "").strip()
        if not query:
            self._tool_message(call, "调用失败：缺少 query")
            yield self.steps.finish(step_id, "缺少搜索内容", "failed")
            return "ok"
        plan = self.plan
        hits, _search_query = retrieve_knowledge_bases(
            state["kbIds"], query, None, _retrieval_overrides(self.draft),
            access.viewer_of(plan.user) if plan.user else None,
        )
        state["kbSearches"] += 1
        bump_hit_counts([hit.chunk_id for hit in hits])
        if not hits:
            policy = self.draft["retrieval"]["noHitPolicy"]
            if policy == "handoff" and HANDOFF_KEY in self.bindings:
                yield self.steps.finish(step_id, f"「{_clip(query, 20)}」没有找到资料", "done")
                return (yield from self._do_handoff("知识库没有找到相关资料", None))
            hint = (
                "你可以凭通用知识谨慎回答，并明确说明这不是来自知识库。"
                if policy == "free" else "请如实告诉用户知识库里没有相关内容，不要编造。"
            )
            self._tool_message(call, f"没有检索到相关资料。{hint}")
            yield self.steps.finish(step_id, f"「{_clip(query, 20)}」没有找到资料", "done")
            return "ok"
        known = {item["chunkId"]: index for index, item in enumerate(state["citations"], start=1)}
        parts: list[str] = []
        for hit in hits:
            item = hit_out(hit)
            if item["chunkId"] not in known:
                state["citations"].append(item)
                known[item["chunkId"]] = len(state["citations"])
            body = hit.context or hit.content
            parts.append(f"[{known[item['chunkId']]}] {hit.document_name} | {hit.location}\n{body}")
        self._tool_message(call, "\n\n".join(parts))
        yield {"type": "citations", "items": state["citations"]}
        yield self.steps.finish(step_id, f"命中 {len(hits)} 条资料")
        return "ok"

    def _do_handoff(self, reason: str, step_id: str | None) -> Iterator[dict]:
        state = self.state
        reason = reason.strip()[:200] or "用户需要人工服务"
        if step_id is None:
            state["stepSeq"] += 1
            step_id = f"t{state['stepSeq']}"
            yield self.steps.start_with(step_id, "转人工", kind="tool", args={"reason": reason})
        recent = [item for item in state["messages"] if item["role"] in {"user", "assistant"} and item.get("content")]
        summary = "\n".join(
            f"{'用户' if item['role'] == 'user' else '助手'}：{_clip(item['content'], 200)}" for item in recent[-6:]
        )
        handoff_id = record_handoff(self.plan, reason, summary)
        state["handoff"] = {"reason": reason, "handoffId": handoff_id}
        yield self.steps.finish(step_id, reason, "done")
        yield {"type": "handoff", "reason": reason, "handoffId": handoff_id}
        yield from self._emit(self.draft["experience"]["handoffMessage"])
        return "handoff"


# ---------- 对外入口 ----------


def _precheck(plan: TurnPlan, output: TurnOutput) -> Iterator[dict]:
    """入口护栏：命中禁止话题 / 敏感词就直接拒绝。返回前先把拒绝的话发出去；调用方根据 output.pieces 判断。"""
    draft = plan.draft
    topic = _forbidden_topic(draft, plan.request_text)
    word = guardrails.find_word(draft["security"]["sensitiveWords"], plan.request_text)
    if topic or word:
        yield output.steps.start("safety", "安全检查")
        yield output.steps.finish("safety", f"命中禁止话题「{topic}」" if topic else "提问里包含敏感词，已拒绝")
        for character in FORBIDDEN_ANSWER:
            output.pieces.append(character)
            yield {"type": "token", "text": character}


def _route(plan: TurnPlan) -> dict:
    return {"type": "route", "mode": "manual", "knowledgeBaseIds": plan.knowledge_base_ids, "appId": plan.app["id"]}


def _pending_info(run: AgentRun) -> dict | None:
    pending = run.state.get("pending")
    if not pending:
        return None
    call = next((item for item in run.state["queue"] if item["id"] == pending["callId"]), None)
    binding = run.bindings.get(call["name"]) if call else None
    return {
        "runId": run.run_id,
        "callId": pending["callId"],
        "toolName": binding.name if binding else "",
        "description": binding.description if binding else "",
        "args": (call or {}).get("args") or {},
    }


def _outcome_hint(run: AgentRun) -> str:
    if run.state["handoff"]:
        return "handoff"
    if run.state["kbSearches"] and not run.state["citations"]:
        return "nohit"
    return ""


def _error_message(error: Exception) -> str:
    return error.message if isinstance(error, AppError) else redact(str(error))


def iter_agent_debug(plan: TurnPlan, history_rows: list[dict]) -> Iterator[dict]:
    """调试：不落库；需要确认的工具不会真正执行；转人工只演示效果。"""
    started = time.perf_counter()
    yield _route(plan)
    output = TurnOutput()
    try:
        yield from _precheck(plan, output)
        if output.pieces:
            yield {"type": "citations", "items": []}
        else:
            state = new_state(plan, history_messages(history_rows, plan.draft["agent"]["historyTurns"]), 1)
            run = AgentRun(plan, state, new_id(), debug=True)
            output = run.output
            yield from run.events()
            output.outcome_hint = _outcome_hint(run)
        duration_ms = int((time.perf_counter() - started) * 1000)
        _log(plan, "【调试】", None, "success", None, duration_ms, output, channel="debug")
        yield {
            "type": "done",
            "promptTokens": int(output.usage.get("input_tokens") or 0),
            "completionTokens": int(output.usage.get("output_tokens") or 0),
            "durationMs": duration_ms,
        }
    except Exception as error:
        message = _error_message(error)
        output.steps.fail_open_steps(message)
        _log(plan, "【调试】", None, "failed", message, int((time.perf_counter() - started) * 1000), output, channel="debug")
        yield {"type": "error", "message": message}


def iter_agent_conversation_turn(plan: TurnPlan, conversation: dict, user_id: str | None) -> Iterator[dict]:
    """应用对话里的一轮：新建消息、跑 Agent 循环、暂停或完成时落库。"""
    conversation_id = conversation["id"]
    # 上一轮还停在「等确认」，用户却直接发了新消息：把那次当作取消。
    for waiting in agent_store.waiting_runs(conversation_id):
        agent_store.update_run(waiting["id"], "cancelled")
        agent_store.set_message_status(waiting["message_id"], "cancelled")
        agent_store.set_message_flags(waiting["message_id"], pending=None)
    previous_rows = previous_messages(conversation_id)
    turns = sum(1 for item in previous_rows if item["role"] == "user") + 1
    stored_question = plan.request_text
    if plan.attachment_names:
        stored_question += f"\n\n📎 附件：{'、'.join(plan.attachment_names)}"
    user_message_id = insert_message(conversation_id, "user", stored_question)
    title = conversation["title"]
    if title == "新对话":
        title = plan.request_text.splitlines()[0][:24] if plan.request_text else title
    touch_conversation(conversation_id, title, plan.knowledge_base_ids, plan.model["id"])
    assistant_id = insert_message(conversation_id, "assistant", "", "building")
    plan.conversation_id, plan.message_id = conversation_id, assistant_id
    yield _route(plan)
    precheck_output = TurnOutput()
    state = new_state(plan, history_messages(previous_rows, plan.draft["agent"]["historyTurns"]), turns)
    run = AgentRun(plan, state, new_id(), debug=False)
    refused = False

    def body() -> Iterator[dict]:
        nonlocal refused
        yield from _precheck(plan, precheck_output)
        if precheck_output.pieces:
            refused = True
            yield {"type": "citations", "items": []}
            return
        yield from run.events()

    yield from _drive(run, body(), plan, conversation_id, assistant_id, user_message_id, turns, user_id,
                      precheck_output, lambda: refused)


def resume_agent_run(run_id: str, approve: bool, user) -> Iterator[dict]:
    """用户在对话里点了「确认」或「取消」：从暂停的地方继续。"""
    stored = agent_store.get_run(run_id)
    if stored is None or stored["user_id"] != user.id:
        raise AppError("这次操作不存在", 404)
    if run_expiry.is_expired(stored):
        raise AppError("这次操作等得太久，已经自动过期了，请重新发起", 409)
    if stored["status"] != "waiting":
        raise AppError("这次操作已经处理过了", 409)
    app = _load_app(stored["app_id"], user)
    state = stored["state"]
    provider, model = _bundle(state["modelId"], "llm", "对话")
    plan = TurnPlan(
        app, state["config"], state["fields"], state["requestText"], state["kbIds"], provider, model, user,
        state["version"], attachment_names=state.get("attachmentNames", []),
        conversation_id=stored["conversation_id"], message_id=stored["message_id"],
    )
    state["decision"] = "approve" if approve else "deny"
    # 先抢占再往下走：同一张确认卡片被重复提交时，只有一个请求会真正执行工具。
    if not agent_store.claim_waiting_run(run_id):
        raise AppError("这次操作已经处理过了", 409)
    agent_store.set_message_status(stored["message_id"], "building")
    agent_store.set_message_flags(stored["message_id"], pending=None)
    run = AgentRun(plan, state, run_id, debug=False)
    yield _route(plan)
    yield {"type": "resumed", "messageId": stored["message_id"], "approved": approve}
    yield from _drive(run, run.events(), plan, stored["conversation_id"], stored["message_id"], None,
                      state["turns"], user.id, TurnOutput(), lambda: False, resumed=True)


def _drive(run: AgentRun, events: Iterator[dict], plan: TurnPlan, conversation_id: str, assistant_id: str,
           user_message_id: str | None, turns: int, user_id: str | None, precheck_output: TurnOutput,
           refused, *, resumed: bool = False) -> Iterator[dict]:
    """跑一段（从开始或从暂停处），并在结束、暂停、出错、被中断时落库。"""
    started = time.perf_counter()
    state = run.state

    def elapsed() -> int:
        return state["elapsedMs"] + int((time.perf_counter() - started) * 1000)

    try:
        yield from events
        if refused():
            output = precheck_output
            duration_ms = elapsed()
            finish_message(assistant_id, content=output.answer, citations=[], prompt_tokens=0, completion_tokens=0,
                           duration_ms=duration_ms, status="success", steps=output.steps.steps)
            _log(plan, "", conversation_id, "success", None, duration_ms, output,
                 channel="workbench", message_id=assistant_id, turns=turns)
            yield {"type": "done", "messageId": assistant_id, "userMessageId": user_message_id,
                   "promptTokens": 0, "completionTokens": 0, "durationMs": duration_ms}
            return
        output = run.output
        if run.status == "waiting":
            state["elapsedMs"] = elapsed()
            pending = _pending_info(run)
            finish_message(assistant_id, content="".join(state["pieces"]), citations=output.citations,
                           prompt_tokens=0, completion_tokens=0, duration_ms=state["elapsedMs"],
                           status="waiting", steps=output.steps.steps)
            agent_store.set_message_flags(assistant_id, pending=pending)
            if resumed:
                agent_store.update_run(run.run_id, "waiting", state)
            else:
                agent_store.create_run(conversation_id, assistant_id, plan.app["id"], user_id, state, run_id=run.run_id)
            yield {"type": "paused", "messageId": assistant_id, "userMessageId": user_message_id, "runId": run.run_id}
            return
        duration_ms = elapsed()
        output.outcome_hint = _outcome_hint(run)
        prompt_tokens = int(output.usage.get("input_tokens") or 0)
        completion_tokens = int(output.usage.get("output_tokens") or 0)
        masked = state.get("masked", 0)
        if masked:
            output.steps.steps.append({"id": "output_check", "name": "输出检查", "status": "done",
                                       "detail": f"回答里有 {masked} 处敏感词，已用 * 替换", "durationMs": 0})
        finish_message(assistant_id, content=output.answer, citations=output.citations,
                       prompt_tokens=prompt_tokens, completion_tokens=completion_tokens,
                       duration_ms=duration_ms, status="success", steps=output.steps.steps)
        if state["handoff"]:
            agent_store.set_message_flags(assistant_id, handoff=True)
        if resumed:
            agent_store.update_run(run.run_id, "done", state)
        _log(plan, "", conversation_id, "success", None, duration_ms, output,
             channel="workbench", message_id=assistant_id, turns=turns)
        yield {"type": "done", "messageId": assistant_id, "userMessageId": user_message_id,
               "promptTokens": prompt_tokens, "completionTokens": completion_tokens, "durationMs": duration_ms}
    except GeneratorExit:
        run.output.steps.fail_open_steps("已中断")
        finish_message(assistant_id, content="".join(state["pieces"]) or "回答已中断", citations=[], prompt_tokens=0,
                       completion_tokens=0, duration_ms=elapsed(), status="cancelled", steps=run.output.steps.steps)
        _log(plan, "", conversation_id, "cancelled", None, elapsed(), run.output,
             channel="workbench", message_id=assistant_id, turns=turns)
        if resumed:
            agent_store.update_run(run.run_id, "cancelled")
        raise
    except Exception as error:
        message = _error_message(error)
        run.output.steps.fail_open_steps(message)
        finish_message(assistant_id, content=message, citations=[], prompt_tokens=0, completion_tokens=0,
                       duration_ms=elapsed(), status="failed", steps=run.output.steps.steps)
        _log(plan, "", conversation_id, "failed", message, elapsed(), run.output,
             channel="workbench", message_id=assistant_id, turns=turns)
        if resumed:
            agent_store.update_run(run.run_id, "cancelled")
        yield {"type": "error", "message": message}
