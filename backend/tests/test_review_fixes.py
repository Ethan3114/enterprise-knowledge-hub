"""全量复查（review）时发现并修掉的几个问题的回归测试。

1. Agent 调用工具后，发给模型的历史里「助手的工具调用」不能被清空（真实接口会报 400）；
2. 同一张确认卡片 / 同一次表单答复被重复提交（双击、两个标签页）时，只有第一个请求能继续，工具不会执行两次；
3. 对话里上传多个文件、总字数超过上限时，文件名只列正文里真的带进去的那些（循环节点按文件名找每一份）。
"""

import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage, ToolMessage

from app import agent_engine, flow_entry, flow_store
from app.db import transaction
from app.errors import AppError
from app.main import create_app

USE_ROLE_SHIM = False

from helpers import admin_headers, make_world, read_events
from test_agent import Script, chat, kinds, make_agent, tickets
from test_flow_run import FakeModel, make_app as make_flow_app, send

TICKET_CALL = {"name": "ticket_create", "args": {"order_no": "SO20261003", "issue_type": "物流延迟", "description": "迟迟不发货"}}
ORDER_CALL = {"name": "order_query", "args": {"order_no": "SO20261003"}}


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


def test_tool_calls_stay_in_history_for_the_next_model_round(client, monkeypatch):
    """调用工具之后的下一轮：消息里「工具结果」前面必须有带 tool_calls 的助手消息，否则 OpenAI 兼容接口返回 400。"""
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch), tools=("order_query",), confirm=())
    script = Script(monkeypatch, [{"calls": [ORDER_CALL, {**ORDER_CALL, "args": {"order_no": "SO20261001"}}]}, {"text": "查好了。"}])
    chat(client, admin, app_id, "查两个订单")
    second_round = script.calls[1]["messages"]
    ai = [item for item in second_round if isinstance(item, AIMessage)]
    tools = [item for item in second_round if isinstance(item, ToolMessage)]
    assert len(ai) == 1 and len(ai[0].tool_calls) == 2
    assert {item.tool_call_id for item in tools} == {call["id"] for call in ai[0].tool_calls}


def test_agent_confirmation_cannot_be_resumed_twice_even_concurrently(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch), tools=("ticket_create",))
    Script(monkeypatch, [{"calls": [TICKET_CALL]}, {"text": "工单已创建。"}])
    _cid, events = chat(client, admin, app_id, "建工单")
    run_id = next(event["runId"] for event in events if event["type"] == "confirm_required")
    user = _admin_user(client, admin)

    # 模拟两个请求几乎同时到达：第一个已经开始（抢到了），第二个紧接着来。
    first = agent_engine.resume_agent_run(run_id, True, user)
    next(first)
    with pytest.raises(AppError) as error:
        next(agent_engine.resume_agent_run(run_id, True, user))
    assert error.value.status_code == 409
    list(first)
    assert len(tickets()) == 1


def test_flow_answer_cannot_be_submitted_twice_concurrently(client, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    admin = admin_headers(client)
    app_id = make_flow_app(client, admin, world, "flow-report")
    _cid, events = send(client, admin, app_id, "帮我写一份报告")
    run_id = next(event["runId"] for event in events if event["type"] == "input_required")
    user = _admin_user(client, admin)
    answer = {"answer": {"报告主题": "储能", "读者": "公司管理层", "篇幅": "3000 字"}}

    first = flow_entry.resume_flow_run(run_id, answer, user)
    next(first)
    with pytest.raises(AppError) as error:
        next(flow_entry.resume_flow_run(run_id, answer, user))
    assert error.value.status_code == 409
    list(first)
    # 运行又停在下一个确认点了：判断和占用是同一条 SQL，占过之后再抢一定失败（线程同时到达时靠它保证只有一个赢）。
    assert flow_store.claim_waiting_run(run_id) is True
    assert flow_store.claim_waiting_run(run_id) is False


def test_attachment_names_only_list_files_that_made_it_into_the_text(client, monkeypatch):
    from app import agent_store
    from app.auth import User
    from app.uploads import MAX_CHARS_PER_FILE, MAX_CHARS_PER_MESSAGE, load_attachments

    admin = admin_headers(client)
    user = _admin_user(client, admin)
    ids = []
    for name in ("a.txt", "b.txt", "c.txt"):
        created = agent_store.create_upload(user.id, name, 10, "字" * MAX_CHARS_PER_FILE)
        ids.append(created["id"])
    config = {"experience": {"allowUpload": True}}
    text, names = load_attachments(ids, user, config)
    # 每个文件最多 12000 字、合计最多 20000 字：第三个文件根本没有被带进去，名字也不能出现
    assert MAX_CHARS_PER_MESSAGE < 3 * MAX_CHARS_PER_FILE
    assert names == ["a.txt", "b.txt"]
    assert "【c.txt】" not in text and all(f"【{name}】" in text for name in names)
    assert isinstance(user, User)


def _admin_user(client, admin):
    from app.auth import user_from_token

    return user_from_token(admin["Authorization"].split()[1])
