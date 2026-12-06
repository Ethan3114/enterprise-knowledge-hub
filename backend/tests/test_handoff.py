"""B3：人工接管台。转人工 → 待接单 → 接单 → 回复 → 结案，以及权限、通知和「AI 暂停回答」。

约定（也是这批功能的规则）：
  - 只有管理员和被标成「人工客服」（handoffStaff）的人能进接管台；其他人 403。
  - 转人工之后、结案之前，用户新发的消息只存下来给人工看，AI 不再回答；结案后恢复 AI 回答。
  - 接单是抢占式的：两个人同时接，只有一个成功。回复和结案只有接单人本人或管理员能做。
  - 通知：新转人工 → 所有人工客服和管理员；接单 / 回复 / 结案 → 提问人；提问人追问 → 接单人。
"""

from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.db import transaction
from app.main import create_app

USE_ROLE_SHIM = False

from helpers import admin_headers, make_user, make_world
from test_agent import Script, chat, kinds, make_agent


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def desk(client, monkeypatch):
    """一个客服 Agent 应用 + 管理员、两个人工客服、一个开发者、两个普通用户。"""
    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    people = {"admin": admin}
    for account, role, staff in [("kefu1", "user", True), ("kefu2", "user", True), ("dev", "developer", False),
                                 ("alice", "user", False), ("bob", "user", False)]:
        person = make_user(client, admin, account, role)
        if staff:
            assert client.patch(f"/api/users/{person['id']}", headers=admin, json={"handoffStaff": True}).status_code == 200
        people[account] = person["headers"]
        people[account + "_id"] = person["id"]
    app_id = make_agent(client, admin, world, extra={"experience": {"handoffMessage": "马上为你转接人工。"}})
    return SimpleNamespace(people=people, app_id=app_id, world=world, monkeypatch=monkeypatch)


def trigger_handoff(client, desk, who="alice", question="我要投诉！", reason="客户要求投诉赔偿"):
    """让 alice 在应用里提问，AI 调用「转人工」。返回（对话编号，转人工编号）。"""
    Script(desk.monkeypatch, [{"text": "我理解你的心情。", "calls": [{"name": "handoff", "args": {"reason": reason}}]}])
    conversation_id, events = chat(client, desk.people[who], desk.app_id, question)
    handoff_id = next(event["handoffId"] for event in events if event["type"] == "handoff")
    return conversation_id, handoff_id


def notifications(client, headers) -> list[dict]:
    return client.get("/api/notifications", headers=headers).json()["items"]


# ---------- 谁能进接管台 ----------


def test_only_admin_and_flagged_staff_can_use_the_desk(client, desk):
    people = desk.people
    for who in ("alice", "dev"):
        assert client.get("/api/handoffs", headers=people[who]).status_code == 403
        assert client.get("/api/handoffs/summary", headers=people[who]).status_code == 403
    for who in ("admin", "kefu1"):
        assert client.get("/api/handoffs", headers=people[who]).status_code == 200
    # 「我是谁」接口告诉前端要不要显示入口
    assert client.get("/api/me", headers=people["kefu1"]).json()["handoffStaff"] is True
    assert client.get("/api/me", headers=people["admin"]).json()["handoffStaff"] is True
    assert client.get("/api/me", headers=people["alice"]).json()["handoffStaff"] is False
    # 只有管理员能改这个标记
    assert client.patch(f"/api/users/{people['alice_id']}", headers=people["kefu1"], json={"handoffStaff": True}).status_code == 403
    assert client.patch(f"/api/users/{people['alice_id']}", headers=people["admin"], json={"handoffStaff": True}).status_code == 200
    assert client.get("/api/handoffs", headers=people["alice"]).status_code == 200


def test_staff_flag_is_written_to_audit_log(client, desk):
    entries = client.get("/api/audit-logs", headers=desk.people["admin"]).json()
    assert any("设为人工客服" in item["detail"] for item in entries)


def test_non_staff_cannot_touch_a_handoff(client, desk):
    _, handoff_id = trigger_handoff(client, desk)
    for action, body in [("claim", {}), ("reply", {"content": "你好"}), ("close", {}), ("release", {})]:
        assert client.post(f"/api/handoffs/{handoff_id}/{action}", headers=desk.people["bob"], json=body).status_code == 403
    assert client.get(f"/api/handoffs/{handoff_id}", headers=desk.people["bob"]).status_code == 403


# ---------- 完整流程 ----------


def test_full_lifecycle_pending_claim_reply_close(client, desk):
    people = desk.people
    conversation_id, handoff_id = trigger_handoff(client, desk)
    agent = Script(desk.monkeypatch, [{"text": "（结案后）AI 又接手了。"}])

    # 待接单：列表和角标里都有，带转人工原因和摘要
    listed = client.get("/api/handoffs?view=pending", headers=people["kefu1"]).json()
    [item] = listed["items"]
    assert item["id"] == handoff_id and item["status"] == "pending" and item["userName"] == "alice"
    assert item["reason"] == "客户要求投诉赔偿" and "我要投诉" in item["summary"]
    assert listed["summary"]["pending"] == 1 and listed["summary"]["mine"] == 0
    # 提问人看到的对话里带着处理进度
    state = client.get(f"/api/conversations/{conversation_id}", headers=people["alice"]).json()["handoff"]
    assert state["status"] == "pending" and state["position"] == 1

    # 接单：状态变处理中；提问人收到通知
    claimed = client.post(f"/api/handoffs/{handoff_id}/claim", headers=people["kefu1"]).json()
    assert claimed["status"] == "claimed" and claimed["assigneeName"] == "kefu1"
    assert client.get("/api/handoffs?view=mine", headers=people["kefu1"]).json()["items"][0]["id"] == handoff_id
    assert client.get("/api/handoffs?view=pending", headers=people["kefu1"]).json()["items"] == []

    # 回复：出现在提问人的对话里，标明是人工回复
    assert client.post(f"/api/handoffs/{handoff_id}/reply", headers=people["kefu1"], json={"content": "您好，我来帮您处理。"}).status_code == 200
    messages = client.get(f"/api/conversations/{conversation_id}", headers=people["alice"]).json()["messages"]
    assert messages[-1]["content"] == "您好，我来帮您处理。" and messages[-1]["author"] == "kefu1" and messages[-1]["role"] == "assistant"
    assert all(item["author"] == "" for item in messages[:-1])

    # 处理中用户追问：只存下来，AI 不回答，接单人收到提醒
    _, events = chat(client, people["alice"], desk.app_id, "订单号 SO20260001 怎么还没到？", conversation_id)
    assert kinds(events) == ["human_wait", "done"] and events[0]["status"] == "claimed"
    assert agent.calls == []
    messages = client.get(f"/api/conversations/{conversation_id}", headers=people["alice"]).json()["messages"]
    assert messages[-1]["role"] == "user" and "SO20260001" in messages[-1]["content"]
    assert any(item["kind"] == "handoff_user_message" for item in notifications(client, people["kefu1"]))
    detail = client.get(f"/api/handoffs/{handoff_id}", headers=people["kefu1"]).json()
    assert [item["role"] for item in detail["messages"]][-2:] == ["assistant", "user"]
    assert detail["canHandle"] is True

    # 结案：写一条结束语，状态变已结案
    closed = client.post(f"/api/handoffs/{handoff_id}/close", headers=people["kefu1"], json={"note": "已联系物流催件。"}).json()
    assert closed["status"] == "closed" and closed["closeNote"] == "已联系物流催件。" and closed["closedByName"] == "kefu1"
    last = client.get(f"/api/conversations/{conversation_id}", headers=people["alice"]).json()
    assert "已联系物流催件" in last["messages"][-1]["content"] and last["messages"][-1]["author"] == "kefu1"
    assert last["handoff"]["status"] == "closed"
    assert [item["id"] for item in client.get("/api/handoffs?view=closed", headers=people["kefu1"]).json()["items"]] == [handoff_id]
    # 已结案不能再回复、再结案
    assert client.post(f"/api/handoffs/{handoff_id}/reply", headers=people["kefu1"], json={"content": "x"}).status_code == 409
    assert client.post(f"/api/handoffs/{handoff_id}/close", headers=people["kefu1"], json={}).status_code == 409

    # 结案后再提问：恢复由 AI 回答
    _, events = chat(client, people["alice"], desk.app_id, "还有一个问题", conversation_id)
    assert "human_wait" not in kinds(events) and len(agent.calls) == 1

    # 提问人的通知：接单、回复、结案
    kinds_seen = {item["kind"] for item in notifications(client, people["alice"])}
    assert {"handoff_claimed", "handoff_reply", "handoff_closed"} <= kinds_seen


def test_claim_is_exclusive(client, desk):
    _, handoff_id = trigger_handoff(client, desk)
    assert client.post(f"/api/handoffs/{handoff_id}/claim", headers=desk.people["kefu1"]).status_code == 200
    second = client.post(f"/api/handoffs/{handoff_id}/claim", headers=desk.people["kefu2"])
    assert second.status_code == 409 and "kefu1" in second.json()["detail"]
    assert client.get(f"/api/handoffs/{handoff_id}", headers=desk.people["kefu2"]).json()["assigneeName"] == "kefu1"


def test_only_the_assignee_or_admin_can_reply_close_or_release(client, desk):
    people = desk.people
    conversation_id, handoff_id = trigger_handoff(client, desk)
    # 没接单就不能回复
    assert client.post(f"/api/handoffs/{handoff_id}/reply", headers=people["kefu1"], json={"content": "hi"}).status_code == 409
    client.post(f"/api/handoffs/{handoff_id}/claim", headers=people["kefu1"])
    # 别的客服不能代为操作
    assert client.post(f"/api/handoffs/{handoff_id}/reply", headers=people["kefu2"], json={"content": "hi"}).status_code == 403
    assert client.post(f"/api/handoffs/{handoff_id}/close", headers=people["kefu2"], json={}).status_code == 403
    assert client.post(f"/api/handoffs/{handoff_id}/release", headers=people["kefu2"]).status_code == 403
    assert client.get(f"/api/handoffs/{handoff_id}", headers=people["kefu2"]).json()["canHandle"] is False
    # 非管理员不能接管
    assert client.post(f"/api/handoffs/{handoff_id}/claim", headers=people["kefu2"], json={"takeover": True}).status_code == 403
    # 管理员可以接管，也可以直接代回复
    detail = client.get(f"/api/handoffs/{handoff_id}", headers=people["admin"]).json()
    assert detail["canHandle"] is True and detail["canTakeover"] is True
    assert client.post(f"/api/handoffs/{handoff_id}/claim", headers=people["admin"], json={"takeover": True}).json()["assigneeName"] == "管理员"
    assert client.post(f"/api/handoffs/{handoff_id}/reply", headers=people["admin"], json={"content": "管理员代回复"}).status_code == 200


def test_release_puts_it_back_in_the_queue(client, desk):
    people = desk.people
    _, handoff_id = trigger_handoff(client, desk)
    client.post(f"/api/handoffs/{handoff_id}/claim", headers=people["kefu1"])
    released = client.post(f"/api/handoffs/{handoff_id}/release", headers=people["kefu1"]).json()
    assert released["status"] == "pending" and released["assigneeId"] is None and released["assigneeName"] == ""
    assert client.post(f"/api/handoffs/{handoff_id}/claim", headers=people["kefu2"]).json()["assigneeName"] == "kefu2"


def test_reply_content_is_validated(client, desk):
    _, handoff_id = trigger_handoff(client, desk)
    client.post(f"/api/handoffs/{handoff_id}/claim", headers=desk.people["kefu1"])
    assert client.post(f"/api/handoffs/{handoff_id}/reply", headers=desk.people["kefu1"], json={"content": "   "}).status_code == 400
    assert client.post(f"/api/handoffs/{handoff_id}/reply", headers=desk.people["kefu1"], json={"content": "字" * 2001}).status_code == 400


# ---------- 通知、重复、详情、日志 ----------


def test_new_handoff_notifies_staff_but_not_the_asker(client, desk):
    people = desk.people
    trigger_handoff(client, desk, "alice")
    for who in ("kefu1", "kefu2", "admin"):
        [item] = [n for n in notifications(client, people[who]) if n["kind"] == "handoff_new"]
        assert item["link"] == "/handoffs" and "客户要求投诉赔偿" in item["body"]
    assert notifications(client, people["alice"]) == []
    assert notifications(client, people["bob"]) == []
    # 同类提醒没读时合并成一条，不堆积
    trigger_handoff(client, desk, "bob", reason="第二个客户")
    assert len([n for n in notifications(client, people["kefu1"]) if n["kind"] == "handoff_new"]) == 1


def test_an_open_handoff_is_not_duplicated(client, desk):
    from app.handoff import record_handoff

    conversation_id, handoff_id = trigger_handoff(client, desk)
    plan = SimpleNamespace(conversation_id=conversation_id, message_id=None, app={"id": desk.app_id, "name": "测试客服"},
                           user=SimpleNamespace(id=desk.people["alice_id"], name="alice"))
    assert record_handoff(plan, "又转一次", "") == handoff_id
    with transaction() as connection:
        assert connection.execute("SELECT COUNT(*) AS n FROM handoffs").fetchone()["n"] == 1
    # 结案之后才可以再转
    client.post(f"/api/handoffs/{handoff_id}/claim", headers=desk.people["kefu1"])
    client.post(f"/api/handoffs/{handoff_id}/close", headers=desk.people["kefu1"], json={})
    assert record_handoff(plan, "再次转人工", "") != handoff_id


def test_detail_links_conversation_steps_and_log(client, desk):
    people = desk.people
    conversation_id, handoff_id = trigger_handoff(client, desk)
    detail = client.get(f"/api/handoffs/{handoff_id}", headers=people["kefu1"]).json()
    assert detail["conversationId"] == conversation_id and detail["appName"]
    assert [item["role"] for item in detail["messages"]] == ["user", "assistant"]
    assert any(step["name"] for step in detail["steps"])
    assert detail["logId"]
    # 运行日志只给能编辑这个应用的人（管理员）打开入口；人工客服只看对话和过程
    assert detail["canOpenLog"] is False
    assert client.get(f"/api/handoffs/{handoff_id}", headers=people["admin"]).json()["canOpenLog"] is True
    # 日志详情反过来能看到转人工的处理状态
    client.post(f"/api/handoffs/{handoff_id}/claim", headers=people["kefu1"])
    log = client.get(f"/api/logs/{detail['logId']}", headers=people["admin"]).json()
    assert log["handoff"]["status"] == "claimed" and log["handoff"]["assigneeName"] == "kefu1" and log["handoff"]["id"] == handoff_id
    # 应用下的转人工列表（M4 的老接口）也带上了进度
    [row] = client.get(f"/api/apps/{desk.app_id}/handoffs", headers=people["admin"]).json()
    assert row["status"] == "claimed" and row["assigneeName"] == "kefu1"


def test_pending_too_long_is_marked_overdue_and_sorted_first_come_first_served(client, desk, monkeypatch):
    people = desk.people
    monkeypatch.setenv("HUB_HANDOFF_SLA_MIN", "30")
    _, first = trigger_handoff(client, desk, "alice")
    _, second = trigger_handoff(client, desk, "bob")
    with transaction() as connection:
        connection.execute("UPDATE handoffs SET created_at = '2020-01-01T00:00:00+08:00' WHERE id = ?", (first,))
    listed = client.get("/api/handoffs?view=pending", headers=people["kefu1"]).json()
    assert [item["id"] for item in listed["items"]] == [first, second]
    assert listed["items"][0]["overdue"] is True and listed["items"][1]["overdue"] is False
    assert listed["summary"]["overdue"] == 1 and listed["summary"]["pending"] == 2
    # 提问人看到自己排第几
    conversation_of_second = listed["items"][1]["conversationId"]
    assert client.get(f"/api/conversations/{conversation_of_second}", headers=people["bob"]).json()["handoff"]["position"] == 2


def test_unknown_view_and_missing_handoff(client, desk):
    assert client.get("/api/handoffs?view=nope", headers=desk.people["kefu1"]).status_code == 400
    assert client.get("/api/handoffs/not-exist", headers=desk.people["kefu1"]).status_code == 404


def test_other_users_cannot_read_my_conversation_handoff_state(client, desk):
    conversation_id, _ = trigger_handoff(client, desk, "alice")
    assert client.get(f"/api/conversations/{conversation_id}", headers=desk.people["bob"]).status_code == 404


# ---------- 通知接口 ----------


def test_notifications_read_and_isolated_per_user(client, desk):
    people = desk.people
    trigger_handoff(client, desk)
    first = client.get("/api/notifications", headers=people["kefu1"]).json()
    assert first["unread"] == 1
    note_id = first["items"][0]["id"]
    # 别人不能标记我的通知
    assert client.post("/api/notifications/read", headers=people["kefu2"], json={"id": note_id}).json()["unread"] == 1
    assert client.get("/api/notifications", headers=people["kefu1"]).json()["unread"] == 1
    # 自己标记
    assert client.post("/api/notifications/read", headers=people["kefu1"], json={"id": note_id}).json()["unread"] == 0
    # 全部已读
    assert client.post("/api/notifications/read", headers=people["kefu2"], json={}).json()["unread"] == 0
    assert client.get("/api/notifications").status_code == 401
