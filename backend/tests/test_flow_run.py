"""Chat Flow 执行器（M6b）：用「剧本式」假模型跑通两条示例流程、暂停与恢复、失败策略、调试、评测、日志。

假模型按提示词里的记号决定回答（分类/提取/风险清单/大纲），并记下每次调用收到的提示词，
测试据此检查变量有没有按 {{节点.字段}} 正确传下去。
"""

import json

import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import SystemMessage

from app import clients
from app.db import transaction
from app.main import create_app

USE_ROLE_SHIM = False

from helpers import admin_headers, bearer, login, make_department, make_user, make_world, read_events


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def team(client):
    admin = admin_headers(client)
    dept = make_department(client, admin, "法务部")
    return {
        "admin": admin,
        "dev": make_user(client, admin, "dev", "developer", dept["id"])["headers"],
        "user": make_user(client, admin, "user", "user", dept["id"])["headers"],
    }


class FakeModel:
    """按提示词里的记号回答，并记录每次调用的（系统提示词，用户提示词）。"""

    def __init__(self, monkeypatch, *, category="采购合同", risk="高风险：付款条款不对等。", fail_times=0):
        self.calls: list[tuple[str, str]] = []
        self.category, self.risk, self.fail_times = category, risk, fail_times
        self.outline_count = 0
        monkeypatch.setattr(clients, "stream_answer", self._stream)

    def _stream(self, provider, model, messages, usage, *, temperature=0.2, max_tokens=None):
        system = next((item.content for item in messages if isinstance(item, SystemMessage)), "")
        prompt = messages[-1].content
        self.calls.append((system, prompt))
        if self.fail_times:
            self.fail_times -= 1
            raise RuntimeError("模型临时故障")
        usage.update({"input_tokens": 10, "output_tokens": 5})
        if "【分类】可选类别：" in prompt:
            reply = self.category
        elif "【提取】需要的项：" in prompt:
            keys = prompt.split("【提取】需要的项：")[1].splitlines()[0].split("|")
            reply = json.dumps({key: f"演示{key}" for key in keys}, ensure_ascii=False)
        elif "请输出风险清单" in prompt:
            reply = self.risk
        elif "请给出分章节的报告大纲" in prompt:
            self.outline_count += 1
            reply = f"大纲第{self.outline_count}版"
        elif "请按大纲写出完整的报告正文" in prompt:
            reply = "报告正文"
        else:
            reply = f"回答：{prompt[:20]}"
        yield from (reply[index : index + 4] for index in range(0, len(reply), 4))


def fill(flow: dict, world) -> dict:
    for node in flow["nodes"]:
        if "modelConfigId" in node["config"]:
            node["config"]["modelConfigId"] = world.llm_id
        if node["type"] == "knowledge":
            node["config"]["knowledgeBaseIds"] = [world.kb_id]
    return flow


def make_app(client, headers, world, template: str | None = None, *, edit=None, publish=True) -> str:
    """建 Chat Flow 应用：用模板或空白流程，填好模型和知识库，可选改流程，发布。"""
    if template:
        app_id = client.post(f"/api/apps/from-template/{template}", headers=headers, json={}).json()["id"]
    else:
        app_id = client.post("/api/apps", headers=headers, json={"name": "测试流程", "scene": "report", "type": "chatflow"}).json()["id"]
    draft = client.get(f"/api/apps/{app_id}/draft", headers=headers).json()["draft"]
    draft["flow"] = fill(draft["flow"], world)
    if edit:
        edit(draft["flow"])
    response = client.put(f"/api/apps/{app_id}/draft", headers=headers, json=draft)
    assert response.status_code == 200, response.text
    if publish:
        assert client.post(f"/api/apps/{app_id}/publish", headers=headers, json={"note": "v1"}).status_code == 200
    return app_id


def send(client, headers, app_id, question="开始", conversation_id=None, **extra):
    if conversation_id is None:
        conversation_id = client.post(f"/api/apps/{app_id}/conversations", headers=headers).json()["id"]
    response = client.post(f"/api/conversations/{conversation_id}/messages", headers=headers, json={"content": question, **extra})
    assert response.status_code == 200, response.text
    return conversation_id, read_events(response)


def resume(client, headers, run_id, **body):
    response = client.post(f"/api/runs/{run_id}/resume", headers=headers, json=body)
    assert response.status_code == 200, response.text
    return read_events(response)


def kinds(events):
    return [event["type"] for event in events]


def answer_of(events):
    return "".join(event["text"] for event in events if event["type"] == "token")


def step_names(events, status="done"):
    final: dict[str, dict] = {}
    for event in events:
        if event["type"] == "step":
            final[event["id"]] = event
    return [item["name"] for item in final.values() if item["status"] == status]


def last_message(client, headers, conversation_id):
    return client.get(f"/api/conversations/{conversation_id}", headers=headers).json()["messages"][-1]


def logs(app_id):
    with transaction() as connection:
        return [dict(row) for row in connection.execute("SELECT * FROM query_logs WHERE app_id = ? ORDER BY created_at", (app_id,))]


# ---------- 行业研究报告撰写：停下来问人、重来、恢复 ----------


def test_report_flow_pauses_for_form_and_choice_then_finishes(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    model = FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    conversation_id, events = send(client, team["dev"], app_id, "帮我写一份储能行业报告")
    assert kinds(events)[0] == "route" and kinds(events)[-1] == "paused"
    form = next(event for event in events if event["type"] == "input_required")
    assert form["kind"] == "form" and [item["key"] for item in form["fields"]] == ["报告主题", "读者", "篇幅"]
    run_id = form["runId"]

    # 刷新页面也不丢：消息停在 waiting，待填写的内容还在，运行记录里能看到
    message = last_message(client, team["dev"], conversation_id)
    assert message["status"] == "waiting" and message["pending"]["kind"] == "form" and message["pending"]["runId"] == run_id
    run = client.get(f"/api/flow-runs/{run_id}", headers=team["dev"]).json()
    assert run["status"] == "waiting" and run["pending"]["nodeId"] == "form"

    # 必填没填：报错，但流程继续停着
    bad = resume(client, team["dev"], run_id, answer={"报告主题": ""})
    assert bad[-1]["type"] == "error"
    assert "请填写报告主题" in bad[-1]["message"]
    assert client.get(f"/api/flow-runs/{run_id}", headers=team["dev"]).json()["status"] == "waiting"

    # 填表 → 检索 → 生成大纲 → 停在「确认大纲」
    events = resume(client, team["dev"], run_id, answer={"报告主题": "储能行业竞争格局", "读者": "公司管理层", "篇幅": "3000 字"})
    choice = next(event for event in events if event["type"] == "input_required")
    assert choice["kind"] == "choice" and {item["id"] for item in choice["options"]} == {"go", "redo"} and choice["allowNote"]
    assert "检索行业研究库" in step_names(events) and "生成大纲" in step_names(events)
    assert "报告主题：储能行业竞争格局" in model.calls[-1][1] and "读者：公司管理层" in model.calls[-1][1]

    # 不满意：带着修改意见重来 → 大纲重新生成，修改意见传进了提示词
    events = resume(client, team["dev"], run_id, choice="redo", note="多写一章风险")
    again = next(event for event in events if event["type"] == "input_required")
    assert again["kind"] == "choice" and again["round"] == 2
    assert "多写一章风险" in model.calls[-1][1] and model.outline_count == 2

    # 确认：撰写全文并回复
    events = resume(client, team["dev"], run_id, choice="go")
    assert kinds(events)[-1] == "done"
    text = answer_of(events)
    assert text.startswith("报告正文") and "参考资料" in text
    message = last_message(client, team["dev"], conversation_id)
    assert message["status"] == "success" and message["content"].startswith("报告正文") and not message["pending"]
    assert [step["name"] for step in message["steps"] if step["name"] == "生成大纲"] == ["生成大纲", "生成大纲"]
    assert client.get(f"/api/flow-runs/{run_id}", headers=team["dev"]).json()["status"] == "done"
    # 已经处理过的运行不能再答复
    assert "已经处理过" in resume(client, team["dev"], run_id, choice="go")[-1]["message"]

    [entry] = logs(app_id)
    assert entry["status"] == "success" and entry["channel"] == "workbench"
    assert any(step["name"] == "撰写全文" for step in json.loads(entry["trace"])["steps"])


def test_choice_redo_limit_stops_the_run(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)

    def edit(flow):
        next(node for node in flow["nodes"] if node["id"] == "confirm")["config"]["maxRounds"] = 1

    app_id = make_app(client, team["dev"], world, "flow-report", edit=edit)
    _, events = send(client, team["dev"], app_id)
    run_id = events[-1]["runId"]
    resume(client, team["dev"], run_id, answer={"报告主题": "主题"})
    resume(client, team["dev"], run_id, choice="redo")
    events = resume(client, team["dev"], run_id, choice="redo")
    assert events[-1]["type"] == "error" and "已经重来了 1 次" in events[-1]["message"]
    assert client.get(f"/api/flow-runs/{run_id}", headers=team["dev"]).json()["status"] == "failed"


def test_new_message_cancels_waiting_run(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    conversation_id, events = send(client, team["dev"], app_id)
    run_id = events[-1]["runId"]
    send(client, team["dev"], app_id, "换个话题", conversation_id)
    assert client.get(f"/api/flow-runs/{run_id}", headers=team["dev"]).json()["status"] == "cancelled"
    assert "已经处理过" in resume(client, team["dev"], run_id, choice="go")[-1]["message"]


def test_only_the_asker_can_resume(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    _, events = send(client, team["dev"], app_id)
    run_id = events[-1]["runId"]
    assert "不存在" in resume(client, team["admin"], run_id, answer={})[-1]["message"]


# ---------- 合同风险审校：上传文件、提取、分类、分支 ----------


def upload(client, headers, text="甲方：甲公司 乙方：乙公司 付款条款：先款后货") -> str:
    response = client.post("/api/uploads", headers=headers, files={"file": ("合同.txt", text.encode(), "text/plain")})
    assert response.status_code == 200, response.text
    return response.json()["id"]


def test_contract_flow_high_and_low_risk_branches(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    model = FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-contract")

    _, events = send(client, team["dev"], app_id, "请审校", upload_ids=[upload(client, team["dev"])])
    assert kinds(events)[-1] == "done"
    names = step_names(events)
    assert names[:4] == ["开始", "解析合同文本", "提取合同要素", "识别合同类型"]
    assert "检索采购条款库" in names and "检索销售条款库" not in names and "输出风险报告" in names
    assert "输出审校结论" not in names
    assert "发现高风险条款" in answer_of(events)
    # 上游变量传到了下游：提取到的要素进了「逐条比对」的提示词，合同正文也在
    review_prompt = next(prompt for _, prompt in model.calls if "请输出风险清单" in prompt)
    assert "甲方 演示甲方" in review_prompt and "先款后货" in review_prompt

    model.risk = "整体风险较低。"
    _, events = send(client, team["dev"], app_id, "请审校", upload_ids=[upload(client, team["dev"])])
    assert "输出审校结论" in step_names(events) and "输出风险报告" not in step_names(events)
    assert "未发现高风险条款" in answer_of(events)

    model.category = "完全不认识的类别"
    _, events = send(client, team["dev"], app_id, "请审校", upload_ids=[upload(client, team["dev"])])
    assert "暂不支持" in step_names(events) and "暂不支持这类合同" in answer_of(events)


# ---------- 失败策略 ----------


def llm_flow(client, headers, world, on_error):
    def edit(flow):
        next(node for node in flow["nodes"] if node["type"] == "llm")["onError"] = on_error

    return make_app(client, headers, world, None, edit=edit)


def test_stop_policy_fails_the_run_and_names_the_node(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch, fail_times=1)
    app_id = llm_flow(client, team["dev"], world, "stop")
    conversation_id, events = send(client, team["dev"], app_id, "你好")
    assert events[-1]["type"] == "error" and "流程在「AI 对话」出错" in events[-1]["message"] and "模型临时故障" in events[-1]["message"]
    message = last_message(client, team["dev"], conversation_id)
    assert message["status"] == "failed"
    assert [(step["name"], step["status"]) for step in message["steps"]][-1] == ("AI 对话", "failed")
    [entry] = logs(app_id)
    assert entry["status"] == "failed" and entry["outcome"] == "failed"


def test_retry_policy_tries_again_then_succeeds(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    model = FakeModel(monkeypatch, fail_times=2)
    app_id = llm_flow(client, team["dev"], world, "retry")
    _, events = send(client, team["dev"], app_id, "你好")
    assert kinds(events)[-1] == "done" and len(model.calls) == 3
    retry_notes = [event["detail"] for event in events if event["type"] == "step" and "正在重试" in event.get("detail", "")]
    assert len(retry_notes) == 2 and "第 1 次出错" in retry_notes[0]


def test_retry_policy_gives_up_after_two_retries(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    model = FakeModel(monkeypatch, fail_times=5)
    app_id = llm_flow(client, team["dev"], world, "retry")
    _, events = send(client, team["dev"], app_id, "你好")
    assert events[-1]["type"] == "error" and len(model.calls) == 3


# ---------- 调度：分叉与合并按拓扑顺序 ----------


def test_merge_node_waits_for_every_active_branch(client, team, monkeypatch):
    """开始 → A、B；A → 合并；B → C → 合并。合并必须在 C 之后跑，而且只跑一次。"""
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)

    def edit(flow):
        def join(node_id, title, template):
            return {"id": node_id, "type": "text_join", "title": title, "desc": "", "position": {"x": 0, "y": 0},
                    "config": {"template": template}, "onError": "stop"}

        flow["nodes"] = [
            next(node for node in flow["nodes"] if node["type"] == "start"),
            join("a", "甲", "甲说"), join("b", "乙", "乙说"), join("c", "丙", "{{乙.文本}}再说"),
            join("m", "汇合", "{{甲.文本}}+{{丙.文本}}"),
            {"id": "r", "type": "reply", "title": "回复", "desc": "", "position": {"x": 0, "y": 0}, "config": {"content": "{{汇合.文本}}"}, "onError": "stop"},
            {"id": "e", "type": "end", "title": "结束", "desc": "", "position": {"x": 0, "y": 0}, "config": {}, "onError": "stop"},
        ]
        edges = [("start", "a"), ("start", "b"), ("a", "m"), ("b", "c"), ("c", "m"), ("m", "r"), ("r", "e")]
        flow["edges"] = [{"id": f"{s}-{t}", "source": s, "sourceHandle": "out", "target": t} for s, t in edges]

    app_id = make_app(client, team["dev"], world, None, edit=edit)
    _, events = send(client, team["dev"], app_id, "你好")
    order = [event["name"] for event in events if event["type"] == "step" and event["status"] == "running" and event["name"] in {"甲", "乙", "丙", "汇合"}]
    assert order.index("汇合") > order.index("丙") and order.count("汇合") == 1
    assert answer_of(events) == "甲说+乙说再说"


# ---------- 转人工、安全、空回复 ----------


def test_handoff_node_records_handoff_and_ends(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)

    def edit(flow):
        flow["nodes"] = [node for node in flow["nodes"] if node["id"] not in ("kb", "llm", "reply")]
        flow["nodes"].insert(1, {"id": "h", "type": "handoff", "title": "转给客服", "desc": "", "position": {"x": 0, "y": 0},
                                  "config": {"reason": "用户说：{{开始.用户问题}}"}, "onError": "stop"})
        flow["nodes"] = [node for node in flow["nodes"] if node["id"] != "end"]
        flow["edges"] = [{"id": "s-h", "source": "start", "sourceHandle": "out", "target": "h"}]

    app_id = make_app(client, team["dev"], world, None, edit=edit)
    conversation_id, events = send(client, team["dev"], app_id, "我要投诉")
    assert "handoff" in kinds(events) and kinds(events)[-1] == "done"
    assert next(event for event in events if event["type"] == "handoff")["reason"] == "用户说：我要投诉"
    assert last_message(client, team["dev"], conversation_id)["handoff"] is True
    assert len(client.get(f"/api/apps/{app_id}/handoffs", headers=team["dev"]).json()) == 1
    assert logs(app_id)[0]["outcome"] == "handoff"


def test_forbidden_topic_is_refused_before_any_node_runs(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    model = FakeModel(monkeypatch)

    def edit(flow):
        pass

    app_id = make_app(client, team["dev"], world, None, publish=False)
    draft = client.get(f"/api/apps/{app_id}/draft", headers=team["dev"]).json()["draft"]
    draft["security"]["forbiddenTopics"] = ["内幕"]
    client.put(f"/api/apps/{app_id}/draft", headers=team["dev"], json=draft)
    client.post(f"/api/apps/{app_id}/publish", headers=team["dev"], json={"note": "v1"})
    _, events = send(client, team["dev"], app_id, "说说内幕消息")
    assert "不在本应用的服务范围" in answer_of(events) and not model.calls


def test_run_is_blocked_when_the_published_flow_lost_its_model(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world)
    with transaction() as connection:
        connection.execute("DELETE FROM models WHERE id = ?", (world.llm_id,))
    _, events = send(client, team["dev"], app_id, "你好")
    assert events[-1]["type"] == "error" and "还不能运行" in events[-1]["message"]


# ---------- 调用工具：需要确认时暂停 ----------


def tool_flow(client, headers, world, confirm):
    tools = client.get("/api/tools", headers=headers).json()
    ticket = next(item["id"] for item in tools if item["key"] == "ticket_create")

    def edit(flow):
        flow["nodes"] = [node for node in flow["nodes"] if node["id"] in ("start", "reply", "end")]
        flow["nodes"].insert(1, {"id": "t", "type": "tool", "title": "建工单", "desc": "", "position": {"x": 0, "y": 0},
                                  "config": {"toolId": ticket, "confirm": confirm,
                                             "args": {"order_no": "SO20261001", "issue_type": "物流延迟", "description": "{{开始.用户问题}}"}},
                                  "onError": "stop"})
        next(node for node in flow["nodes"] if node["id"] == "reply")["config"]["content"] = "结果：{{建工单.结果}}"
        flow["edges"] = [{"id": f"{s}-{t}", "source": s, "sourceHandle": "out", "target": t}
                         for s, t in (("start", "t"), ("t", "reply"), ("reply", "end"))]

    return make_app(client, headers, world, None, edit=edit)


def tickets():
    with transaction() as connection:
        return [dict(row) for row in connection.execute("SELECT * FROM demo_tickets")]


def test_tool_node_with_confirm_waits_and_runs_only_after_approval(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = tool_flow(client, team["dev"], world, confirm=True)
    _, events = send(client, team["dev"], app_id, "快递一直没到")
    pending = next(event for event in events if event["type"] == "input_required")
    assert pending["kind"] == "confirm" and pending["toolName"] and pending["args"]["description"] == "快递一直没到"
    assert tickets() == []
    events = resume(client, team["dev"], pending["runId"], approve=True)
    assert kinds(events)[-1] == "done" and len(tickets()) == 1 and "结果：" in answer_of(events)

    _, events = send(client, team["dev"], app_id, "再来一次")
    events = resume(client, team["dev"], events[-1]["runId"], approve=False)
    assert kinds(events)[-1] == "done" and len(tickets()) == 1 and "用户取消了这次操作" in answer_of(events)


def test_tool_node_without_confirm_runs_directly(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = tool_flow(client, team["dev"], world, confirm=False)
    _, events = send(client, team["dev"], app_id, "快递一直没到")
    assert kinds(events)[-1] == "done" and len(tickets()) == 1
    step = next(event for event in events if event["type"] == "step" and event["name"] == "建工单" and event["status"] == "done")
    assert step["kind"] == "tool" and step["nodeType"] == "tool"


# ---------- 画布整体调试和单节点调试 ----------


def test_debug_run_uses_unsaved_flow_and_survives_a_refresh(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report", publish=False)
    draft = client.get(f"/api/apps/{app_id}/draft", headers=team["dev"]).json()["draft"]
    flow = fill(draft["flow"], world)
    next(node for node in flow["nodes"] if node["id"] == "reply")["config"]["content"] = "【调试版】{{合并全文与引用.文本}}"
    response = client.post(f"/api/apps/{app_id}/flow/run", headers=team["dev"], json={"flow": flow, "question": "写报告"})
    events = read_events(response)
    form = next(event for event in events if event["type"] == "input_required")
    # step 事件带 nodeId，画布靠它给节点上色
    assert any(event["type"] == "step" and event.get("nodeId") == "form" for event in events)
    # 刷新后：列表里有这次调试，详情里还有等待填写的内容
    runs = client.get(f"/api/apps/{app_id}/flow-runs?mode=debug", headers=team["dev"]).json()
    assert runs[0]["id"] == form["runId"] and runs[0]["status"] == "waiting"
    detail = client.get(f"/api/flow-runs/{form['runId']}", headers=team["dev"]).json()
    assert detail["pending"]["kind"] == "form" and any(step["nodeId"] == "start" for step in detail["steps"])
    resume(client, team["dev"], form["runId"], answer={"报告主题": "主题"})
    events = resume(client, team["dev"], form["runId"], choice="go")
    assert answer_of(events).startswith("【调试版】报告正文")
    # 调试的日志记在调试渠道，不进业务日志
    assert {item["channel"] for item in logs(app_id)} == {"debug"}
    finished = client.get(f"/api/flow-runs/{form['runId']}", headers=team["dev"]).json()
    assert finished["status"] == "done" and finished["answer"].startswith("【调试版】")


def test_debug_requires_editor_and_reports_flow_problems(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, publish=False)
    assert client.post(f"/api/apps/{app_id}/flow/run", headers=team["user"], json={"question": "x"}).status_code == 403
    assert client.get(f"/api/apps/{app_id}/flow-runs", headers=team["user"]).status_code == 403
    draft = client.get(f"/api/apps/{app_id}/draft", headers=team["dev"]).json()["draft"]
    draft["flow"]["edges"] = []
    broken = read_events(client.post(f"/api/apps/{app_id}/flow/run", headers=team["dev"], json={"flow": draft["flow"], "question": "x"}))
    assert broken[-1]["type"] == "error" and "还不能运行" in broken[-1]["message"]


def test_debug_single_node(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    model = FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report", publish=False)
    flow = client.get(f"/api/apps/{app_id}/draft", headers=team["dev"]).json()["draft"]["flow"]

    # 先问这个节点要哪些上游变量，再带着假数据跑
    calls_before = len(model.calls)
    first = client.post(f"/api/apps/{app_id}/flow/debug-node", headers=team["dev"], json={"flow": flow, "nodeId": "write", "needsOnly": True}).json()
    assert {item["key"] for item in first["needs"]} == {"生成大纲.text", "检索行业研究库.引用内容"}
    assert len(model.calls) == calls_before
    result = client.post(f"/api/apps/{app_id}/flow/debug-node", headers=team["dev"], json={
        "flow": flow, "nodeId": "write", "inputs": {"生成大纲.text": "我的大纲", "检索行业研究库.引用内容": "我的资料"}}).json()
    assert result["ok"] and result["outputs"]["text"] == "报告正文" and result["output"] == "报告正文"
    assert "我的大纲" in model.calls[-1][1] and "我的资料" in model.calls[-1][1]

    join = client.post(f"/api/apps/{app_id}/flow/debug-node", headers=team["dev"], json={
        "flow": flow, "nodeId": "join", "inputs": {"撰写全文.text": "正文", "检索行业研究库.引用内容": "资料"}}).json()
    assert join["outputs"]["文本"] == "正文\n\n---\n参考资料：\n资料"

    # 出错原样告诉用户；需要真人填写的节点不能单独跑
    model.fail_times = 1
    failed = client.post(f"/api/apps/{app_id}/flow/debug-node", headers=team["dev"], json={"flow": flow, "nodeId": "write"}).json()
    assert failed["ok"] is False and "模型临时故障" in failed["error"]
    refused = client.post(f"/api/apps/{app_id}/flow/debug-node", headers=team["dev"], json={"flow": flow, "nodeId": "form"})
    assert refused.status_code == 400 and "不能单独调试" in refused.json()["detail"]

    # 手填的假数据超长直接拒绝，不能整段进模型
    calls_before = len(model.calls)
    huge = "字" * 4001
    rejected = client.post(f"/api/apps/{app_id}/flow/debug-node", headers=team["dev"], json={
        "flow": flow, "nodeId": "write", "inputs": {"生成大纲.text": huge, "检索行业研究库.引用内容": "短"}})
    assert rejected.status_code == 400 and "不会送给模型" in rejected.json()["detail"]
    assert len(model.calls) == calls_before
    assert client.post(f"/api/apps/{app_id}/flow/debug-node", headers=team["user"], json={"flow": flow, "nodeId": "write"}).status_code == 403


def test_condition_branch_node_in_single_debug(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-contract", publish=False)
    flow = client.get(f"/api/apps/{app_id}/draft", headers=team["dev"]).json()["draft"]["flow"]
    high = client.post(f"/api/apps/{app_id}/flow/debug-node", headers=team["dev"], json={
        "flow": flow, "nodeId": "risk", "inputs": {"逐条比对与风险分级.text": "高风险：xx"}}).json()
    low = client.post(f"/api/apps/{app_id}/flow/debug-node", headers=team["dev"], json={
        "flow": flow, "nodeId": "risk", "inputs": {"逐条比对与风险分级.text": "没问题"}}).json()
    assert (high["handle"], low["handle"]) == ("high", "else")


# ---------- 评测对接：没有人在场，表单和选择自动作答 ----------


def test_eval_runs_chatflow_with_auto_answers(client, team, monkeypatch):
    monkeypatch.setenv("HUB_EVAL_SYNC", "1")
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    case = client.post(f"/api/apps/{app_id}/eval-cases", headers=team["dev"], json={
        "name": "写报告", "input": "写一份储能报告", "fields": {}, "expected": "",
        "assertions": [{"type": "contains", "value": "报告正文"}]})
    assert case.status_code == 200, case.text
    run = client.post(f"/api/apps/{app_id}/eval-runs", headers=team["dev"], json={"versionNo": 1, "judge": "off"})
    assert run.status_code == 200, run.text
    report = client.get(f"/api/eval-runs/{run.json()['id']}", headers=team["dev"]).json()
    assert report["run"]["status"] == "done" and report["run"]["passed"] == 1
    # 评测的日志记在评测渠道，不混进业务统计
    assert {item["channel"] for item in logs(app_id)} == {"eval"}
