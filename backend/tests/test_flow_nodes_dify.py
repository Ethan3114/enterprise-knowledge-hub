"""Dify 里有、这里补上的节点：代码、HTTP、变量赋值、变量聚合、列表操作。"""

import json

import httpx
import pytest

from app.clean_flow import clean_flow
from app.clean_seed import CLEAN_APP_ID, upgrade_clean_app
from app.db import transaction
from app.errors import AppError
from app.flow_exec_code import run_code
from app.flow_exec_common import ExecContext
from app.flow_exec_extra import run_aggregator, run_assigner, run_list_op
from app.flow_exec_http import run_http
from app.flow_schema import normalize_flow
from app.flow_templates import _edge, _flow, _node
from app.flow_validate import validate_flow
from app.flow_vars import VariablePool
from app.main import create_app

from fastapi.testclient import TestClient


def _take(generator):
    try:
        while True:
            next(generator)
    except StopIteration as stop:
        return stop.value


def _ctx(flow: dict, state: dict | None = None) -> ExecContext:
    state = state if state is not None else {"flow": flow, "uploadIds": [], "globals": {}}
    pool = VariablePool(flow, "", state.setdefault("pool", {}))
    return ExecContext(plan=None, state=state, pool=pool)


def test_clean_flow_keeps_the_script_on_the_code_node():
    flow = normalize_flow(clean_flow())
    assert [item["message"] for item in validate_flow(flow) if item["level"] == "error"] == []
    codes = {node["title"]: node["config"]["code"] for node in flow["nodes"] if node["type"] == "code"}
    assert "hubclean.split_current" in codes["去水印并拆分"]
    assert "hubclean.submit_part" in codes["提交这一片"]
    assert "hubclean.fetch" in codes["取回并合并"]
    assert not any(node["type"] in {"clean_split", "clean_submit", "clean_fetch", "parallel", "join"} for node in flow["nodes"])


def test_code_node_runs_main_and_refuses_system_access():
    flow = normalize_flow(_flow(
        [_node("start", "start", "开始", 0, 0), _node(
            "calc", "code", "换算", 0, 0,
            code="def main(text: str) -> dict:\n    return {\"结果\": text + \"-ok\"}\n",
            inputs={"text": "{{开始.用户问题}}"}, outputs=["结果"],
        )],
        [_edge("start", "calc")],
    ))
    ctx = _ctx(flow)
    ctx.pool.set("start", {"用户问题": "甲"})
    result = _take(run_code(ctx, next(node for node in flow["nodes"] if node["id"] == "calc")))
    assert result.outputs == {"结果": "甲-ok"}

    blocked = flow["nodes"][1]
    blocked["config"]["code"] = "def main() -> dict:\n    import os\n    return {\"结果\": \"\"}\n"
    with pytest.raises(AppError, match="不能导入"):
        _take(run_code(ctx, blocked))
    blocked["config"]["code"] = "def main() -> dict:\n    return {\"结果\": open(\"/etc/passwd\").read()}\n"
    with pytest.raises(AppError, match="不能使用 open"):
        _take(run_code(ctx, blocked))


def test_http_node_calls_out_and_refuses_private_addresses(monkeypatch):
    seen = {}

    class FakeResponse:
        status_code = 201
        text = "created"

    class FakeClient:
        def __init__(self, **kwargs):
            seen["timeout"] = kwargs.get("timeout")

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def request(self, method, url, headers=None, content=None):
            seen["method"] = method
            seen["url"] = url
            seen["headers"] = headers
            seen["body"] = content
            return FakeResponse()

    monkeypatch.setattr(httpx, "Client", FakeClient)
    flow = normalize_flow(_flow(
        [_node("start", "start", "开始", 0, 0), _node(
            "call", "http", "通知", 0, 0,
            method="POST", url="https://example.test/hook", headers="X-Test: {{开始.用户问题}}", body="你好",
        )],
        [_edge("start", "call")],
    ))
    ctx = _ctx(flow)
    ctx.pool.set("start", {"用户问题": "甲"})
    result = _take(run_http(ctx, next(node for node in flow["nodes"] if node["id"] == "call")))
    assert result.outputs["状态码"] == "201" and result.outputs["响应正文"] == "created"
    assert seen["method"] == "POST" and seen["url"] == "https://example.test/hook"
    assert seen["headers"]["X-Test"] == "甲" and seen["body"] == "你好".encode()

    node = flow["nodes"][1]
    for url in ("http://127.0.0.1/secret", "http://169.254.169.254/latest", "http://10.1.1.1/", "http://localhost/x"):
        node["config"]["url"] = url
        with pytest.raises(AppError, match="本机或内网"):
            _take(run_http(ctx, node))


def test_assigner_aggregator_and_list_operator():
    flow = normalize_flow(_flow(
        [
            _node("start", "start", "开始", 0, 0),
            _node("set", "assigner", "记下", 0, 0, assignments=[{"key": "备注", "value": "已看-{{开始.用户问题}}"}]),
            _node("pick", "aggregator", "取有内容的", 0, 0, groups=[{"name": "结论", "variables": ["{{开始.上传文件}}", "{{记下.备注}}"]}]),
            _node("list", "list_op", "筛列表", 0, 0, source='["乙", "甲", "丙"]', contains="甲", sort="asc", take=10, pick="all"),
        ],
        [_edge("start", "set")],
    ))
    flow["settings"] = {"variables": [{"key": "备注", "label": "备注", "defaultValue": ""}]}
    flow = normalize_flow(flow)
    state = {"flow": flow, "pool": {}, "globals": {}}
    ctx = _ctx(flow, state)
    ctx.pool.set("start", {"用户问题": "方案", "上传文件": ""})
    assigned = _take(run_assigner(ctx, next(node for node in flow["nodes"] if node["id"] == "set")))
    assert assigned.outputs["备注"] == "已看-方案"
    assert state["globals"]["备注"] == "已看-方案"
    restored = VariablePool(flow, "", {})
    restored.globals["备注"] = state["globals"]["备注"]
    assert restored.render("{{全局.备注}}") == "已看-方案"

    ctx.pool.set("set", assigned.outputs)
    picked = _take(run_aggregator(ctx, next(node for node in flow["nodes"] if node["id"] == "pick")))
    assert picked.outputs["结论"] == "已看-方案"
    listed = _take(run_list_op(ctx, next(node for node in flow["nodes"] if node["id"] == "list")))
    assert json.loads(listed.outputs["结果"]) == ["甲"]
    assert listed.outputs["条数"] == "1" and listed.outputs["第一项"] == "甲"


def test_old_clean_app_is_rewritten_to_code_nodes():
    with TestClient(create_app()):
        with transaction() as connection:
            row = connection.execute(
                "SELECT draft_config, live_version_id FROM apps WHERE id = ?", (CLEAN_APP_ID,)
            ).fetchone()
            draft = json.loads(row["draft_config"])
            draft["flow"]["nodes"][2]["type"] = "clean_split"
            payload = json.dumps(draft, ensure_ascii=False)
            connection.execute("UPDATE apps SET draft_config = ? WHERE id = ?", (payload, CLEAN_APP_ID))
            connection.execute("UPDATE app_versions SET config = ? WHERE id = ?", (payload, row["live_version_id"]))
        upgrade_clean_app()
        with transaction() as connection:
            draft = json.loads(connection.execute("SELECT draft_config FROM apps WHERE id = ?", (CLEAN_APP_ID,)).fetchone()["draft_config"])
            live = json.loads(connection.execute(
                "SELECT config FROM app_versions WHERE id = ?", (row["live_version_id"],)
            ).fetchone()["config"])
    types = {node["type"] for node in draft["flow"]["nodes"]}
    assert "clean_split" not in types and "code" in types
    assert "clean_split" not in {node["type"] for node in live["flow"]["nodes"]}
    assert any("hubclean.split_current" in node["config"].get("code", "") for node in live["flow"]["nodes"])
