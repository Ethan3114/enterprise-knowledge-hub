"""开始方式：用户输入、定时、Webhook。"""

import json
import time
from datetime import datetime
from pathlib import Path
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
    assert result.outputs["userinput.query"] == "看一下合同"
    assert result.outputs["部门"] == "法务"
    assert result.outputs["上传文件"][0]["name"] == "a.pdf"
    assert result.outputs["userinput.files"][0]["name"] == "a.pdf"
    assert result.inputs["userinput.query"] == "看一下合同"
    assert "文件内容" not in result.outputs


def test_number_text_uses_digits_and_optional_defaults():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[
            {"key": "amount", "label": "金额", "type": "number", "default": "0"},
            {"key": "title", "label": "标题", "type": "text", "default": "未命名"},
            {"key": "dept", "label": "部门", "type": "select", "options": ["法务", "财务"], "default": "法务"},
            {"key": "must", "label": "必填金额", "type": "number", "required": True, "default": 8},
        ]),
    ], []))
    fields = flow["nodes"][0]["config"]["fields"]
    assert fields[0]["default"] == 0
    assert fields[1]["default"] == "未命名"
    assert fields[2]["default"] == "法务"
    state = {"question": "", "fields": {"amount": "1.5", "title": "", "dept": "", "must": 1}, "uploadFiles": [], "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    result = _take(run_start(ctx, flow["nodes"][0]))
    assert result.outputs["amount"] == 1.5
    assert result.outputs["title"] == "未命名"
    assert result.outputs["dept"] == "法务"
    state["fields"] = {"amount": "0", "must": 1}
    assert _take(run_start(ctx, flow["nodes"][0])).outputs["amount"] == 0
    state["fields"] = {"must": 1}
    assert _take(run_start(ctx, flow["nodes"][0])).outputs["amount"] == 0
    with pytest.raises(AppError, match="要填数字"):
        state["fields"] = {"amount": "nope", "must": 1}
        _take(run_start(ctx, flow["nodes"][0]))
    with pytest.raises(AppError, match="请填写必填金额"):
        state["fields"] = {"amount": 1}
        _take(run_start(ctx, flow["nodes"][0]))
    with pytest.raises(ValueError, match="默认值要在选项里"):
        normalize_flow(_flow([
            _node("start", "start", "开始", 0, 0, fields=[
                {"key": "dept", "label": "部门", "type": "select", "options": ["法务"], "default": "财务"},
            ]),
        ], []))


def test_system_variables_carry_user_app_and_run_ids():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0),
        _node("out", "reply", "回复", 200, 0, content="{{系统.用户编号}} {{系统.sys.user_id}} {{系统.对话轮次}}"),
        _node("end", "end", "结束", 400, 0),
    ], [_edge("start", "out"), _edge("out", "end")]))
    assert _errors(flow) == []
    pool = VariablePool(flow, "周敏", {}, {
        "user_id": "u1", "app_id": "app1", "workflow_run_id": "run1",
        "conversation_id": "c1", "dialogue_count": 3,
    })
    assert pool.get("系统", "用户编号") == "u1"
    assert pool.get("系统", "sys.user_id") == "u1"
    assert pool.get("系统", "流程编号") == "app1"
    assert pool.get("系统", "应用编号") == "app1"
    assert pool.get("系统", "运行编号") == "run1"
    assert pool.get("系统", "对话编号") == "c1"
    assert pool.get("系统", "对话轮次") == "3"
    assert pool.get("系统", "用户名") == "周敏"
    assert pool.get("系统", "时间戳").isdigit()
    unknown = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0),
        _node("out", "reply", "回复", 200, 0, content="{{系统.没有}}"),
        _node("end", "end", "结束", 400, 0),
    ], [_edge("start", "out"), _edge("out", "end")]))
    assert any("没有「没有」" in item for item in _errors(unknown))


def test_hidden_field_uses_its_default_and_cannot_be_required():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[
            {"key": "title", "label": "标题", "type": "text", "hidden": True, "default": "预填"},
            {"key": "file", "label": "附件", "type": "file", "hidden": True},
            {"key": "must", "label": "必填", "type": "text", "required": True, "hidden": True, "default": "不会藏"},
        ]),
    ], []))
    fields = flow["nodes"][0]["config"]["fields"]
    assert fields[0]["hidden"] is True
    assert fields[1]["hidden"] is False
    assert fields[2]["hidden"] is False
    state = {"question": "", "fields": {}, "uploadFiles": [], "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    with pytest.raises(AppError, match="请填写必填"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"must": "已填"}
    result = _take(run_start(ctx, flow["nodes"][0]))
    assert result.outputs["title"] == "预填"
    assert result.outputs["must"] == "已填"


def test_start_node_debug_asks_for_question_and_hidden_fields(client):
    headers = admin_headers(client)
    created = client.post("/api/apps", headers=headers, json={"name": "单跑开始", "type": "chatflow", "scene": "office"})
    assert created.status_code == 200, created.text
    app_id = created.json()["id"]
    flow = client.get(f"/api/apps/{app_id}/draft", headers=headers).json()["draft"]["flow"]
    start = next(node for node in flow["nodes"] if node["type"] == "start")
    start["config"]["fields"] = [
        {"key": "title", "label": "标题", "type": "text", "hidden": True, "default": "预填"},
        {"key": "file", "label": "附件", "type": "file"},
    ]
    asked = client.post(f"/api/apps/{app_id}/flow/debug-node", headers=headers, json={
        "flow": flow, "nodeId": start["id"], "needsOnly": True,
    })
    assert asked.status_code == 200, asked.text
    needs = asked.json()["needs"]
    assert [item["key"] for item in needs] == ["用户问题", "title"]
    assert next(item for item in needs if item["key"] == "title")["hidden"] is True
    ran = client.post(f"/api/apps/{app_id}/flow/debug-node", headers=headers, json={
        "flow": flow, "nodeId": start["id"], "inputs": {"用户问题": "你好", "title": ""},
    })
    assert ran.status_code == 200, ran.text
    body = ran.json()
    assert body["ok"] is True
    assert body["outputs"]["用户问题"] == "你好"
    assert body["outputs"]["title"] == "预填"

    workflow = client.post("/api/apps", headers=headers, json={"name": "单跑工作流", "type": "workflow", "scene": "office"})
    assert workflow.status_code == 200, workflow.text
    wf_id = workflow.json()["id"]
    wf_flow = workflow.json()["draft"]["flow"]
    wf_flow["nodes"][0]["type"] = "start"
    wf_flow["nodes"][0]["config"] = {
        "fields": [{"key": "title", "label": "标题", "type": "text", "default": "甲"}],
        "allowUpload": False,
    }
    wf_asked = client.post(f"/api/apps/{wf_id}/flow/debug-node", headers=headers, json={
        "flow": wf_flow, "nodeId": wf_flow["nodes"][0]["id"], "needsOnly": True,
    })
    assert wf_asked.status_code == 200, wf_asked.text
    assert [item["key"] for item in wf_asked.json()["needs"]] == ["title"]


def test_start_field_key_cannot_start_with_a_digit_and_options_cannot_repeat():
    with pytest.raises(ValueError, match="不能以数字开头"):
        normalize_flow(_flow([
            _node("start", "start", "开始", 0, 0, fields=[{"key": "1amount", "label": "金额", "type": "number"}]),
        ], []))
    with pytest.raises(ValueError, match="选项不能重复"):
        normalize_flow(_flow([
            _node("start", "start", "开始", 0, 0, fields=[
                {"key": "dept", "label": "部门", "type": "select", "options": ["法务", "法务"]},
            ]),
        ], []))
    kept = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[{"key": "部门", "label": "部门", "type": "text"}]),
    ], []))
    assert kept["nodes"][0]["config"]["fields"][0]["key"] == "部门"


def test_start_aliases_can_be_used_downstream():
    flow = _flow([
        _node("start", "start", "开始", 0, 0, fields=[{"key": "部门", "label": "部门", "type": "text"}]),
        _node("reply", "reply", "回复", 200, 0, content="{{开始.userinput.query}} {{开始.userinput.files}} {{开始.部门}}"),
        _node("end", "end", "结束", 400, 0),
    ], [_edge("start", "reply"), _edge("reply", "end")])
    assert _errors(flow) == []


def test_object_schema_checks_enum_length_and_extra_keys():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[{
            "key": "payload", "label": "载荷", "type": "json_object", "jsonSchema": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "kind": {"type": "string", "enum": ["合同", "发票"]},
                    "name": {"type": "string", "minLength": 2, "maxLength": 4},
                },
            },
        }]),
    ], []))
    state = {"question": "", "fields": {"payload": {"kind": "合同", "name": "采购"}}, "uploadFiles": [], "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    assert _take(run_start(ctx, flow["nodes"][0])).outputs["payload"]["kind"] == "合同"
    state["fields"] = {"payload": {"kind": "其他", "name": "采购"}}
    with pytest.raises(AppError, match="不在允许的值里"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"payload": {"kind": "合同", "name": "太长的名字"}}
    with pytest.raises(AppError, match="不能超过 4 个字"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"payload": {"kind": "合同", "name": "甲"}}
    with pytest.raises(AppError, match="至少要 2 个字"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"payload": {"kind": "合同", "name": "采购", "extra": 1}}
    with pytest.raises(AppError, match="不能多出extra"):
        _take(run_start(ctx, flow["nodes"][0]))


def test_object_schema_checks_nested_objects_and_array_items():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[{
            "key": "payload", "label": "载荷", "type": "json_object", "jsonSchema": {
                "type": "object",
                "properties": {
                    "address": {
                        "type": "object",
                        "required": ["city"],
                        "properties": {"city": {"type": "string", "minLength": 2}},
                    },
                    "tags": {"type": "array", "maxItems": 2, "items": {"type": "string"}},
                },
            },
        }]),
    ], []))
    state = {"question": "", "fields": {"payload": {"address": {"city": "上海"}, "tags": ["甲"]}}, "uploadFiles": [], "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    assert _take(run_start(ctx, flow["nodes"][0])).outputs["payload"]["address"]["city"] == "上海"
    state["fields"] = {"payload": {"address": {}}}
    with pytest.raises(AppError, match="缺少city"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"payload": {"address": {"city": "沪"}}}
    with pytest.raises(AppError, match="至少要 2 个字"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"payload": {"tags": ["甲", "乙", "丙"]}}
    with pytest.raises(AppError, match="不能超过 2 项"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"payload": {"tags": [1]}}
    with pytest.raises(AppError, match="类型不对"):
        _take(run_start(ctx, flow["nodes"][0]))


def test_text_keeps_hint_and_drops_null_bytes():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[
            {"key": "title", "label": "标题", "type": "text", "placeholder": " 例如合同\x00 "},
        ]),
    ], []))
    assert flow["nodes"][0]["config"]["fields"][0]["placeholder"] == "例如合同"
    state = {"question": "", "fields": {"title": "甲\x00乙"}, "uploadFiles": [], "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    assert _take(run_start(ctx, flow["nodes"][0])).outputs["title"] == "甲乙"
    state["fields"] = {"title": 12}
    with pytest.raises(AppError, match="要填文字"):
        _take(run_start(ctx, flow["nodes"][0]))


def test_text_field_rejects_input_past_its_length_limit():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[
            {"key": "title", "label": "标题", "type": "text", "maxLength": 4},
            {"key": "body", "label": "正文", "type": "textarea"},
            {"key": "amount", "label": "金额", "type": "number", "maxLength": 3},
        ]),
    ], []))
    fields = flow["nodes"][0]["config"]["fields"]
    assert fields[0]["maxLength"] == 4
    assert fields[1]["maxLength"] is None
    assert fields[2]["maxLength"] is None
    state = {"question": "", "fields": {"title": "四个汉字", "body": "很长" * 20, "amount": 3}, "uploadFiles": [], "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    result = _take(run_start(ctx, flow["nodes"][0]))
    assert result.outputs["title"] == "四个汉字"
    assert result.outputs["body"] == "很长" * 20
    state["fields"]["title"] = "五个汉字呀"
    with pytest.raises(AppError, match="不能超过 4 个字"):
        _take(run_start(ctx, flow["nodes"][0]))
    with pytest.raises(ValueError, match="单行最多 256 个字"):
        normalize_flow(_flow([
            _node("start", "start", "开始", 0, 0, fields=[{"key": "title", "label": "标题", "type": "text", "maxLength": 257}]),
        ], []))


def test_start_keeps_zero_and_rejects_bad_objects():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, allowUpload=True, fields=[
            {"key": "amount", "label": "金额", "type": "number", "required": True},
            {"key": "payload", "label": "载荷", "type": "json_object", "required": True, "jsonSchema": {
                "type": "object", "required": ["amount"], "properties": {"amount": {"type": "number"}},
            }},
        ]),
    ], []))
    state = {
        "question": "甲\n乙", "fields": {"amount": 0, "payload": {"amount": 0}},
        "uploadFiles": [{"id": "f1", "name": "说明.txt", "size": 4, "extension": "txt"}], "pool": {},
    }
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    result = _take(run_start(ctx, flow["nodes"][0]))
    assert result.outputs["amount"] == 0
    assert result.outputs["userinput.query"] == "甲\n乙"
    assert result.outputs["payload"] == {"amount": 0}
    assert result.outputs["上传文件"][0]["name"] == "说明.txt"
    assert result.outputs["userinput.files"][0]["name"] == "说明.txt"
    from app.flow_engine import _record_json
    recorded = _record_json({"inputs": result.inputs, "outputs": result.outputs})
    assert recorded["outputs"]["amount"] == 0
    assert recorded["inputs"]["userinput.files"][0]["name"] == "说明.txt"
    ctx.pool.set("start", result.outputs)
    assert ctx.pool.get("开始", "amount") == "0"
    assert json.loads(ctx.pool.get("开始", "上传文件"))[0]["name"] == "说明.txt"

    state["fields"] = {"payload": {"amount": 0}}
    with pytest.raises(AppError, match="请填写金额"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"amount": 1, "payload": []}
    with pytest.raises(AppError, match="必须是对象"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"amount": 1, "payload": {"amount": "12"}}
    with pytest.raises(AppError, match="类型不对"):
        _take(run_start(ctx, flow["nodes"][0]))


def test_start_keeps_checkbox_false_and_file_objects():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[
            {"key": "agreed", "label": "同意", "type": "checkbox", "required": True},
            {"key": "attachment", "label": "附件", "type": "file", "required": True},
            {"key": "photos", "label": "图片", "type": "file-list", "required": True, "maxCount": 2},
        ]),
    ], []))
    assert flow["nodes"][0]["config"]["fields"][2]["maxCount"] == 2
    state = {
        "question": "看附件", "fields": {
            "agreed": False,
            "attachment": {"id": "f1", "name": "a.pdf"},
            "photos": [],
        }, "pool": {},
    }
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    result = _take(run_start(ctx, flow["nodes"][0]))
    assert result.outputs["agreed"] is False
    assert result.outputs["attachment"]["name"] == "a.pdf"
    assert result.outputs["photos"] == []
    ctx.pool.set("start", result.outputs)
    assert ctx.pool.get("开始", "agreed") == "false"

    state["fields"] = {"agreed": "yes", "attachment": "", "photos": [{"name": "1.png"}, {"name": "2.png"}, {"name": "3.png"}]}
    with pytest.raises(AppError, match="请上传附件"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"]["attachment"] = ["不是单个文件"]
    with pytest.raises(AppError, match="必须是一个文件"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"]["attachment"] = {"name": "a.pdf"}
    with pytest.raises(AppError, match="最多 2 个文件"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"attachment": {"name": "a.pdf"}, "photos": []}
    with pytest.raises(AppError, match="请填写同意"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"]["agreed"] = "maybe"
    with pytest.raises(AppError, match="要选是或否"):
        _take(run_start(ctx, flow["nodes"][0]))


def test_start_uses_checkbox_default_and_checks_file_extension():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[
            {"key": "agreed", "label": "同意", "type": "checkbox", "defaultChecked": False},
            {"key": "attachment", "label": "附件", "type": "file", "extensions": [".PDF"]},
            {"key": "photos", "label": "图片", "type": "file-list", "extensions": ["png"]},
        ]),
    ], []))
    assert flow["nodes"][0]["config"]["fields"][1]["extensions"] == ["pdf"]
    state = {"question": "看附件", "fields": {"attachment": {"name": "a.PDF"}, "photos": [{"extension": "PNG"}]}, "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    result = _take(run_start(ctx, flow["nodes"][0]))
    assert result.outputs["agreed"] is False
    assert result.outputs["attachment"]["name"] == "a.PDF"
    assert "photos" in result.outputs
    state["fields"] = {"agreed": False, "attachment": {"name": "a.png"}, "photos": []}
    with pytest.raises(AppError, match="不接受这种文件"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"agreed": True, "attachment": {"name": "a.pdf"}, "photos": [{"name": "b.jpg"}]}
    with pytest.raises(AppError, match="不接受这种文件"):
        _take(run_start(ctx, flow["nodes"][0]))

    required = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[
            {"key": "agreed", "label": "同意", "type": "checkbox", "required": True, "defaultChecked": True},
        ]),
    ], []))
    state = {"question": "必填", "fields": {}, "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(required, "", state["pool"]))
    with pytest.raises(AppError, match="请填写同意"):
        _take(run_start(ctx, required["nodes"][0]))


def test_start_file_categories_keep_images_and_named_other_files():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[
            {"key": "attachment", "label": "附件", "type": "file", "fileTypes": ["picture", "image", "custom"], "extensions": ["zip"]},
        ]),
    ], []))
    assert flow["nodes"][0]["config"]["fields"][0]["fileTypes"] == ["image", "custom"]
    state = {"question": "看图", "fields": {"attachment": {"name": "a.png"}}, "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    result = _take(run_start(ctx, flow["nodes"][0]))
    assert result.outputs["attachment"]["name"] == "a.png"
    state["fields"] = {"attachment": {"name": "pack.zip"}}
    assert _take(run_start(ctx, flow["nodes"][0])).outputs["attachment"]["name"] == "pack.zip"
    state["fields"] = {"attachment": {"mimeType": "image/png"}}
    assert _take(run_start(ctx, flow["nodes"][0])).outputs["attachment"]["mimeType"] == "image/png"
    state["fields"] = {"attachment": {"name": "a.pdf"}}
    with pytest.raises(AppError, match="不接受这种文件"):
        _take(run_start(ctx, flow["nodes"][0]))

    custom_only = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[
            {"key": "attachment", "label": "附件", "type": "file", "fileTypes": ["custom"], "extensions": ["zip"]},
        ]),
    ], []))
    state = {"question": "压缩包", "fields": {"attachment": {"name": "a.png"}}, "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(custom_only, "", state["pool"]))
    with pytest.raises(AppError, match="不接受这种文件"):
        _take(run_start(ctx, custom_only["nodes"][0]))


def test_start_limits_file_upload_method():
    flow = normalize_flow(_flow([
        _node("start", "start", "开始", 0, 0, fields=[
            {"key": "attachment", "label": "附件", "type": "file", "uploadMethods": ["remote_url", "tool_file"]},
        ]),
    ], []))
    assert flow["nodes"][0]["config"]["fields"][0]["uploadMethods"] == ["remote_url"]
    state = {"question": "远程", "fields": {"attachment": {"url": "https://example.com/a.pdf", "name": "a.pdf"}}, "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    assert _take(run_start(ctx, flow["nodes"][0])).outputs["attachment"]["name"] == "a.pdf"
    state["fields"] = {"attachment": {"transferMethod": "tool_file", "name": "made.pdf"}}
    assert _take(run_start(ctx, flow["nodes"][0])).outputs["attachment"]["name"] == "made.pdf"
    state["fields"] = {"attachment": {"id": "f1", "name": "a.pdf"}}
    with pytest.raises(AppError, match="不接受这种上传方式"):
        _take(run_start(ctx, flow["nodes"][0]))
    state["fields"] = {"attachment": {"name": "a.pdf"}}
    with pytest.raises(AppError, match="不接受这种上传方式"):
        _take(run_start(ctx, flow["nodes"][0]))


def test_stopping_generation_marks_the_open_step_stopped(monkeypatch):
    from types import SimpleNamespace

    from app.flow_entry import _drive
    from app.process_steps import StepLog

    saved = {}
    monkeypatch.setattr("app.flow_entry.flow_store.save_run", lambda *args, **kwargs: saved.update(status=args[1]))
    monkeypatch.setattr("app.flow_entry._log", lambda *args, **kwargs: None)
    steps = StepLog()
    steps.start("start", "开始")
    steps.finish("start", "已接收输入", "done", nodeStatus="succeeded")
    steps.start("llm", "AI 对话")

    class Run:
        status = "running"
        run_id = "run-stop"
        state = {
            "pieces": ["半句"], "elapsedMs": 0, "logPrefix": "x", "channel": "debug", "turns": 1,
            "handoff": None, "usage": {}, "citations": [], "masked": 0,
        }
        output = SimpleNamespace(steps=steps, answer="")

    def events():
        yield {"type": "token", "text": "半句"}
        yield {"type": "token", "text": "没说完"}

    stream = _drive(Run(), events(), plan=SimpleNamespace(message_id="", conversation_id=""), resumed=False)
    assert next(stream)["type"] == "token"
    stream.close()
    assert steps.steps[0]["status"] == "done" and steps.steps[0]["nodeStatus"] == "succeeded"
    assert steps.steps[1]["status"] == "stopped" and steps.steps[1]["detail"] == "已停止生成"
    assert saved["status"] == "cancelled"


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


def test_chatflow_start_panel_cannot_delete_user_input():
    root = Path(__file__).parents[2]
    for relative in ("scripts/teacher_features.js", "public/teacher-app.js"):
        text = (root / relative).read_text(encoding="utf-8")
        assert 'if (node.type === "start") throw new Error("对话里的用户输入不能删除");' in text
        assert "connect(false)" in text
        assert '["number", "数字"]' in text
        assert '["checkbox", "勾选"]' in text
        assert '["file", "单个文件"]' in text
        assert '["file-list", "文件列表"]' in text
        assert "默认不勾选" in text
        assert "允许的扩展名" in text
        assert '["custom", "其他"]' in text
        assert '["remote_url", "远程地址"]' in text
        assert "显示名不能重复" in text
        assert "更换开始方式不能改掉原来的连线" in text
        assert "userinput.query" in text
        assert "userinput.files" in text
        assert "还在后面的步骤里用到" in text
        assert "确认删除" in text
        assert "hubRenameStartFieldRefs" in text
        assert 'aria-label": "最多字数"' in text
        assert 'aria-label": "默认值"' in text
        assert 'aria-label": "输入提示"' in text
        assert "placeholder: field.placeholder || \"\"" in text
        assert "function hubSystemVarChoices" in text
        assert "开始前填写" in text
        assert "隐藏并预填" in text
        assert ".filter((field) => !field.hidden)" in text
        assert 'item.hidden ? " · 隐藏并预填"' in text
        assert "字段名不能以数字开头" in text
        assert "选项不能重复" in text
        assert 'query.concat(fields).concat(["上传文件", "userinput.files"])' in text
        assert "function hubStartOutputType" in text
        assert 'return "Array[File]"' in text
        assert "window.__hubStartForm = HubStartAnswers" in text
        assert "系统 / 用户编号" in text
        assert "单行最多 256 个字" in text
        assert "function hubWorkflowCanvas" in text
        assert "工作流不收对话里的用户问题" in text
        assert 'children: "旧版"' in text
    page = (root / "public/teacher-app.js").read_text(encoding="utf-8")
    assert 'tag:"Workflow"' in page
    assert "window.__hubStartForm?n.jsx(window.__hubStartForm,{app:e})" in page
    boot = (root / "scripts/teacher_boot.js").read_text(encoding="utf-8")
    assert "window.__hubStartAnswers && window.__hubStartAnswers[app.id]" in boot
    assert "window.__hubStartAnswers && window.__hubStartAnswers[app.id]" in page
    assert 's.type==="chatflow"||s.type==="workflow"?n.jsx(RC,{app:s})' in page


def test_workflow_canvas_starts_blank_and_stays_out_of_chat(client):
    headers = admin_headers(client)
    created = client.post("/api/apps", headers=headers, json={"name": "工作流", "type": "workflow", "scene": "office"})
    assert created.status_code == 200, created.text
    app = created.json()
    assert app["type"] == "workflow"
    flow = app["draft"]["flow"]
    assert [node["type"] for node in flow["nodes"]] == ["start_placeholder", "end"]
    assert flow["nodes"][0]["title"] == "选择开始方式"
    assert flow["edges"][0]["source"] == flow["nodes"][0]["id"]
    assert flow["edges"][0]["target"] == "end"
    blocked = client.post(f"/api/apps/{app['id']}/publish", headers=headers, json={"note": "还没选定"})
    assert blocked.status_code == 409
    assert "还没选定开始方式" in blocked.text
    checked = client.post(f"/api/apps/{app['id']}/flow/validate", headers=headers, json={"flow": flow})
    assert checked.status_code == 200, checked.text
    assert checked.json()["ok"] is False
    chat = client.post(f"/api/apps/{app['id']}/run", headers=headers, json={"question": "你好"})
    assert "不从对话开始" in chat.text
    flow["nodes"][0]["type"] = "start"
    flow["nodes"][0]["title"] = "开始"
    draft = app["draft"]
    draft["flow"] = flow
    saved = client.put(f"/api/apps/{app['id']}/draft", headers=headers, json=draft)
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

