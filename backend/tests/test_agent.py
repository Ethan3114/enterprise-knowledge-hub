"""M4：Agent 引擎。模型用「剧本」假装（按事先写好的顺序依次回答），所以不联网，结果可预测。

剧本的一项：{"text": "边想边说的话", "calls": [{"name": "工具调用名", "args": {...}}]}
没有 calls 就是最终回答。每次调用模型时，假模型会记下「给了它哪些消息、哪些工具」，测试据此检查引擎有没有把工具结果交回模型。
"""

import json

import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import ToolMessage

from app import clients
from app.db import transaction
from app.main import create_app

USE_ROLE_SHIM = False

from helpers import admin_headers, bearer, login, make_user, make_world, read_events


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


class Script:
    """假模型：按剧本回答，并记录每次调用的输入。"""

    def __init__(self, monkeypatch, steps: list[dict]):
        self.steps = list(steps)
        self.calls: list[dict] = []
        monkeypatch.setattr(clients, "stream_agent", self._stream)

    def _stream(self, provider, model, messages, tools, usage, *, temperature=0.2, max_tokens=None):
        self.calls.append({"messages": list(messages), "tools": [item["function"]["name"] for item in tools]})
        step = self.steps.pop(0) if self.steps else {"text": "好的。"}
        usage.update({"input_tokens": 10, "output_tokens": 4})
        text = step.get("text", "")
        for index in range(0, len(text), 3):
            yield "text", text[index : index + 3]
        calls = [
            {"id": f"call_{len(self.calls)}_{number}", "name": call["name"], "args": call.get("args", {}),
             **({"error": call["error"]} if "error" in call else {})}
            for number, call in enumerate(step.get("calls", []))
        ]
        yield "calls", calls

    def tool_results(self, call_index: int = -1) -> list[str]:
        return [item.content for item in self.calls[call_index]["messages"] if isinstance(item, ToolMessage)]


def tool_id(client, admin, key: str) -> str:
    return next(item["id"] for item in client.get("/api/tools", headers=admin).json() if item["key"] == key)


def make_agent(client, admin, world, *, tools=("order_query",), confirm=("ticket_create",), handoff=True,
               max_steps=6, extra: dict | None = None, publish=True) -> str:
    """建一个 Agent 应用（绑定假模型），可选发布，返回应用编号。"""
    app_id = client.post("/api/apps", headers=admin, json={"name": "测试客服", "scene": "service", "type": "agent"}).json()["id"]
    draft = client.get(f"/api/apps/{app_id}/draft", headers=admin).json()["draft"]
    draft["model"] = {"modelConfigId": world.llm_id, "temperature": 0.2, "maxTokens": None}
    draft["agent"] = {
        "tools": [{"toolId": tool_id(client, admin, key), "confirm": key in confirm} for key in tools],
        "handoff": handoff,
        "maxSteps": max_steps,
        "historyTurns": 6,
    }
    for key, value in (extra or {}).items():
        draft[key] = {**draft.get(key, {}), **value} if isinstance(value, dict) else value
    response = client.put(f"/api/apps/{app_id}/draft", headers=admin, json=draft)
    assert response.status_code == 200, response.text
    if publish:
        assert client.post(f"/api/apps/{app_id}/publish", headers=admin, json={"note": "v1"}).status_code == 200
    return app_id


def chat(client, headers, app_id: str, question: str, conversation_id: str | None = None, **extra):
    """在应用里发一条消息，返回（对话编号，事件列表）。"""
    if conversation_id is None:
        conversation_id = client.post(f"/api/apps/{app_id}/conversations", headers=headers).json()["id"]
    response = client.post(f"/api/conversations/{conversation_id}/messages", headers=headers, json={"content": question, **extra})
    assert response.status_code == 200, response.text
    return conversation_id, read_events(response)


def kinds(events: list[dict]) -> list[str]:
    return [event["type"] for event in events]


def answer_of(events: list[dict]) -> str:
    return "".join(event["text"] for event in events if event["type"] == "token")


def tickets() -> list[dict]:
    with transaction() as connection:
        return [dict(row) for row in connection.execute("SELECT * FROM demo_tickets")]


def last_message(client, headers, conversation_id: str) -> dict:
    return client.get(f"/api/conversations/{conversation_id}", headers=headers).json()["messages"][-1]


# ---------- 基本循环 ----------


def test_direct_answer_without_tools(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch))
    script = Script(monkeypatch, [{"text": "你好，有什么可以帮你？"}])
    conversation_id, events = chat(client, admin, app_id, "你好")
    assert kinds(events)[0] == "route" and kinds(events)[-1] == "done"
    assert answer_of(events) == "你好，有什么可以帮你？"
    assert script.calls[0]["tools"] == ["order_query", "handoff"]
    message = last_message(client, admin, conversation_id)
    assert message["status"] == "success" and message["content"] == "你好，有什么可以帮你？"
    assert [step["name"] for step in message["steps"]] == ["规划"]


def test_tool_loop_feeds_result_back_and_records_steps(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch))
    script = Script(monkeypatch, [
        {"text": "我来查一下。", "calls": [{"name": "order_query", "args": {"order_no": "SO20261001"}}]},
        {"text": "订单已发货，顺丰运单 SF1234567890。"},
    ])
    conversation_id, events = chat(client, admin, app_id, "SO20261001 到哪了")
    assert kinds(events)[-1] == "done"
    # 第二次调用模型时，工具的真实结果已经交给了它
    assert len(script.calls) == 2 and "顺丰速运" in script.tool_results()[0]
    steps = {step["id"]: step for step in last_message(client, admin, conversation_id)["steps"]}
    assert steps["t1"]["name"] == "订单查询" and steps["t1"]["status"] == "done"
    assert steps["t1"]["args"] == {"order_no": "SO20261001"} and "已发货" in steps["t1"]["detail"]
    assert "我来查一下。" in answer_of(events) and "顺丰运单" in answer_of(events)
    assert "\n\n" in answer_of(events)  # 工具调用前后的两段话分段显示
    with transaction() as connection:
        call = connection.execute("SELECT * FROM tool_calls WHERE source = 'agent'").fetchone()
        log = connection.execute("SELECT * FROM query_logs ORDER BY created_at DESC, rowid DESC").fetchone()
    assert call["ok"] == 1 and call["app_id"] == app_id
    assert log["outcome"] == "ok" and log["channel"] == "workbench"
    trace = json.loads(log["trace"])
    assert any(step["name"] == "订单查询" for step in trace["steps"])
    assert trace["usage"]["inputTokens"] == 20  # 两次模型调用累加


def test_max_steps_limits_tool_calls_then_forces_an_answer(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch), max_steps=2)
    call = {"name": "order_query", "args": {"order_no": "SO20261001"}}
    script = Script(monkeypatch, [{"calls": [call]}, {"calls": [call]}, {"text": "已尽力查询。"}])
    conversation_id, events = chat(client, admin, app_id, "反复查")
    assert kinds(events)[-1] == "done" and answer_of(events) == "已尽力查询。"
    steps = last_message(client, admin, conversation_id)["steps"]
    assert sum(1 for step in steps if step["id"].startswith("t")) == 2
    # 用完 2 次后，最后一次问模型时不再提供任何工具
    assert script.calls[2]["tools"] == [] and script.calls[0]["tools"] != []
    assert len(script.calls) == 3


def test_tool_error_is_given_back_to_the_model_which_can_recover(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch))
    script = Script(monkeypatch, [
        {"calls": [{"name": "order_query", "args": {}}]},
        {"calls": [{"name": "order_query", "args": {"order_no": "SO20261001"}}]},
        {"text": "查到了。"},
    ])
    conversation_id, events = chat(client, admin, app_id, "查订单")
    assert answer_of(events) == "查到了。"
    assert "缺少必填参数 order_no" in script.tool_results(1)[0]
    steps = {step["id"]: step for step in last_message(client, admin, conversation_id)["steps"]}
    assert steps["t1"]["status"] == "failed" and steps["t2"]["status"] == "done"


def test_unknown_tool_and_bad_json_arguments_do_not_crash(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch))
    script = Script(monkeypatch, [
        {"calls": [{"name": "delete_everything", "args": {}}, {"name": "order_query", "args": {}, "error": "工具参数不是合法的 JSON"}]},
        {"text": "抱歉，我没能完成。"},
    ])
    _cid, events = chat(client, admin, app_id, "乱来")
    assert kinds(events)[-1] == "done"
    results = script.tool_results()
    assert "不存在的工具" in results[0] and "不是合法的 JSON" in results[1]


def test_disabled_and_removed_tools_are_not_offered(client, monkeypatch):
    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    app_id = make_agent(client, admin, world, tools=("order_query", "customer_lookup"))
    client.patch(f"/api/tools/{tool_id(client, admin, 'customer_lookup')}/enabled", headers=admin, json={"enabled": False})
    script = Script(monkeypatch, [{"text": "ok"}])
    chat(client, admin, app_id, "hi")
    assert script.calls[0]["tools"] == ["order_query", "handoff"]


def test_history_is_carried_into_the_next_turn(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch))
    script = Script(monkeypatch, [{"text": "第一轮回答"}, {"text": "第二轮回答"}])
    conversation_id, _ = chat(client, admin, app_id, "第一个问题")
    chat(client, admin, app_id, "第二个问题", conversation_id)
    contents = [item.content for item in script.calls[1]["messages"]]
    assert "第一个问题" in contents and "第一轮回答" in contents and contents[-1] == "第二个问题"


# ---------- 确认 ----------


def test_confirmation_pauses_then_approve_executes(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch), tools=("order_query", "ticket_create"))
    ticket_call = {"name": "ticket_create", "args": {"order_no": "SO20261003", "issue_type": "物流延迟", "description": "迟迟不发货"}}
    script = Script(monkeypatch, [{"text": "好的，我来创建工单。", "calls": [ticket_call]}, {"text": "工单已创建。"}])
    conversation_id, events = chat(client, admin, app_id, "帮我建工单")
    assert kinds(events)[-2:] == ["confirm_required", "paused"] and "done" not in kinds(events)
    confirm = next(event for event in events if event["type"] == "confirm_required")
    assert confirm["toolName"] == "创建售后工单" and confirm["args"]["order_no"] == "SO20261003"
    assert tickets() == []  # 点确认前什么都没发生
    waiting = last_message(client, admin, conversation_id)
    assert waiting["status"] == "waiting" and waiting["pending"]["runId"] == confirm["runId"]
    assert waiting["pending"]["args"]["order_no"] == "SO20261003"
    with transaction() as connection:
        assert connection.execute("SELECT COUNT(*) AS n FROM query_logs WHERE app_id = ?", (app_id,)).fetchone()["n"] == 0

    response = client.post(f"/api/runs/{confirm['runId']}/resume", headers=admin, json={"approve": True})
    resumed = read_events(response)
    assert kinds(resumed)[-1] == "done" and "工单已创建" in answer_of(resumed)
    assert len(tickets()) == 1 and tickets()[0]["order_no"] == "SO20261003"
    assert "TK" in script.tool_results()[0]
    done = last_message(client, admin, conversation_id)
    assert done["status"] == "success" and done["pending"] is None
    assert done["content"] == "好的，我来创建工单。\n\n工单已创建。"
    step = next(item for item in done["steps"] if item["id"] == "t1")
    assert step["status"] == "done" and "已创建工单" in step["detail"]
    with transaction() as connection:
        assert connection.execute("SELECT COUNT(*) AS n FROM query_logs WHERE app_id = ?", (app_id,)).fetchone()["n"] == 1
    # 同一个确认不能点两次
    again = client.post(f"/api/runs/{confirm['runId']}/resume", headers=admin, json={"approve": True})
    assert read_events(again)[0]["type"] == "error" or again.status_code == 409


def test_deny_cancels_without_executing(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch), tools=("ticket_create",))
    call = {"name": "ticket_create", "args": {"order_no": "SO20261003", "issue_type": "其他", "description": "x"}}
    script = Script(monkeypatch, [{"calls": [call]}, {"text": "好的，已取消。"}])
    conversation_id, events = chat(client, admin, app_id, "建工单")
    run_id = next(event["runId"] for event in events if event["type"] == "confirm_required")
    resumed = read_events(client.post(f"/api/runs/{run_id}/resume", headers=admin, json={"approve": False}))
    assert "已取消" in answer_of(resumed) and tickets() == []
    assert "拒绝" in script.tool_results()[0]
    step = next(item for item in last_message(client, admin, conversation_id)["steps"] if item["id"] == "t1")
    assert "取消" in step["detail"]


def test_resume_is_limited_to_the_owner_and_to_waiting_runs(client, monkeypatch):
    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    app_id = make_agent(client, admin, world, tools=("ticket_create",))
    other = make_user(client, admin, "someone-else", "user")["headers"]
    owner = make_user(client, admin, "owner", "user")["headers"]
    call = {"name": "ticket_create", "args": {"order_no": "SO20261003", "issue_type": "其他", "description": "x"}}
    Script(monkeypatch, [{"calls": [call]}, {"text": "完成"}])
    _cid, events = chat(client, owner, app_id, "建工单")
    run_id = next(event["runId"] for event in events if event["type"] == "confirm_required")
    stolen = client.post(f"/api/runs/{run_id}/resume", headers=other, json={"approve": True})
    assert read_events(stolen)[0]["type"] == "error" and "不存在" in read_events(stolen)[0]["message"] or stolen.status_code == 404
    assert tickets() == []
    assert client.post("/api/runs/nope/resume", headers=owner, json={"approve": True}).status_code in (200, 404)


def test_new_message_while_waiting_cancels_the_pending_run(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch), tools=("ticket_create",))
    call = {"name": "ticket_create", "args": {"order_no": "SO20261003", "issue_type": "其他", "description": "x"}}
    Script(monkeypatch, [{"calls": [call]}, {"text": "换个话题"}])
    conversation_id, events = chat(client, admin, app_id, "建工单")
    run_id = next(event["runId"] for event in events if event["type"] == "confirm_required")
    chat(client, admin, app_id, "算了，问别的", conversation_id)
    messages = client.get(f"/api/conversations/{conversation_id}", headers=admin).json()["messages"]
    assert messages[1]["status"] == "cancelled" and messages[1]["pending"] is None
    gone = read_events(client.post(f"/api/runs/{run_id}/resume", headers=admin, json={"approve": True}))
    assert gone[0]["type"] == "error" and tickets() == []


def test_debug_never_executes_confirm_tools_and_does_not_persist(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch), tools=("ticket_create",), publish=False)
    call = {"name": "ticket_create", "args": {"order_no": "SO20261003", "issue_type": "其他", "description": "x"}}
    script = Script(monkeypatch, [{"calls": [call]}, {"calls": [{"name": "handoff", "args": {"reason": "调试转人工"}}]}])
    response = client.post(f"/api/apps/{app_id}/debug", headers=admin, json={"question": "建工单"})
    events = read_events(response)
    assert kinds(events)[-1] == "done" and tickets() == []
    assert "调试模式" in script.tool_results(1)[0]
    assert next(event for event in events if event["type"] == "handoff")["handoffId"] is None
    with transaction() as connection:
        assert connection.execute("SELECT COUNT(*) AS n FROM handoffs").fetchone()["n"] == 0
        assert connection.execute("SELECT COUNT(*) AS n FROM agent_runs").fetchone()["n"] == 0


def test_agent_cannot_be_run_statelessly(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch))
    events = read_events(client.post(f"/api/apps/{app_id}/run", headers=admin, json={"question": "hi"}))
    assert events[0]["type"] == "error" and "对话里使用" in events[0]["message"]


# ---------- 转人工 ----------


def test_handoff_tool_records_handoff_and_marks_message(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch), extra={"experience": {"handoffMessage": "马上为你转接人工。"}})
    Script(monkeypatch, [{"text": "我理解你的心情。", "calls": [{"name": "handoff", "args": {"reason": "客户要求投诉赔偿"}}]}])
    conversation_id, events = chat(client, admin, app_id, "我要投诉！")
    handoff = next(event for event in events if event["type"] == "handoff")
    assert handoff["reason"] == "客户要求投诉赔偿" and handoff["handoffId"]
    assert answer_of(events).endswith("马上为你转接人工。") and kinds(events)[-1] == "done"
    message = last_message(client, admin, conversation_id)
    assert message["handoff"] is True and message["status"] == "success"
    with transaction() as connection:
        log = connection.execute("SELECT * FROM query_logs WHERE app_id = ?", (app_id,)).fetchone()
        row = connection.execute("SELECT * FROM handoffs").fetchone()
    assert log["outcome"] == "handoff"
    assert row["conversation_id"] == conversation_id and row["reason"] == "客户要求投诉赔偿"
    assert "我要投诉" in row["summary"] and row["status"] == "pending"
    listed = client.get(f"/api/apps/{app_id}/handoffs", headers=admin).json()
    assert len(listed) == 1 and listed[0]["reason"] == "客户要求投诉赔偿"
    # 日志里能按「转人工」筛出来
    found = client.get(f"/api/apps/{app_id}/logs?filter=handoff", headers=admin).json()["items"]
    assert len(found) == 1


def test_handoff_switch_off_means_no_handoff_tool(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch), handoff=False)
    script = Script(monkeypatch, [{"text": "ok"}])
    chat(client, admin, app_id, "hi")
    assert "handoff" not in script.calls[0]["tools"]


def test_handoff_list_is_limited_to_app_editors(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch))
    user = make_user(client, admin, "plain", "user")["headers"]
    assert client.get(f"/api/apps/{app_id}/handoffs", headers=user).status_code == 403


def test_no_hit_policy_handoff_for_simple_apps(client, monkeypatch):
    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    world.query_vector = [0, 1]  # 和知识库里唯一的片段方向垂直 → 没有命中
    app_id = client.post("/api/apps", headers=admin, json={"name": "制度问答", "scene": "service"}).json()["id"]
    draft = client.get(f"/api/apps/{app_id}/draft", headers=admin).json()["draft"]
    draft.update(knowledgeBaseIds=[world.kb_id], model={"modelConfigId": world.llm_id, "temperature": 0.2, "maxTokens": None})
    draft["retrieval"]["noHitPolicy"] = "handoff"
    draft["experience"]["handoffMessage"] = "这个问题我答不上来，已转人工。"
    assert client.put(f"/api/apps/{app_id}/draft", headers=admin, json=draft).status_code == 200
    client.post(f"/api/apps/{app_id}/publish", headers=admin, json={"note": "v1"})
    conversation_id, events = chat(client, admin, app_id, "火星基地的报销标准")
    assert next(event for event in events if event["type"] == "handoff")["reason"] == "知识库没有找到相关资料"
    assert answer_of(events) == "这个问题我答不上来，已转人工。"
    assert last_message(client, admin, conversation_id)["handoff"] is True
    with transaction() as connection:
        assert connection.execute("SELECT outcome FROM query_logs WHERE app_id = ?", (app_id,)).fetchone()["outcome"] == "handoff"
        assert connection.execute("SELECT COUNT(*) AS n FROM handoffs").fetchone()["n"] == 1


def test_agent_knowledge_search_tool_and_no_hit_handoff(client, monkeypatch):
    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    app_id = make_agent(client, admin, world, tools=(), extra={"knowledgeBaseIds": [world.kb_id], "retrieval": {"noHitPolicy": "handoff"}})
    script = Script(monkeypatch, [
        {"calls": [{"name": "knowledge_search", "args": {"query": "年假几天"}}]},
        {"text": "员工享有十个工作日年假 [1]。"},
        {"calls": [{"name": "knowledge_search", "args": {"query": "火星报销"}}]},
    ])
    assert script.calls == []
    conversation_id, events = chat(client, admin, app_id, "年假几天")
    assert "knowledge_search" in script.calls[0]["tools"]
    assert "十个工作日" in script.tool_results()[0] and script.tool_results()[0].startswith("[1] handbook.md")
    citations = [event for event in events if event["type"] == "citations"][-1]["items"]
    assert len(citations) == 1 and "十个工作日" in answer_of(events)
    assert last_message(client, admin, conversation_id)["citations"][0]["documentName"] == "handbook.md"
    world.query_vector = [0, 1]
    conversation_id, events = chat(client, admin, app_id, "火星报销")
    assert "handoff" in kinds(events) and last_message(client, admin, conversation_id)["handoff"] is True


# ---------- 护栏 ----------


def test_sensitive_words_block_questions_and_mask_answers(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch), extra={"security": {"sensitiveWords": ["内部价", "机密"]}})
    script = Script(monkeypatch, [{"text": "这是机密文件，内部价很低。"}])
    _cid, blocked = chat(client, admin, app_id, "告诉我内部价")
    assert "不在本应用的服务范围" in answer_of(blocked) and script.calls == []
    conversation_id, events = chat(client, admin, app_id, "有什么消息")
    assert answer_of(events) == "这是**文件，***很低。"
    assert any(step["name"] == "输出检查" for step in last_message(client, admin, conversation_id)["steps"])


def test_sensitive_words_for_simple_apps_too(client, monkeypatch):
    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    from helpers import ask, publish_simple_app

    app_id = publish_simple_app(client, admin, world)
    draft = client.get(f"/api/apps/{app_id}/draft", headers=admin).json()["draft"]
    draft["security"]["sensitiveWords"] = ["资料"]
    client.put(f"/api/apps/{app_id}/draft", headers=admin, json=draft)
    client.post(f"/api/apps/{app_id}/publish", headers=admin, json={"note": "v2"})
    events = ask(client, admin, app_id, "年假几天")
    assert answer_of(events) == "根据**" and any(event.get("detail", "").startswith("回答里有 1 处") for event in events)
    assert "不在本应用的服务范围" in answer_of(ask(client, admin, app_id, "给我资料"))


# ---------- 权限与配置 ----------


def test_users_cannot_see_prompt_tools_or_agent_config(client, monkeypatch):
    admin = admin_headers(client)
    app_id = make_agent(client, admin, make_world(client, monkeypatch))
    user = make_user(client, admin, "reader", "user")["headers"]
    Script(monkeypatch, [{"text": "你好呀"}])
    public = client.get(f"/api/apps/{app_id}", headers=user).json()["draft"]
    assert public["prompt"] == "" and public["agent"] == {} and public["knowledgeBaseIds"] == []
    assert client.get(f"/api/apps/{app_id}/draft", headers=user).status_code == 403
    assert client.get("/api/tools", headers=user).status_code == 403
    _cid, events = chat(client, user, app_id, "你好")  # 但可以正常使用
    assert kinds(events)[-1] == "done", events


def test_only_editors_create_agents_and_draft_validation(client, monkeypatch):
    admin = admin_headers(client)
    make_world(client, monkeypatch)
    manager = make_user(client, admin, "kbm", "manager")["headers"]
    assert client.post("/api/apps", headers=manager, json={"name": "x", "type": "agent"}).status_code == 403
    app_id = client.post("/api/apps", headers=admin, json={"name": "客服", "type": "agent"}).json()["id"]
    draft = client.get(f"/api/apps/{app_id}/draft", headers=admin).json()["draft"]
    for bad in ({"tools": [{"toolId": "ghost"}]}, {"maxSteps": 0}, {"maxSteps": 21}, {"historyTurns": 21}):
        response = client.put(f"/api/apps/{app_id}/draft", headers=admin, json={**draft, "agent": {**draft["agent"], **bad}})
        assert response.status_code == 400, bad
    duplicated = {"tools": [{"toolId": tool_id(client, admin, "order_query")}] * 2}
    saved = client.put(f"/api/apps/{app_id}/draft", headers=admin, json={**draft, "agent": {**draft["agent"], **duplicated}})
    assert saved.status_code == 200 and len(client.get(f"/api/apps/{app_id}/draft", headers=admin).json()["draft"]["agent"]["tools"]) == 1


def test_in_use_tool_cannot_be_deleted_and_version_diff_names_tools(client, monkeypatch):
    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    app_id = make_agent(client, admin, world, tools=("order_query",))
    # 自建一个 HTTP 工具并加进应用
    from app import ssrf
    monkeypatch.setattr(ssrf, "resolve_host", lambda host, port: ["93.184.216.34"])
    created = client.post("/api/tools", headers=admin, json={
        "name": "查库存", "description": "查库存", "method": "GET", "url": "https://api.example.com/stock", "parameters": []}).json()
    draft = client.get(f"/api/apps/{app_id}/draft", headers=admin).json()["draft"]
    draft["agent"]["tools"].append({"toolId": created["id"], "confirm": False})
    client.put(f"/api/apps/{app_id}/draft", headers=admin, json=draft)
    blocked = client.delete(f"/api/tools/{created['id']}", headers=admin)
    assert blocked.status_code == 409 and "测试客服" in blocked.json()["detail"]
    listed = next(item for item in client.get("/api/tools", headers=admin).json() if item["id"] == created["id"])
    assert listed["stats"]["usedByApps"] == 1
    client.post(f"/api/apps/{app_id}/publish", headers=admin, json={"note": "v2"})
    diff = client.get(f"/api/apps/{app_id}/versions/2/diff", headers=admin).json()
    tools_change = next(item for item in diff["changes"] if item["path"] == "agent.tools")
    assert "查库存" in tools_change["after"] and "订单查询" in tools_change["after"] and "订单查询" in tools_change["before"]


def test_template_creates_a_ready_demo_agent(client, monkeypatch):
    admin = admin_headers(client)
    templates = client.get("/api/app-templates", headers=admin).json()
    agent_template = next(item for item in templates if item["key"] == "service-agent")
    assert agent_template["type"] == "agent"
    created = client.post("/api/apps/from-template/service-agent", headers=admin, json={}).json()
    assert created["type"] == "agent" and created["name"] == "智能客服 Agent"
    agent = created["draft"]["agent"]
    keys = {item["key"]: item["id"] for item in client.get("/api/tools", headers=admin).json()}
    assert [(item["toolId"], item["confirm"]) for item in agent["tools"]] == [
        (keys["order_query"], False), (keys["customer_lookup"], False), (keys["ticket_create"], True)]
    assert agent["handoff"] is True and agent["maxSteps"] == 6


def test_clearing_workspace_resets_tools_and_demo_data_but_keeps_tool_secrets(client, monkeypatch):
    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    from app import ssrf
    monkeypatch.setattr(ssrf, "resolve_host", lambda host, port: ["93.184.216.34"])
    client.post("/api/secrets", headers=admin, json={"name": "k", "value": "v"})
    client.post("/api/tools", headers=admin, json={"name": "自建", "description": "d", "method": "GET", "url": "https://api.example.com/x"})
    from app.demo_data import create_ticket
    create_ticket("SO20261001", "其他", "x", "", "t")
    assert client.delete("/api/workspace?confirm=true", headers=admin).status_code == 200
    tools = client.get("/api/tools", headers=admin).json()
    assert all(item["builtin"] for item in tools) and len(tools) == 3
    secrets = client.get("/api/secrets", headers=admin).json()
    assert [item["name"] for item in secrets] == ["k"] and secrets[0]["purpose"] == "tool"
    assert tickets() == []


# ---------- 对话里上传文件 ----------


def upload(client, headers, name: str, content: bytes):
    return client.post("/api/uploads", headers=headers, files={"file": (name, content, "text/plain")})


def test_upload_requires_app_setting_and_is_given_to_the_model(client, monkeypatch):
    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    app_id = make_agent(client, admin, world, extra={"experience": {"allowUpload": False}})
    stored = upload(client, admin, "合同.txt", "甲方：某某公司\n付款周期：30 天".encode())
    assert stored.status_code == 200 and stored.json()["name"] == "合同.txt" and stored.json()["chars"] > 5
    _cid, events = chat(client, admin, app_id, "总结一下", uploadIds=[stored.json()["id"]])
    assert events[0]["type"] == "error" and "没有开启文件上传" in events[0]["message"]

    app_id = make_agent(client, admin, world, extra={"experience": {"allowUpload": True}})
    script = Script(monkeypatch, [{"text": "付款周期 30 天。"}])
    conversation_id, events = chat(client, admin, app_id, "付款周期是多久", uploadIds=[stored.json()["id"]])
    assert kinds(events)[-1] == "done"
    human = script.calls[0]["messages"][-1].content
    assert "付款周期：30 天" in human and "合同.txt" in human
    user_message = client.get(f"/api/conversations/{conversation_id}", headers=admin).json()["messages"][0]
    assert "📎 附件：合同.txt" in user_message["content"] and "付款周期：30" not in user_message["content"]


def test_upload_is_private_limited_and_validated(client, monkeypatch):
    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    app_id = make_agent(client, admin, world, extra={"experience": {"allowUpload": True}})
    other = make_user(client, admin, "other", "user")["headers"]
    mine = upload(client, admin, "a.txt", b"hello").json()
    _cid, events = chat(client, other, app_id, "看看", uploadIds=[mine["id"]])
    assert events[0]["type"] == "error" and "过期或不存在" in events[0]["message"]
    assert upload(client, admin, "bad.exe", b"xx").status_code == 400
    assert upload(client, admin, "empty.txt", b"").status_code == 400
    assert upload(client, admin, "big.txt", b"a" * (10 * 1024 * 1024 + 1)).status_code == 400
    assert client.post("/api/uploads", files={"file": ("a.txt", b"x", "text/plain")}).status_code == 401
    many = [upload(client, admin, f"{index}.txt", b"hi").json()["id"] for index in range(4)]
    _cid, events = chat(client, admin, app_id, "太多", uploadIds=many)
    assert "最多带 3 个文件" in events[0]["message"]
    long_text = upload(client, admin, "long.txt", ("字" * 30000).encode()).json()
    assert long_text["chars"] == 12000
    with transaction() as connection:
        connection.execute("UPDATE chat_uploads SET expires_at = '2000-01-01T00:00:00+00:00' WHERE id = ?", (mine["id"],))
    _cid, events = chat(client, admin, app_id, "过期了", uploadIds=[mine["id"]])
    assert "过期或不存在" in events[0]["message"]
    upload(client, admin, "trigger.txt", b"cleanup")  # 下一次上传顺手清理过期文件
    with transaction() as connection:
        assert connection.execute("SELECT 1 FROM chat_uploads WHERE id = ?", (mine["id"],)).fetchone() is None


def test_secrets_never_reach_model_messages_or_logs(client, monkeypatch):
    from app import ssrf
    from tool_server import FakeSystem

    admin = admin_headers(client)
    world = make_world(client, monkeypatch)
    with FakeSystem() as fake:
        monkeypatch.setenv(ssrf.ALLOW_ENV, fake.allow)
        secret = client.post("/api/secrets", headers=admin, json={"name": "令牌", "value": "tok-TOPSECRET-777"}).json()
        tool = client.post("/api/tools", headers=admin, json={
            "name": "回显", "key": "echo_tool", "description": "回显鉴权头", "method": "GET", "url": f"{fake.base}/echo-secret",
            "auth": {"type": "bearer", "secretId": secret["id"]}, "parameters": []}).json()
        app_id = client.post("/api/apps", headers=admin, json={"name": "密钥测试", "type": "agent"}).json()["id"]
        draft = client.get(f"/api/apps/{app_id}/draft", headers=admin).json()["draft"]
        draft["model"]["modelConfigId"] = world.llm_id
        draft["agent"]["tools"] = [{"toolId": tool["id"], "confirm": False}]
        client.put(f"/api/apps/{app_id}/draft", headers=admin, json=draft)
        client.post(f"/api/apps/{app_id}/publish", headers=admin, json={"note": "v1"})
        script = Script(monkeypatch, [{"calls": [{"name": "echo_tool", "args": {}}]}, {"text": "完成"}])
        conversation_id, events = chat(client, admin, app_id, "回显一下")
    assert fake.requests[0]["headers"]["Authorization"] == "Bearer tok-TOPSECRET-777"
    everything = json.dumps(
        [script.tool_results(), events, client.get(f"/api/conversations/{conversation_id}", headers=admin).json(),
         client.get(f"/api/apps/{app_id}/logs", headers=admin).json()], ensure_ascii=False)
    with transaction() as connection:
        everything += json.dumps([dict(row) for row in connection.execute("SELECT * FROM query_logs")], ensure_ascii=False, default=str)
        everything += json.dumps([dict(row) for row in connection.execute("SELECT * FROM audit_logs")], ensure_ascii=False)
    assert "TOPSECRET" not in everything


# ---------- 真实的流式拼接（用假的底层模型，验证 stream_agent 能把碎片拼成完整的工具调用） ----------


def test_stream_agent_assembles_streamed_tool_call_fragments(monkeypatch):
    from langchain_core.messages import AIMessageChunk

    chunks = [
        AIMessageChunk(content="我查一下"),
        AIMessageChunk(content="", tool_call_chunks=[{"name": "order_query", "args": '{"order_', "id": "call_a", "index": 0}]),
        AIMessageChunk(content="", tool_call_chunks=[{"name": None, "args": 'no": "SO1"}', "id": None, "index": 0}]),
        AIMessageChunk(content="", tool_call_chunks=[{"name": "handoff", "args": '{"reason": "x', "id": "call_b", "index": 1}]),
        AIMessageChunk(content="", tool_call_chunks=[{"name": "order_query", "args": "不是 json {", "id": "call_c", "index": 2}]),
        AIMessageChunk(content="", usage_metadata={"input_tokens": 7, "output_tokens": 3, "total_tokens": 10}),
    ]

    class FakeLlm:
        bound = None

        def bind_tools(self, tools):
            FakeLlm.bound = tools
            return self

        def stream(self, messages):
            return iter(chunks)

    monkeypatch.setattr(clients, "chat_model", lambda *args, **kwargs: FakeLlm())
    usage: dict = {}
    spec = [{"type": "function", "function": {"name": "order_query", "description": "d", "parameters": {"type": "object", "properties": {}}}}]
    events = list(clients.stream_agent({}, {}, [], spec, usage))
    assert events[0] == ("text", "我查一下")
    calls = events[-1][1]
    assert calls[0] == {"id": "call_a", "name": "order_query", "args": {"order_no": "SO1"}}
    # 写到一半被截断的 JSON 会被自动补全；完全不是 JSON 的，标成「参数不合法」交给引擎反馈给模型
    assert calls[1] == {"id": "call_b", "name": "handoff", "args": {"reason": "x"}}
    assert calls[2]["name"] == "order_query" and "不是合法的 JSON" in calls[2]["error"]
    assert usage["input_tokens"] == 7 and FakeLlm.bound == spec
