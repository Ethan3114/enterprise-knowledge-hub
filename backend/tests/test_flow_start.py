import time
from datetime import datetime
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.errors import AppError
from app.flow_engine import new_state
from app.flow_exec_basic import run_start
from app.flow_exec_common import ExecContext
from app.flow_exec_trigger import run_webhook
from app.flow_schedule import cron_matches, next_fire
from app.flow_schema import normalize_flow
from app.flow_templates import _edge, _flow, _node
from app.flow_trigger import fire_due
from app.flow_validate import validate_flow
from app.flow_vars import VariablePool
from app.main import create_app

from helpers import admin_headers

USE_ROLE_SHIM = False


def _take(generator):
    with pytest.raises(StopIteration) as finished:
        next(generator)
    return finished.value.value


def _errors(flow: dict) -> list[str]:
    return [item["message"] for item in validate_flow(normalize_flow(flow)) if item["level"] == "error"]


def _start(fields, values, *, question="", uploads=()):
    node = _node("start", "start", "开始", 0, 0, allowUpload=True, fields=fields)
    flow = normalize_flow(_flow([node], []))
    state = {"question": question, "fields": values, "uploadFiles": list(uploads), "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    return _take(run_start(ctx, flow["nodes"][0]))


def test_user_input_outputs_the_raw_question_and_file_objects():
    fields = [{"key": "部门", "label": "部门", "type": "select", "required": True, "options": ["法务", "财务"]}]
    files = [{"id": "f1", "name": "a.pdf", "size": 12, "extension": "pdf"}]
    result = _start(fields, {"部门": "法务"}, question="看一下合同", uploads=files)
    assert result.outputs["用户问题"] == result.outputs["userinput.query"] == "看一下合同"
    assert result.outputs["部门"] == "法务"
    assert result.outputs["上传文件"] == result.outputs["userinput.files"] == files
    assert result.inputs["userinput.query"] == "看一下合同"
    assert "文件内容" not in result.outputs


def test_required_fields_and_defaults_preserve_zero_and_false():
    fields = [
        {"key": "amount", "label": "金额", "type": "number", "required": True},
        {"key": "title", "label": "标题", "type": "text", "hidden": True, "default": "预填"},
        {"key": "agreed", "label": "同意", "type": "checkbox", "defaultChecked": True},
    ]
    values = _start(fields, {"amount": "0", "agreed": False}).outputs
    assert values["amount"] == 0
    assert values["agreed"] is False
    assert values["title"] == "预填"
    with pytest.raises(AppError, match="请填写金额"):
        _start(fields, {})
    with pytest.raises(AppError, match="要填数字"):
        _start(fields, {"amount": "无"})


def test_start_rejects_files_outside_allowed_type_or_source():
    fields = [{
        "key": "file", "label": "附件", "type": "file", "required": True,
        "extensions": ["pdf"], "uploadMethods": ["local_file"],
    }]
    attachment = {"id": "f1", "name": "合同.pdf", "transferMethod": "local_file"}
    assert _start(fields, {"file": attachment}).outputs["file"] == attachment
    with pytest.raises(AppError, match="不接受这种文件"):
        _start(fields, {"file": {**attachment, "name": "图片.png"}})
    with pytest.raises(AppError, match="不接受这种上传方式"):
        _start(fields, {"file": {**attachment, "transferMethod": "remote_url"}})


def test_start_validates_object_fields():
    fields = [{
        "key": "order", "label": "订单", "type": "json_object",
        "jsonSchema": {"type": "object", "required": ["amount"], "properties": {"amount": {"type": "number"}}},
    }]
    assert _start(fields, {"order": {"amount": 0}}).outputs["order"] == {"amount": 0}
    with pytest.raises(AppError, match="类型不对"):
        _start(fields, {"order": {"amount": "无"}})


def test_start_aliases_can_be_used_downstream():
    flow = _flow([
        _node("start", "start", "开始", 0, 0, fields=[{"key": "部门", "label": "部门", "type": "text"}]),
        _node("reply", "reply", "回复", 200, 0, content="{{开始.userinput.query}} {{开始.userinput.files}} {{开始.部门}}"),
        _node("end", "end", "结束", 400, 0),
    ], [_edge("start", "reply"), _edge("reply", "end")])
    assert _errors(flow) == []


def test_system_variables_carry_user_app_and_run_ids():
    flow = normalize_flow(_flow([_node("start", "start", "开始", 0, 0)], []))
    pool = VariablePool(flow, "周敏", {}, {
        "user_id": "u1", "app_id": "app1", "workflow_run_id": "run1",
        "conversation_id": "c1", "dialogue_count": 3,
    })
    assert pool.get("系统", "用户编号") == pool.get("系统", "sys.user_id") == "u1"
    assert pool.get("系统", "应用编号") == "app1"
    assert pool.get("系统", "运行编号") == "run1"
    assert pool.get("系统", "对话编号") == "c1"
    assert pool.get("系统", "对话轮次") == "3"


def test_schedule_matches_the_minute_and_finds_the_next_morning():
    zone = ZoneInfo("Asia/Shanghai")
    moment = datetime(2026, 12, 16, 9, 0, tzinfo=zone)
    assert cron_matches("0 9 * * *", moment)
    assert not cron_matches("0 9 * * *", moment.replace(hour=8))
    nxt = next_fire("0 9 * * *", "Asia/Shanghai", datetime(2026, 12, 16, 9, 0, tzinfo=zone))
    assert nxt is not None and nxt.hour == 9 and nxt.minute == 0 and nxt.day == 17


def test_webhook_node_reads_declared_fields():
    flow = normalize_flow(_flow([
        _node("hook", "trigger_webhook", "Webhook", 0, 0, token="a" * 32, body=[{"name": "标题", "required": True}]),
    ], []))
    state = {"webhook": {"method": "POST", "headers": {}, "query": {}, "body": {"标题": "验收"}}, "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    result = _take(run_webhook(ctx, flow["nodes"][0]))
    assert result.outputs["标题"] == "验收"
    assert "验收" in result.outputs["原始请求"]
    state["webhook"]["body"] = {}
    with pytest.raises(AppError, match="请提供「标题」"):
        _take(run_webhook(ctx, flow["nodes"][0]))


def test_start_node_debug_asks_for_question_and_hidden_fields(client):
    headers = admin_headers(client)
    created = client.post("/api/apps", headers=headers, json={"name": "输入调试", "type": "chatflow", "scene": "office"})
    assert created.status_code == 200, created.text
    app_id = created.json()["id"]
    flow = client.get(f"/api/apps/{app_id}/draft", headers=headers).json()["draft"]["flow"]
    start = next(node for node in flow["nodes"] if node["type"] == "start")
    start["config"]["fields"] = [{"key": "title", "label": "标题", "type": "text", "hidden": True, "default": "预填"}]
    url = f"/api/apps/{app_id}/flow/debug-node"
    payload = {"flow": flow, "nodeId": start["id"]}
    asked = client.post(url, headers=headers, json={**payload, "needsOnly": True}).raise_for_status()
    assert [item["key"] for item in asked.json()["needs"]] == ["用户问题", "title"]
    body = client.post(url, headers=headers, json={**payload, "inputs": {"用户问题": "你好"}}).raise_for_status().json()
    assert body["ok"] is True
    assert body["outputs"]["用户问题"] == "你好"
    assert body["outputs"]["title"] == "预填"


def test_workflow_canvas_starts_blank_and_stays_out_of_chat(client):
    headers = admin_headers(client)
    created = client.post("/api/apps", headers=headers, json={"name": "工作流", "type": "workflow", "scene": "office"})
    assert created.status_code == 200, created.text
    app = created.json()
    assert app["type"] == "workflow"
    flow = app["draft"]["flow"]
    assert [node["type"] for node in flow["nodes"]] == ["start_placeholder", "end"]
    assert flow["edges"][0]["source"] == flow["nodes"][0]["id"]
    assert flow["edges"][0]["target"] == "end"
    blocked = client.post(f"/api/apps/{app['id']}/publish", headers=headers, json={"note": "还没选定"})
    assert blocked.status_code == 409
    assert "还没选定开始方式" in blocked.text
    chat = client.post(f"/api/apps/{app['id']}/run", headers=headers, json={"question": "你好"})
    assert "不从对话开始" in chat.text
    flow["nodes"][0]["type"] = "start"
    flow["nodes"][0]["title"] = "开始"
    saved = client.put(f"/api/apps/{app['id']}/draft", headers=headers, json=app["draft"])
    assert saved.status_code == 200, saved.text
    published = client.post(f"/api/apps/{app['id']}/publish", headers=headers, json={"note": "换成用户输入"})
    assert published.status_code == 200, published.text


def test_start_rejects_duplicate_labels_and_reopens_saved_fields(client):
    headers = admin_headers(client)
    created = client.post("/api/apps", headers=headers, json={"name": "字段回读", "type": "chatflow", "scene": "office"})
    assert created.status_code == 200, created.text
    app_id = created.json()["id"]
    draft = client.get(f"/api/apps/{app_id}/draft", headers=headers).json()["draft"]
    start = next(node for node in draft["flow"]["nodes"] if node["type"] == "start")
    start["config"]["allowUpload"] = True
    start["config"]["fields"] = [
        {"key": "部门", "label": "所属部门", "type": "checkbox", "required": False, "defaultChecked": False},
        {
            "key": "附件", "label": "合同附件", "type": "file-list", "required": True,
            "maxCount": 3, "extensions": ["pdf"], "fileTypes": ["document", "custom"],
            "uploadMethods": ["local_file"],
        },
    ]
    saved = client.put(f"/api/apps/{app_id}/draft", headers=headers, json=draft)
    assert saved.status_code == 200, saved.text
    again = client.get(f"/api/apps/{app_id}/draft", headers=headers).json()["draft"]
    reopened = next(node for node in again["flow"]["nodes"] if node["id"] == start["id"])
    fields = reopened["config"]["fields"]
    assert fields[0]["defaultChecked"] is False
    assert fields[1]["maxCount"] == 3
    assert fields[1]["extensions"] == ["pdf"]
    assert fields[1]["fileTypes"] == ["document", "custom"]
    assert fields[1]["uploadMethods"] == ["local_file"]
    assert any(edge["source"] == start["id"] for edge in again["flow"]["edges"])
    start["config"]["fields"][1]["label"] = "所属部门"
    rejected = client.put(f"/api/apps/{app_id}/draft", headers=headers, json=draft)
    assert rejected.status_code == 400
    assert "显示名不能重复" in rejected.text


def test_publish_rules_for_the_three_entries():
    end = _node("end", "end", "结束", 200, 0)
    assert any("用户输入只能有一个" in item for item in _errors(_flow([
        _node("a", "start", "开始", 0, 0), _node("b", "start", "另一个", 0, 80), end,
    ], [_edge("a", "end")])))
    assert any("还没选定开始方式" in item for item in _errors(_flow([
        _node("wait", "start_placeholder", "选择开始方式", 0, 0), end,
    ], [])))
    assert any("还没有钩子地址" in item for item in _errors(_flow([
        _node("hook", "trigger_webhook", "钩子", 0, 0, token=""), end,
    ], [_edge("hook", "end")])))
    schedule = _flow([
        _node("tick", "trigger_schedule", "定时", 0, 0, mode="cron", cronExpression="0 9 * * *"),
        _node("note", "note", "便签", 0, 200, text="只是说明"),
        end,
    ], [_edge("tick", "end")])
    assert _errors(schedule) == []
    assert "question" in new_state(normalize_flow(schedule), _plan(), [], "schedule", entry_id="tick")


def _plan():
    from app.app_engine import TurnPlan

    return TurnPlan({"id": "a", "name": "甲"}, {"security": {}, "experience": {"handoffMessage": ""}}, {}, "定时触发",
                    [], {}, {"id": "", "display_name": "（流程）"}, None, 1)


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


def _save_and_publish(client, headers, flow: dict, name: str) -> str:
    created = client.post("/api/apps", headers=headers, json={"name": name, "type": "chatflow", "scene": "report"})
    assert created.status_code == 200, created.text
    app_id = created.json()["id"]
    draft = client.get(f"/api/apps/{app_id}/draft", headers=headers).json()["draft"]
    draft["flow"] = flow
    saved = client.put(f"/api/apps/{app_id}/draft", headers=headers, json=draft)
    assert saved.status_code == 200, saved.text
    published = client.post(f"/api/apps/{app_id}/publish", headers=headers, json={"note": "开始方式"})
    assert published.status_code == 200, published.text
    return app_id


def _wait_run(client, headers, app_id: str, mode: str) -> dict:
    last = []
    for _ in range(40):
        rows = client.get(f"/api/apps/{app_id}/flow-runs?mode={mode}", headers=headers)
        assert rows.status_code == 200, rows.text
        last = rows.json()
        if last and last[0]["status"] in ("done", "failed"):
            detail = client.get(f"/api/flow-runs/{last[0]['id']}", headers=headers)
            assert detail.status_code == 200, detail.text
            return detail.json()
        time.sleep(0.1)
    raise AssertionError(last)


def test_webhook_answers_immediately_and_schedule_fires_once(client):
    headers = admin_headers(client)
    token = "b" * 32
    hook_id = _save_and_publish(client, headers, _flow([
        _node("hook", "trigger_webhook", "Webhook", 0, 0, token=token, statusCode=202, responseBody="收到",
              body=[{"name": "标题", "required": True}]),
        _node("reply", "reply", "回复", 280, 0, content="{{Webhook.标题}}"),
        _node("end", "end", "结束", 560, 0),
    ], [_edge("hook", "reply"), _edge("reply", "end")]), "钩子流程")
    response = client.post(f"/api/hooks/{token}", json={"标题": "验收手册"})
    assert response.status_code == 202 and response.text == "收到"
    detail = _wait_run(client, headers, hook_id, "webhook")
    assert detail["status"] == "done" and "验收手册" in detail["answer"]
    missing = client.post("/api/hooks/" + "c" * 32, json={})
    assert missing.status_code == 404 and "不存在" in missing.json()["detail"]

    chat = client.post(f"/api/apps/{hook_id}/flow/run", headers=headers, json={"question": "你好"})
    assert "没有「用户输入」" in chat.text

    tick_id = _save_and_publish(client, headers, _flow([
        _node("tick", "trigger_schedule", "定时", 0, 0, mode="cron", cronExpression="* * * * *"),
        _node("reply", "reply", "回复", 280, 0, content="到点了"),
        _node("end", "end", "结束", 560, 0),
    ], [_edge("tick", "reply"), _edge("reply", "end")]), "定时流程")
    moment = datetime(2026, 12, 16, 9, 5, tzinfo=ZoneInfo("Asia/Shanghai"))
    assert fire_due(moment) == ["tick"]
    assert fire_due(moment) == []
    detail = _wait_run(client, headers, tick_id, "schedule")
    assert detail["status"] == "done" and "到点了" in detail["answer"]
