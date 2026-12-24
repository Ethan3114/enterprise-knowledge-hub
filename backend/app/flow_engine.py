"""Chat Flow 执行器：按流程图一个节点一个节点地跑，并在需要用户填写/选择/确认时停下来。

和 Agent 引擎（agent_engine.py）是同一个思路：
  - 所有进度（变量池、还没跑的节点、等用户的内容、已跑的步骤）都在 state 里，是纯 JSON，
    停下来时整个存进 flow_runs 表，用户回来（哪怕刷新页面、重启服务）再从 state 接着跑；
  - events() 是一个生成器，边跑边发事件（SSE）：route / step / citations / token / input_required /
    handoff / paused / resumed / done / error。step 事件带 nodeId，画布据此给节点上色。

怎么决定下一个跑谁（「拓扑顺序」）：
  从「开始」出发，节点跑完后把它选中的出口连着的节点放进待办队列。队列里总是先取「层级」最小的节点
  （层级 = 离开始最远的那条路有多长，回头路不算）。这样合并节点（比如几条分支汇到同一个节点）一定
  等它前面所有要跑的节点都跑完才轮到它。条件分支、问题分类、用户选择只会把选中的那个出口放进队列。

「用户选择」连回前面的节点时（重来），每重来一次计一次，超过它设置的「最多重来几次」就停下并说明。

失败策略：节点设置为「出错后重试」时最多再试 2 次；还不行，或设置为「出错就终止」，整条流程停下，
用户会看到是哪个节点、为什么出错。
"""

import json
import threading
from collections.abc import Iterator

from . import guardrails
from .app_engine import FORBIDDEN_ANSWER, TurnOutput, TurnPlan
from .errors import AppError, redact
from .flow_exec_ai import run_agent, run_classify, run_doc_parse, run_extract, run_knowledge, run_llm, run_rewrite
from .flow_exec_basic import run_branch, run_end, run_handoff, run_reply, run_start, run_text_join
from .flow_exec_code import run_code
from .flow_exec_export import run_export
from .flow_exec_subapp import run_subapp
from .flow_exec_trigger import run_schedule, run_webhook
from .flow_exec_common import ExecContext, NodeResult, clip, speak
from .flow_exec_extra import run_aggregator, run_assigner, run_list_op
from .flow_exec_http import run_http
from .flow_exec_loop import MAX_FLOW_STEPS, run_iteration, run_loop
from .flow_exec_tool import guest_policy, load_tool, run_tool_node, tool_args
from .flow_nodes import ENTRY_TYPES
from .tool_runner import needs_confirm_by_default
from .flow_validate import _ordered_back_edges
from .flow_vars import VariablePool, system_context
from .process_steps import StepLog

EXECUTORS = {
    "start": run_start, "trigger_schedule": run_schedule, "trigger_webhook": run_webhook,
    "knowledge": run_knowledge, "doc_parse": run_doc_parse, "llm": run_llm, "agent": run_agent,
    "classify": run_classify, "extract": run_extract, "rewrite": run_rewrite,
    "subapp": run_subapp, "export": run_export, "branch": run_branch, "text_join": run_text_join,
    "reply": run_reply, "handoff": run_handoff, "end": run_end,
    "loop": run_loop, "iteration": run_iteration,
    "code": run_code, "http": run_http, "assigner": run_assigner, "aggregator": run_aggregator, "list_op": run_list_op,
}
MAX_RETRIES = 2
EMPTY_ANSWER = "流程已运行完成（没有需要回复的内容）。"


def _record_json(value: object) -> object:
    """运行记录只留可存进 JSON 的输入输出。数字 0 和文件对象保持原类型。"""
    try:
        return json.loads(json.dumps(value, ensure_ascii=False))
    except TypeError:
        return str(value)


def analyze(flow: dict) -> tuple[dict[str, int], set[str]]:
    """算每个节点的层级，并找出「回头路」连线。每个入口都是层级 0。"""
    out_edges: dict[str, list[dict]] = {}
    for edge in flow["edges"]:
        out_edges.setdefault(edge["source"], []).append(edge)
    roots = [node["id"] for node in flow["nodes"] if node["type"] in ENTRY_TYPES] or [flow["nodes"][0]["id"]]
    back: set[str] = set()
    for root in roots:
        back.update(edge["id"] for edge in _ordered_back_edges(root, out_edges))
    levels = {root: 0 for root in roots}
    for _ in range(len(flow["nodes"])):
        changed = False
        for edge in flow["edges"]:
            if edge["id"] in back or edge["source"] not in levels:
                continue
            level = levels[edge["source"]] + 1
            if levels.get(edge["target"], -1) < level:
                levels[edge["target"]] = level
                changed = True
        if not changed:
            break
    return levels, back


def new_state(flow: dict, plan: TurnPlan, history: list[dict], mode: str, entry_id: str | None = None) -> dict:
    """一次运行的全部进度。是纯 JSON，停下来时原样存库。

    对话从「用户输入」进队列。定时和 Webhook 各自从被触发的那个入口进队列。
    """
    draft = plan.draft
    if entry_id is None:
        entry_id = next((node["id"] for node in flow["nodes"] if node["type"] == "start"), None)
    if entry_id is None:
        entry_id = next((node["id"] for node in flow["nodes"] if node["type"] in ENTRY_TYPES), flow["nodes"][0]["id"])
    return {
        "flow": flow,
        "mode": mode,
        "version": plan.app_version,
        "settings": {
            "security": draft["security"],
            "experience": {"handoffMessage": draft["experience"]["handoffMessage"]},
        },
        "fields": plan.fields,
        "requestText": plan.request_text,
        "kbIds": plan.knowledge_base_ids,
        "modelName": plan.model["display_name"],
        "attachments": plan.attachments,
        "attachmentNames": plan.attachment_names,
        "uploadIds": list(plan.upload_ids),
        "uploadFiles": list(getattr(plan, "upload_files", []) or []),
        "question": getattr(plan, "question", "") or "",
        "triggerAt": "",
        "webhook": {},
        "history": history,
        "pool": {},
        "queue": [entry_id],
        "rounds": {},
        "loops": {},
        "seq": 0,
        "steps": [],
        "citations": [],
        "pieces": [],
        "usage": {"input_tokens": 0, "output_tokens": 0},
        "elapsedMs": 0,
        "kbSearches": 0,
        "pending": None,
        "answer": None,
        "handoff": None,
        "refused": False,
        "masked": 0,
    }


class FlowRun:
    """跑一条流程。events() 跑完时 status 是 done 或 waiting（停下来等用户）。"""

    def __init__(self, plan: TurnPlan, state: dict, run_id: str, *, debug: bool = False, auto: bool = False) -> None:
        self.plan, self.state, self.run_id = plan, state, run_id
        flow = state["flow"]
        self.nodes = {node["id"]: node for node in flow["nodes"]}
        self.out_edges: dict[str, list[dict]] = {}
        for edge in flow["edges"]:
            self.out_edges.setdefault(edge["source"], []).append(edge)
        self.levels, self.back_ids = analyze(flow)
        self.steps = StepLog.restore(state["steps"])
        self.pool = VariablePool(flow, plan.user.name if plan.user else "", state["pool"], system_context(plan, state, run_id))
        saved_globals = state.get("globals")
        if isinstance(saved_globals, dict):
            for key, value in saved_globals.items():
                if key in self.pool.globals:
                    self.pool.globals[key] = str(value)
        else:
            state["globals"] = dict(self.pool.globals)
        self.ctx = ExecContext(plan, state, self.pool, debug=debug, auto=auto)
        # 下面几项和 state 共用同一份列表/字典，所以节点改动 state 时，TurnOutput 同步可见。
        self.output = TurnOutput(steps=self.steps, citations=state["citations"], pieces=state["pieces"], usage=state["usage"])
        self.status = "running"
        # 并行分支会同时开始节点，编步骤号和记步骤要排队。
        self._step_lock = threading.RLock()

    # ---------- 主循环 ----------

    def events(self) -> Iterator[dict]:
        state = self.state
        if state["pending"]:
            yield from self._finish_pending()
        elif not state["steps"] and self._refuse_if_forbidden():
            yield from self._refuse()
            self.status = "done"
            return
        while state["queue"]:
            node = self.nodes[self._pop_next()]
            if self._needs_input(node):
                yield from self._pause(node)
                self.status = "waiting"
                return
            if node["type"] in ("form", "choice"):
                result = yield from self._auto_answer(node)
            else:
                result = yield from self._run(node)
            if node["type"] == "handoff":
                state["queue"].clear()
                break
            self._advance(node, result.handle)
        if not state["pieces"] and not state["handoff"]:
            yield from speak(self.ctx, EMPTY_ANSWER)
        self.status = "done"

    def _auto_answer(self, node: dict) -> Iterator[dict]:
        """评测（没有人在场）时，表单和选择自己作答：表单用评测题给的字段，没给就取第一个选项或示例文字；选择取第一个选项。"""
        step_id, event = self._step_start(node)
        yield event
        config = node["config"]
        if node["type"] == "form":
            given = self.state["fields"]
            values = {}
            for item in config["fields"]:
                value = str(given.get(item["key"]) or "")
                if not value:
                    value = item["options"][0] if item["type"] == "select" and item["options"] else ("示例内容" if item["required"] else "")
                values[item["key"]] = value
            self.pool.set(node["id"], values)
            result = NodeResult(values, detail="自动填写", output=clip("；".join(f"{key}：{value}" for key, value in values.items())))
        else:
            option = config["options"][0]
            outputs = {"选择": option["label"], "补充说明": ""}
            self.pool.set(node["id"], outputs)
            result = NodeResult(outputs, option["id"], detail=f"自动选了「{option['label']}」", output=option["label"])
        yield self.steps.finish(
            step_id, result.detail, "done", duration_ms=0, output=result.output,
            outputs=_record_json(result.outputs), handle=result.handle, nodeStatus="succeeded",
        )
        return result

    def _pop_next(self) -> str:
        queue = self.state["queue"]
        best = min(range(len(queue)), key=lambda index: (self.levels.get(queue[index], 0), index))
        return queue.pop(best)

    def _advance(self, node: dict, handle: str) -> None:
        """把选中出口连着的节点放进待办队列；走回头路时检查重来次数（连回「循环」节点不算重来，循环自己管次数）。"""
        queue = self.state["queue"]
        for edge in self.out_edges.get(node["id"], []):
            if edge["sourceHandle"] != handle:
                continue
            if edge["id"] in self.back_ids and self.nodes[edge["target"]]["type"] not in ("loop", "iteration"):
                rounds = self.state["rounds"].get(node["id"], 0) + 1
                self.state["rounds"][node["id"]] = rounds
                limit = node["config"].get("maxRounds", 3)
                if rounds > limit:
                    raise AppError(f"「{node['title']}」已经重来了 {limit} 次，达到上限。请直接确认，或重新开始一次")
            if edge["target"] not in queue:
                queue.append(edge["target"])

    # ---------- 安全检查 ----------

    def _refuse_if_forbidden(self) -> bool:
        security = self.state["settings"]["security"]
        text = self.state["requestText"]
        return bool(
            any(topic and topic in text for topic in security["forbiddenTopics"])
            or guardrails.find_word(security["sensitiveWords"], text)
        )

    def _refuse(self) -> Iterator[dict]:
        self.state["refused"] = True
        self.state["queue"].clear()
        yield self.steps.start("safety", "安全检查")
        yield self.steps.finish("safety", "提问命中禁止话题或敏感词，已拒绝")
        yield from speak(self.ctx, FORBIDDEN_ANSWER)

    # ---------- 跑一个节点 ----------

    def _step_start(self, node: dict) -> tuple[str, dict]:
        with self._step_lock:
            if self.state["seq"] >= MAX_FLOW_STEPS:
                raise AppError(f"流程已经跑了 {MAX_FLOW_STEPS} 步还没结束，已自动停止（多半是循环里的内容太多，或循环体没写对）")
            self.state["seq"] += 1
            step_id = f"n{self.state['seq']}"
            extra = {"nodeId": node["id"], "nodeType": node["type"]}
            if node["type"] == "tool":
                extra["kind"] = "tool"
            return step_id, self.steps.start_with(step_id, node["title"], **extra)

    def run_node(self, node: dict, ctx: ExecContext) -> Iterator[dict]:
        """用指定的运行上下文跑一个节点（并行分支用安静版上下文：不发「正在写」的预览）。"""
        return self._run(node, ctx=ctx)

    def _run(self, node: dict, *, step_id: str | None = None, approved: bool | None = None, ctx: ExecContext | None = None) -> Iterator[dict]:
        ctx = ctx or self.ctx
        if step_id is None:
            step_id, event = self._step_start(node)
            yield event
        attempts = 1 + (MAX_RETRIES if node["onError"] == "retry" else 0)
        result: NodeResult | None = None
        for attempt in range(1, attempts + 1):
            try:
                if node["type"] == "tool":
                    result = yield from run_tool_node(ctx, node, approved=approved)
                else:
                    result = yield from EXECUTORS[node["type"]](ctx, node)
                break
            except Exception as error:
                message = _error_message(error)
                if attempt < attempts:
                    yield self.steps.finish(step_id, f"第 {attempt} 次出错：{clip(message, 60)}，正在重试…", "running", attempt=attempt)
                    continue
                yield self.steps.finish(step_id, clip(message, 120), "failed", attempt=attempt, output=message, nodeStatus="failed")
                raise AppError(f"流程在「{node['title']}」出错：{message}") from error
        assert result is not None
        self.pool.set(node["id"], result.outputs)
        yield self.steps.finish(
            step_id, result.detail, "done", attempt=attempt, output=result.output,
            inputs=_record_json(result.inputs), outputs=_record_json(result.outputs),
            handle=result.handle, nodeStatus="succeeded",
        )
        return result

    # ---------- 停下来等用户 ----------

    def needs_input(self, node: dict) -> bool:
        return self._needs_input(node)

    def _needs_input(self, node: dict) -> bool:
        if self.ctx.auto:
            return False
        if node["type"] in ("form", "choice"):
            return True
        if node["type"] != "tool":
            return False
        policy = guest_policy(self.ctx)
        if policy and needs_confirm_by_default(load_tool(node)):
            return policy == "confirm"
        return bool(node["config"]["confirm"]) and not self.ctx.debug

    def _pending_info(self, node: dict) -> dict:
        config = node["config"]
        info = {"runId": self.run_id, "nodeId": node["id"], "title": node["title"]}
        if node["type"] == "form":
            return {**info, "kind": "form", "prompt": self.pool.render(config["prompt"]), "fields": config["fields"]}
        if node["type"] == "choice":
            return {
                **info, "kind": "choice", "prompt": self.pool.render(config["prompt"]), "options": config["options"],
                "allowNote": config["allowNote"], "round": self.state["rounds"].get(node["id"], 0) + 1,
            }
        tool = load_tool(node)
        return {**info, "kind": "confirm", "prompt": "", "toolName": tool["name"], "description": tool["description"],
                "args": tool_args(self.ctx, node)}

    def _pause(self, node: dict) -> Iterator[dict]:
        step_id, event = self._step_start(node)
        yield event
        info = self._pending_info(node)
        waiting = {"form": "等你填写", "choice": "等你选择", "confirm": "等你确认"}[info["kind"]]
        yield self.steps.finish(step_id, waiting, "running")
        self.state["pending"] = {**info, "stepId": step_id}
        yield {"type": "input_required", **info}

    def _finish_pending(self) -> Iterator[dict]:
        """用户答复后接着跑：把答复变成这个节点的产出，继续往下走。"""
        state = self.state
        pending, answer = state["pending"], state["answer"]
        node = self.nodes[pending["nodeId"]]
        step_id = pending["stepId"]
        state["pending"], state["answer"] = None, None
        if pending["kind"] == "confirm":
            result = yield from self._run(node, step_id=step_id, approved=bool(answer["approve"]))
        elif pending["kind"] == "form":
            values = {key: str(value) for key, value in answer["values"].items()}
            self.pool.set(node["id"], values)
            summary = "；".join(f"{item['label']}：{values.get(item['key'], '')}" for item in node["config"]["fields"])
            result = NodeResult(values, detail="已填写", output=clip(summary))
            yield self.steps.finish(
                step_id, result.detail, "done", duration_ms=0, output=result.output,
                outputs=_record_json(result.outputs), handle=result.handle, nodeStatus="succeeded",
            )
        else:
            option = next(item for item in node["config"]["options"] if item["id"] == answer["choice"])
            outputs = {"选择": option["label"], "补充说明": answer.get("note", "")}
            self.pool.set(node["id"], outputs)
            result = NodeResult(outputs, option["id"], detail=f"选了「{option['label']}」", output=clip(outputs["补充说明"]))
            yield self.steps.finish(
                step_id, result.detail, "done", duration_ms=0, output=result.output,
                outputs=_record_json(result.outputs), handle=result.handle, nodeStatus="succeeded",
            )
        self._advance(node, result.handle)


def normalize_answer(pending: dict, payload: dict) -> dict:
    """检查用户的答复合不合格（必填没填、选项不存在……）。不合格就报错，流程保持停着，用户可以改了再交。"""
    kind = pending["kind"]
    if kind == "confirm":
        if not isinstance(payload.get("approve"), bool):
            raise AppError("请选择「确认执行」或「取消」")
        return {"approve": payload["approve"]}
    if kind == "form":
        given = payload.get("answer") or {}
        values: dict[str, str] = {}
        for item in pending["fields"]:
            raw = given.get(item["key"])
            value = "、".join(str(part) for part in raw) if isinstance(raw, list) else str(raw or "")
            value = value.strip()
            if item["required"] and not value:
                raise AppError(f"请填写{item['label']}")
            if value and item["type"] == "select" and value not in item["options"]:
                raise AppError(f"「{item['label']}」请从选项里选择")
            values[item["key"]] = value
        return {"values": values}
    choice = payload.get("choice")
    if choice not in {item["id"] for item in pending["options"]}:
        raise AppError("请选择一个选项")
    return {"choice": choice, "note": str(payload.get("note") or "").strip()[:500] if pending["allowNote"] else ""}


def _error_message(error: Exception) -> str:
    return error.message if isinstance(error, AppError) else redact(str(error))
