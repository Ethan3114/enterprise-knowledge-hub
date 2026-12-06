"""B3：停着没人理的运行自动过期，并通知发起人。

规则：Agent 等确认 / Chat Flow 等填表选择的运行，停下超过 HUB_RUN_WAIT_TTL_MIN 分钟（默认 120）没有答复，
就会被取消：运行标成已过期、对话里那条消息不再显示确认卡片、发起人收到站内通知，再点确认会被拒绝。
测试里用 sweep(at=假装的当前时间) 快进时间，不需要真的等。
"""

import json
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app import run_expiry
from app.db import transaction
from app.main import create_app

USE_ROLE_SHIM = False

from helpers import admin_headers, make_user, make_world, read_events
from test_agent import Script, chat, make_agent
from test_flow_run import FakeModel, make_app, resume, send


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


def later(minutes: int) -> datetime:
    return datetime.now().astimezone() + timedelta(minutes=minutes)


def refusal(response) -> str:
    """续答被拒绝时，错误以 SSE 的 error 事件返回（HTTP 状态仍是 200）。"""
    assert response.status_code == 200
    return read_events(response)[-1]["message"]


def notes(client, headers) -> list[dict]:
    return client.get("/api/notifications", headers=headers).json()["items"]


def waiting_agent(client, monkeypatch):
    """用户 alice 让 Agent 创建工单，Agent 停在「等确认」。返回（管理员头，alice 头，对话编号，运行编号，应用编号）。"""
    admin = admin_headers(client)
    alice = make_user(client, admin, "alice", "user")["headers"]
    app_id = make_agent(client, admin, make_world(client, monkeypatch), tools=("ticket_create",))
    call = {"name": "ticket_create", "args": {"order_no": "SO20261003", "issue_type": "其他", "description": "x"}}
    Script(monkeypatch, [{"calls": [call]}, {"text": "已创建。"}])
    conversation_id, events = chat(client, alice, app_id, "帮我建个工单")
    run_id = next(event["runId"] for event in events if event["type"] == "confirm_required")
    return admin, alice, conversation_id, run_id, app_id


def test_ttl_defaults_and_env(monkeypatch):
    monkeypatch.delenv("HUB_RUN_WAIT_TTL_MIN", raising=False)
    assert run_expiry.ttl_minutes() == 120
    monkeypatch.setenv("HUB_RUN_WAIT_TTL_MIN", "5")
    assert run_expiry.ttl_minutes() == 5
    monkeypatch.setenv("HUB_RUN_WAIT_TTL_MIN", "abc")
    assert run_expiry.ttl_minutes() == 120


def test_agent_run_expires_notifies_and_cannot_be_approved(client, monkeypatch):
    _, alice, conversation_id, run_id, app_id = waiting_agent(client, monkeypatch)
    # 还没到期：不动
    assert run_expiry.sweep(later(60)) == 0
    assert client.get(f"/api/conversations/{conversation_id}", headers=alice).json()["messages"][-1]["status"] == "waiting"
    assert notes(client, alice) == []

    # 到期：运行过期、消息取消并去掉确认卡片、发起人收到通知
    assert run_expiry.sweep(later(121)) == 1
    with transaction() as connection:
        assert connection.execute("SELECT status FROM agent_runs WHERE id = ?", (run_id,)).fetchone()["status"] == "expired"
    message = client.get(f"/api/conversations/{conversation_id}", headers=alice).json()["messages"][-1]
    assert message["status"] == "cancelled" and message["pending"] is None and "自动取消" in message["content"]
    [note] = notes(client, alice)
    assert note["kind"] == "run_expired" and "测试客服" in note["body"] and note["link"] == f"/apps/{app_id}?conversation={conversation_id}"

    # 再扫不会重复通知
    assert run_expiry.sweep(later(500)) == 0
    assert len(notes(client, alice)) == 1

    # 再点确认：被拒绝，并说明是过期了
    assert "过期" in refusal(client.post(f"/api/runs/{run_id}/resume", headers=alice, json={"approve": True}))


def test_resume_itself_sweeps_stale_runs_first(client, monkeypatch):
    """后台线程没来得及扫时，点确认也会先过期掉太久的运行，不会让很久以前的确认生效。"""
    _, alice, _, run_id, _ = waiting_agent(client, monkeypatch)
    with transaction() as connection:
        connection.execute("UPDATE agent_runs SET updated_at = '2020-01-01T00:00:00+08:00' WHERE id = ?", (run_id,))
    assert "过期" in refusal(client.post(f"/api/runs/{run_id}/resume", headers=alice, json={"approve": True}))
    assert len(notes(client, alice)) == 1


def test_flow_run_waiting_for_a_form_expires(client, monkeypatch):
    admin = admin_headers(client)
    dev = make_user(client, admin, "dev", "developer")["headers"]
    alice = make_user(client, admin, "alice", "user")["headers"]
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, dev, world, "flow-report")
    conversation_id, events = send(client, alice, app_id, "帮我写一份储能行业报告")
    run_id = next(event["runId"] for event in events if event["type"] == "input_required")

    assert run_expiry.sweep(later(30)) == 0
    assert run_expiry.sweep(later(200)) == 1
    with transaction() as connection:
        row = connection.execute("SELECT status, error FROM flow_runs WHERE id = ?", (run_id,)).fetchone()
    assert row["status"] == "cancelled" and row["error"] == run_expiry.EXPIRED_NOTE
    message = client.get(f"/api/conversations/{conversation_id}", headers=alice).json()["messages"][-1]
    assert message["status"] == "cancelled" and message["pending"] is None
    [note] = notes(client, alice)
    assert note["kind"] == "run_expired" and "填写或选择" in note["body"]
    assert "过期" in refusal(client.post(f"/api/runs/{run_id}/resume", headers=alice, json={"answer": {"报告主题": "储能"}}))


def test_running_and_finished_runs_are_never_expired(client, monkeypatch):
    admin, alice, _, run_id, _ = waiting_agent(client, monkeypatch)
    assert client.post(f"/api/runs/{run_id}/resume", headers=alice, json={"approve": True}).status_code == 200
    assert run_expiry.sweep(later(10_000)) == 0
    with transaction() as connection:
        assert connection.execute("SELECT status FROM agent_runs WHERE id = ?", (run_id,)).fetchone()["status"] == "done"
    assert notes(client, alice) == []


def test_debug_runs_expire_silently(client, monkeypatch):
    """编排页调试的运行没有对话，到期也取消，但不打扰任何人。"""
    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, admin, world, "flow-report", publish=False)
    response = client.post(f"/api/apps/{app_id}/flow/run", headers=admin, json={"question": "写报告", "fields": {}})
    assert response.status_code == 200
    assert run_expiry.sweep(later(300)) >= 1
    assert notes(client, admin) == []


def test_guest_runs_are_left_to_their_own_expiry(client, monkeypatch):
    """匿名访问者的运行（B1）有自己的过期逻辑，这里不动，也没有人可通知。"""
    with transaction() as connection:
        connection.execute(
            "INSERT INTO flow_runs(id, app_id, status, state, created_at, updated_at) VALUES ('g1', 'a', 'waiting', '{}', '2020-01-01T00:00:00+08:00', '2020-01-01T00:00:00+08:00')"
        )
        connection.execute(
            "INSERT INTO guest_runs(id, kind, app_id, channel, source_id, expires_at, created_at, updated_at) "
            "VALUES ('g1', 'flow', 'a', 'share', 's', '2999-01-01T00:00:00+08:00', '2020-01-01T00:00:00+08:00', '2020-01-01T00:00:00+08:00')"
        )
    assert run_expiry.sweep() == 0
    with transaction() as connection:
        assert connection.execute("SELECT status FROM flow_runs WHERE id = 'g1'").fetchone()["status"] == "waiting"


def test_sweeper_thread_is_off_when_interval_is_zero(monkeypatch):
    monkeypatch.setenv("HUB_SWEEP_SECONDS", "0")
    run_expiry._started = False
    run_expiry.start_sweeper()
    assert run_expiry._started is False
