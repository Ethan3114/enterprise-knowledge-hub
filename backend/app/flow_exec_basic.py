"""基础节点的执行：开始、指定回复、文本拼接、条件分支、转人工、结束。"""

from collections.abc import Iterator

from .flow_exec_common import ExecContext, NodeResult, clip, speak
from .flow_vars import compare
from .handoff import record_handoff


def run_start(ctx: ExecContext, node: dict) -> Iterator[dict]:
    state = ctx.state
    outputs = {"用户问题": state["requestText"]}
    for item in node["config"]["fields"]:
        outputs[item["key"]] = str(state["fields"].get(item["key"]) or "").strip()
    if node["config"]["allowUpload"]:
        outputs["文件内容"] = state["attachments"]
        outputs["文件名"] = "、".join(state["attachmentNames"])
    return NodeResult(outputs, detail=clip(state["requestText"], 60), output=clip(state["requestText"]))
    yield  # 让它成为生成器，和别的节点保持同一种写法


def run_reply(ctx: ExecContext, node: dict) -> Iterator[dict]:
    text = ctx.pool.render(node["config"]["content"]).strip()
    if text:
        yield from speak(ctx, text)
    return NodeResult({}, detail=f"已回复 {len(text)} 字", output=clip(text))


def run_text_join(ctx: ExecContext, node: dict) -> Iterator[dict]:
    text = ctx.pool.render(node["config"]["template"])
    return NodeResult({"文本": text}, detail=f"拼成 {len(text)} 字", output=clip(text))
    yield


def run_branch(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """从上到下找第一个满足的条件，走它的出口；都不满足走「否则」。"""
    for condition in node["config"]["conditions"]:
        checks = [
            compare(ctx.pool.render(rule["left"]), rule["op"], ctx.pool.render(rule["right"]))
            for rule in condition["rules"]
        ]
        if checks and (all(checks) if condition["match"] == "all" else any(checks)):
            return NodeResult({"命中分支": condition["label"]}, condition["id"], detail=f"走「{condition['label']}」")
    return NodeResult({"命中分支": "否则"}, "else", detail="走「否则」")
    yield


def run_handoff(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """转人工：记一条转人工记录（调试时没有对话，不会真的记），把话交代给用户，流程结束。"""
    reason = ctx.pool.render(node["config"]["reason"]).strip()[:200] or "用户需要人工服务"
    summary = f"用户问题：{ctx.state['requestText']}\n已回复：{''.join(ctx.state['pieces'])[:500]}"
    handoff_id = record_handoff(ctx.plan, reason, summary)
    ctx.state["handoff"] = {"reason": reason, "handoffId": handoff_id}
    yield {"type": "handoff", "reason": reason, "handoffId": handoff_id}
    yield from speak(ctx, ctx.state["settings"]["experience"]["handoffMessage"])
    return NodeResult({}, detail=reason, output=reason)


def run_end(ctx: ExecContext, node: dict) -> Iterator[dict]:
    return NodeResult({}, detail="流程结束")
    yield
