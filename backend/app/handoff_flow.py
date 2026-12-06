"""对话处在「人工处理中」时，用户又发了消息（B3）。

AI 不再回答：消息原样存进对话（人工客服在接管台能看到），并提醒接单的人。
前端收到 human_wait 事件后，不显示「AI 正在回答」，只显示「已转给人工，请稍候」。
"""

from collections.abc import Iterator

from . import notify
from .handoff_store import record_user_message


def iter_human_turn(conversation_id: str, handoff: dict, content: str, fields: dict) -> Iterator[dict]:
    text = content.strip() or "；".join(f"{key}：{value}" for key, value in (fields or {}).items() if value) or "（用户发来了补充信息）"
    record_user_message(conversation_id, text)
    if handoff["status"] == "claimed":
        notify.create(
            handoff["assigneeId"], "handoff_user_message", "用户又发来一条消息", f"{handoff['userName']}：{text[:60]}", "/handoffs", merge=True
        )
    yield {"type": "human_wait", "handoffId": handoff["id"], "status": handoff["status"]}
    yield {"type": "done"}
