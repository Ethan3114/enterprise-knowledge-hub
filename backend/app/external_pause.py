"""对外 API 怎么表达「流程 / Agent 停下来等人」（B1）。

OpenAI 的接口没有「暂停」的概念，所以做一个向后兼容的扩展：
  - 回答照常结束：finish_reason 是 "stop"，message.content 是停下之前已经说的话（没有就用提示语兜底），
    不认识扩展的普通客户端会把它当成一条普通回复，不会出错；
  - 多一个顶层字段 requires_action，里面有等什么（type：form / choice / confirm）、run_id、resume_token、
    过期时间，以及表单项 / 选项 / 工具信息；
  - 流式时，在 finish_reason 为 stop 的块之后、[DONE] 之前，多发一个 choices 为空、带 requires_action 的块；
  - 客户端拿 run_id + resume_token 调 POST /v1/runs/{run_id}/resume 继续，响应格式和 chat/completions 一样。
"""


def action_from_events(pending: dict | None, paused: dict | None) -> dict | None:
    """把引擎的暂停事件整理成 requires_action；没有暂停返回 None。"""
    if pending is None or paused is None:
        return None
    kind = pending.get("kind") or "confirm"
    run_id = paused.get("runId") or pending.get("runId") or ""
    action: dict = {
        "type": kind,
        "run_id": run_id,
        "resume_token": paused.get("resumeToken"),
        "expires_at": paused.get("expiresAt"),
        "resume_url": f"/v1/runs/{run_id}/resume",
        "title": pending.get("title", ""),
        "prompt": pending.get("prompt", ""),
    }
    if kind == "form":
        action["fields"] = pending.get("fields", [])
    elif kind == "choice":
        action["options"] = pending.get("options", [])
        action["allow_note"] = bool(pending.get("allowNote"))
    else:
        action["tool"] = {
            "name": pending.get("toolName", ""), "description": pending.get("description", ""), "args": pending.get("args", {}),
        }
    return action


def fallback_text(action: dict) -> str:
    """停下之前没有说过话时，给 message.content 一个人能看懂的提示。"""
    if action["type"] == "form":
        return action["prompt"] or "请填写表单后继续。"
    if action["type"] == "choice":
        options = "、".join(item["label"] for item in action.get("options", []))
        return f"{action['prompt']}（可选：{options}）".strip()
    tool = action["tool"]
    return f"需要你确认后才能执行「{tool['name']}」。"
