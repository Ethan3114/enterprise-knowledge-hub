"""开始方式：用户输入、定时、Webhook。"""

import json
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
    try:
        while True:
            next(generator)
    except StopIteration as stop:
        return stop.value


def _errors(flow: dict) -> list[str]:
    return [item["message"] for item in validate_flow(normalize_flow(flow)) if item["level"] == "error"]


def test_user_input_outputs_the_raw_question_and_file_objects():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, allowUpload=True, fields=[
            {"key": "部门", "label": "部门", "type": "select", "required": True, "options": ["法务", "财务"]},
        ]),
    ], []))
    state = {"question": "看一下合同", "requestText": "部门：法务\n补充说明：看一下合同", "fields": {"部门": "法务"},
             "uploadFiles": [{"id": "f1", "name": "a.pdf", "size": 12, "extension": "pdf"}], "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    result = _take(run_start(ctx, flow["nodes"][0]))
    assert result.outputs["用户问题"] == "看一下合同"
    assert result.outputs["部门"] == "法务"
    assert json.loads(result.outputs["上传文件"])[0]["name"] == "a.pdf"
    assert "文件内容" not in result.outputs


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


def test_webhook_answers_immediately_and_schedule_fires_once(client, monkeypatch):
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

