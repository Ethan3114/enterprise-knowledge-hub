"""转人工：落一条记录（谁、在哪个应用、为什么、对话摘要），方便人工接手。

只有落库的对话才会写记录；调试和无状态运行没有对话，只在页面上演示一下转人工的效果。
"""

from .agent_store import create_handoff


def record_handoff(plan, reason: str, summary: str) -> str | None:
    """plan 是 TurnPlan（用到应用、提问人、对话编号和回答消息编号）。返回转人工记录编号。"""
    if not plan.conversation_id:
        return None
    user = plan.user
    return create_handoff(
        conversation_id=plan.conversation_id,
        message_id=plan.message_id,
        app_id=plan.app["id"],
        app_name=plan.app["name"],
        user_id=user.id if user else None,
        user_name=user.name if user else "",
        reason=reason,
        summary=summary,
    )
