"""单节点调试：只跑画布上选中的这一个节点，不用把整条流程跑一遍。

这个节点引用了别的节点的变量（比如 {{检索资料.引用内容}}），上游没有真的跑过，所以调试时让使用者自己填一份
「假数据」：先问后端「这个节点要哪些变量」（needs），页面给每个变量一个输入框，再带着填好的值来跑。
需要真人填写的节点（表单确认、用户选择）和开始/结束没有单独跑的意义，请用整体调试。
"""

import time

from .app_engine import TurnPlan
from .errors import AppError, redact
from .flow_engine import EXECUTORS, new_state
from .flow_exec_common import ExecContext, NodeResult
from .flow_exec_tool import run_tool_node
from .flow_nodes import NODE_SPECS, VARIABLE_REF, GLOBAL_NS, SYSTEM_NS
from .flow_schema import normalize_flow, sync_start_fields
from .flow_vars import VariablePool

NOT_SINGLE = {
    "start": "「用户输入」", "start_placeholder": "「选择开始方式」", "note": "「便签」",
    "end": "「结束」", "form": "「表单确认」", "choice": "「用户选择」",
    "loop": "「循环」",
}
# 手填的假数据会原样进这个节点（对话节点会整段送给模型）。单条和合计都设上限，超了直接拒绝。
DEBUG_INPUT_MAX = 4000
DEBUG_INPUT_TOTAL = 12000


def _check_debug_inputs(inputs: dict[str, str]) -> None:
    """假数据超长就拒绝，不写入变量池，也就不会送给模型。"""
    total = 0
    for key, value in inputs.items():
        text = "" if value is None else str(value)
        if len(text) > DEBUG_INPUT_MAX:
            raise AppError(f"假数据「{key}」有 {len(text)} 个字，超过 {DEBUG_INPUT_MAX} 个字，已拒绝，不会送给模型")
        total += len(text)
    if total > DEBUG_INPUT_TOTAL:
        raise AppError(f"假数据合计 {total} 个字，超过 {DEBUG_INPUT_TOTAL} 个字，已拒绝，不会送给模型")


def needed_variables(node: dict) -> list[dict]:
    """这个节点的设置里用到了哪些「别的节点的变量」（系统变量和全局变量不用填）。"""
    found: list[dict] = []
    for _label, text in NODE_SPECS[node["type"]].texts(node["config"]):
        for match in VARIABLE_REF.finditer(text or ""):
            title, field = match.group(1).strip(), match.group(2).strip()
            if title in (SYSTEM_NS, GLOBAL_NS) or any(item["title"] == title and item["field"] == field for item in found):
                continue
            found.append({"title": title, "field": field, "key": f"{title}.{field}"})
    return found


def debug_node(app: dict, raw_flow: dict | None, node_id: str, inputs: dict[str, str], user, *, needs_only: bool = False) -> dict:
    config = {**app["draft"]}
    if raw_flow is not None:
        try:
            config["flow"] = normalize_flow(raw_flow)
        except ValueError as error:
            raise AppError(str(error)) from error
    config = sync_start_fields({**config, "experience": {**config["experience"]}})
    flow = config["flow"]
    node = next((item for item in flow["nodes"] if item["id"] == node_id), None)
    if node is None:
        raise AppError("找不到这个节点", 404)
    if node["type"] in NOT_SINGLE:
        raise AppError(f"{NOT_SINGLE[node['type']]}节点不能单独调试，请用「整体运行」试一遍流程")
    needs = needed_variables(node)
    if needs_only:
        return {"nodeId": node_id, "title": node["title"], "needs": needs}
    _check_debug_inputs(inputs)
    plan = TurnPlan(app, config, {}, "", [], {}, {"id": "", "display_name": "（单节点调试）"}, user, 0, log_channel="debug")
    state = new_state(flow, plan, [], "node")
    ctx = ExecContext(plan, state, VariablePool(flow, user.name, state["pool"]), debug=True)
    for item in needs:
        node_ref = next((entry for entry in flow["nodes"] if entry["title"].strip() == item["title"]), None)
        if node_ref is not None:
            ctx.pool.values.setdefault(node_ref["id"], {})[item["field"]] = str(inputs.get(item["key"], ""))
    started = time.perf_counter()
    result: NodeResult | None = None
    error = ""
    try:
        runner = run_tool_node(ctx, node) if node["type"] == "tool" else EXECUTORS[node["type"]](ctx, node)
        events: list[dict] = []
        try:
            while True:
                events.append(next(runner))
        except StopIteration as stop:
            result = stop.value
    except Exception as exc:  # 单节点调试出错要原样告诉用户，而不是报 500
        error = exc.message if isinstance(exc, AppError) else redact(str(exc))
    return {
        "nodeId": node_id,
        "title": node["title"],
        "needs": needs,
        "ok": not error,
        "error": error,
        "outputs": result.outputs if result else {},
        "handle": result.handle if result else "",
        "detail": result.detail if result else "",
        "output": result.output if result else "",
        "reply": "".join(item["text"] for item in events if item.get("type") == "token") if result else "",
        "durationMs": int((time.perf_counter() - started) * 1000),
    }
