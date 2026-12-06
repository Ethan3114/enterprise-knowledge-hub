"""人工接管台和站内通知的接口（B3）。

  GET  /api/handoffs?view=pending|mine|claimed|closed|all   转人工列表（人工客服 / 管理员）
  GET  /api/handoffs/summary                                 各标签数量和超时数（导航角标用）
  GET  /api/handoffs/{id}                                    详情：转人工原因、完整对话、AI 的执行过程、日志入口
  POST /api/handoffs/{id}/claim                              接单（管理员可加 takeover 接管别人处理中的单）
  POST /api/handoffs/{id}/release                            放回待接单
  POST /api/handoffs/{id}/reply                              在对话里回复用户
  POST /api/handoffs/{id}/close                              结案
  GET  /api/notifications                                    我的通知
  POST /api/notifications/read                               标记已读（带 id 标一条，不带标全部）

权限：只有「人工客服」（在成员管理里勾选）和管理员能用接管台；其他人一律 403。
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from . import audit, handoff_store, notify, run_expiry
from .app_store import get_app_row
from .access import can_edit_app
from .auth import User, current_user
from .db import transaction
from .errors import AppError
from .store import get_conversation

router = APIRouter(prefix="/api")


def staff_user(user: User = Depends(current_user)) -> User:
    """依赖：必须是人工客服或管理员。"""
    if not user.is_handoff_staff:
        raise AppError("当前账号没有人工接管权限，请联系管理员在「成员与权限」里开启", 403)
    return user


class ReplyIn(BaseModel):
    content: str


class CloseIn(BaseModel):
    note: str = ""


class ClaimIn(BaseModel):
    takeover: bool = False


class ReadIn(BaseModel):
    id: str | None = None


def _link(app_id: str, conversation_id: str) -> str:
    return f"/apps/{app_id}?conversation={conversation_id}"


@router.get("/handoffs")
def read_handoffs(view: str = "pending", user: User = Depends(staff_user)) -> dict:
    run_expiry.sweep()
    return {"items": handoff_store.list_for_staff(view, user.id), "summary": handoff_store.summary(user.id)}


@router.get("/handoffs/summary")
def read_summary(user: User = Depends(staff_user)) -> dict:
    return handoff_store.summary(user.id)


@router.get("/handoffs/{handoff_id}")
def read_handoff(handoff_id: str, user: User = Depends(staff_user)) -> dict:
    handoff = handoff_store.get(handoff_id)
    conversation = get_conversation(handoff["conversationId"]) or {"messages": []}
    app_row = get_app_row(handoff["appId"])
    with transaction() as connection:
        log = connection.execute(
            "SELECT id, outcome, status FROM query_logs WHERE message_id = ? ORDER BY created_at DESC LIMIT 1",
            (handoff["messageId"],),
        ).fetchone() if handoff["messageId"] else None
    trigger = next((item for item in conversation["messages"] if item["id"] == handoff["messageId"]), None)
    return {
        **handoff,
        "messages": conversation["messages"],
        "steps": trigger["steps"] if trigger else [],
        "logId": log["id"] if log else None,
        # 运行日志属于应用开发者的工作范围：只有能编辑这个应用的人才给「查看日志」的入口。
        "canOpenLog": bool(log and app_row is not None and can_edit_app(user, app_row)),
        "canHandle": handoff["status"] == "claimed" and (handoff["assigneeId"] == user.id or user.is_admin),
        "canTakeover": user.is_admin and handoff["status"] == "claimed" and handoff["assigneeId"] != user.id,
    }


@router.post("/handoffs/{handoff_id}/claim")
def claim_handoff(handoff_id: str, payload: ClaimIn | None = None, user: User = Depends(staff_user)) -> dict:
    takeover = bool(payload and payload.takeover)
    if takeover and not user.is_admin:
        raise AppError("只有管理员可以接管别人处理中的单", 403)
    handoff = handoff_store.claim(handoff_id, user, takeover=takeover)
    audit.record(user, "人工接管：接管" if takeover else "人工接管：接单", "handoff", handoff_id, handoff["appName"], f"提问人 {handoff['userName']}")
    notify.create(
        handoff["userId"], "handoff_claimed", "人工客服已接单", f"{user.name} 正在处理你在「{handoff['appName']}」的问题，请稍候。",
        _link(handoff["appId"], handoff["conversationId"]),
    )
    return handoff


@router.post("/handoffs/{handoff_id}/release")
def release_handoff(handoff_id: str, user: User = Depends(staff_user)) -> dict:
    handoff = handoff_store.release(handoff_id, user)
    audit.record(user, "人工接管：放回待接单", "handoff", handoff_id, handoff["appName"])
    notify.create_many([item for item in notify.staff_ids() if item != user.id], "handoff_new", "有新的转人工等你接单",
                       f"{handoff['appName']}：{handoff['reason'] or '用户要求人工处理'}", "/handoffs")
    return handoff


@router.post("/handoffs/{handoff_id}/reply")
def reply_handoff(handoff_id: str, payload: ReplyIn, user: User = Depends(staff_user)) -> dict:
    handoff = handoff_store.reply(handoff_id, user, payload.content)
    notify.create(
        handoff["userId"], "handoff_reply", "人工客服回复了你", payload.content.strip()[:60],
        _link(handoff["appId"], handoff["conversationId"]), merge=True,
    )
    return handoff_store.get(handoff_id)


@router.post("/handoffs/{handoff_id}/close")
def close_handoff(handoff_id: str, payload: CloseIn, user: User = Depends(staff_user)) -> dict:
    handoff = handoff_store.close(handoff_id, user, payload.note)
    audit.record(user, "人工接管：结案", "handoff", handoff_id, handoff["appName"], handoff["closeNote"])
    notify.create(
        handoff["userId"], "handoff_closed", "人工服务已结束", f"你在「{handoff['appName']}」的人工服务已结案。",
        _link(handoff["appId"], handoff["conversationId"]),
    )
    return handoff


@router.get("/notifications")
def read_notifications(user: User = Depends(current_user)) -> dict:
    run_expiry.sweep()
    return notify.list_for(user.id)


@router.post("/notifications/read")
def read_notifications_done(payload: ReadIn, user: User = Depends(current_user)) -> dict:
    notify.mark_read(user.id, payload.id)
    return notify.list_for(user.id)
