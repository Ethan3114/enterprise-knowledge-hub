"""转人工：落一条记录（谁、在哪个应用、为什么、对话摘要），并通知人工客服来接单。

只有落库的对话才会写记录；调试和无状态运行没有对话，只在页面上演示一下转人工的效果。
后续怎么处理（接单、回复、结案）见 handoff_store.py 和人工接管台。
"""

from . import notify
from .agent_store import create_handoff
from .handoff_store import open_for_conversation


def record_handoff(plan, reason: str, summary: str) -> str | None:
    """plan 是 TurnPlan（用到应用、提问人、对话编号和回答消息编号）。返回转人工记录编号。

    这个对话已经有一条没结案的转人工时不重复建（返回那一条的编号）。
    """
    if not plan.conversation_id:
        return None
    existing = open_for_conversation(plan.conversation_id)
    if existing:
        return existing["id"]
    user = plan.user
    handoff_id = create_handoff(
        conversation_id=plan.conversation_id,
        message_id=plan.message_id,
        app_id=plan.app["id"],
        app_name=plan.app["name"],
        user_id=user.id if user else None,
        user_name=user.name if user else "",
        reason=reason,
        summary=summary,
    )
    notify.create_many(
        [item for item in notify.staff_ids() if not user or item != user.id],
        "handoff_new",
        "有新的转人工等你接单",
        f"{plan.app['name']}：{reason or '用户要求人工处理'}",
        "/handoffs",
    )
    return handoff_id
