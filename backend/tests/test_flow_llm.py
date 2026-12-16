"""LLM 节点对齐 Dify：消息列表、上下文、记忆、Jinja、视觉、结构化输出、模型变量。"""

import json

import pytest

from app.errors import AppError
from app.flow_exec_common import ExecContext
from app.flow_jinja import render_jinja
from app.flow_llm import run_llm
from app.flow_schema import normalize_flow
from app.flow_templates import _edge, _flow, _node
from app.flow_validate import validate_flow
from app.flow_vars import VariablePool


def _take(generator):
    try:
        while True:
            next(generator)
    except StopIteration as stop:
        return stop.value


def _ctx(flow, values=None, history=None, user=None):
    state = {
        "flow": flow, "history": history or [], "usage": {"input_tokens": 0, "output_tokens": 0},
        "settings": {"security": {"sensitiveWords": []}}, "pool": {},
    }
    pool = VariablePool(flow, "", state["pool"])
    if values:
        for node_id, outputs in values.items():
            pool.set(node_id, outputs)
    plan = type("Plan", (), {"user": user})() if user else None
    return ExecContext(plan=plan, state=state, pool=pool)


def _bundle(_model_id, _capability, _label, *, vision=True):
    return ({"api_key": "test", "kind": "custom", "base_url": "http://example"}, {"supports_vision": vision, "model_id": "m"})


def test_jinja_renders_if_and_for():
    assert render_jinja("你好 {{ name }}", {"name": "甲"}) == "你好 甲"
    assert render_jinja("{% if name %}有{% else %}无{% endif %}", {"name": ""}) == "无"
    rendered = render_jinja("{% for item in items %}[{{ item.title }}]{% endfor %}", {"items": json.dumps([{"title": "甲"}, {"title": "乙"}])})
    assert rendered == "[甲][乙]"
    with pytest.raises(AppError, match="还不支持"):
        render_jinja("{% include 'x' %}", {})


def test_legacy_prompt_becomes_messages_and_answer_becomes_text():
    flow = normalize_flow(_flow(
        [
            _node("start", "start", "开始", 0, 0),
            _node("llm", "llm", "甲", 0, 0, system="系统", prompt="问题 {{开始.用户问题}}，上一份 {{乙.回答}}", historyTurns=2),
            _node("other", "llm", "乙", 0, 0, prompt="只要这个"),
        ],
        [_edge("start", "llm")],
    ))
    first = next(node for node in flow["nodes"] if node["id"] == "llm")["config"]
    assert first["memory"]["enabled"] is True
    assert "{{乙.text}}" in first["memory"]["query"]
    assert first["messages"][0]["text"] == "系统"
    assert "prompt" not in first


def test_llm_sends_context_memory_and_splits_reasoning(monkeypatch):
    seen = {}

    def fake_stream(_provider, _model, messages, usage, **kwargs):
        seen["messages"] = [(type(item).__name__, item.content) for item in messages]
        seen["kwargs"] = kwargs
        usage.update({"input_tokens": 4, "output_tokens": 3})
        yield "<think>先想</think>结论"

    monkeypatch.setattr("app.clients.stream_answer", fake_stream)
    monkeypatch.setattr("app.flow_llm._bundle", lambda *args, **kwargs: _bundle(*args, **kwargs))
    monkeypatch.setattr("app.flow_exec_common._bundle", lambda *args, **kwargs: _bundle(*args, **kwargs))
    flow = normalize_flow(_flow(
        [
            _node("start", "start", "开始", 0, 0),
            _node("kb", "knowledge", "资料", 0, 0),
            _node(
                "llm", "llm", "回答", 0, 0, modelConfigId="m1",
                messages=[
                    {"role": "system", "text": "只看 {{上下文}}"},
                    {"role": "user", "text": "补充 {{开始.用户问题}}"},
                ],
                context={"enabled": True, "variable": "{{资料.引用内容}}"},
                memory={"enabled": True, "windowEnabled": True, "windowSize": 2, "query": "{{开始.用户问题}}"},
                reasoningFormat="separated",
            ),
        ],
        [_edge("start", "kb"), _edge("kb", "llm")],
    ))
    ctx = _ctx(
        flow,
        {"start": {"用户问题": "年假几天"}, "kb": {"引用内容": "五天"}},
        history=[{"role": "user", "content": "上一问"}, {"role": "assistant", "content": "上一答"}, {"role": "user", "content": "更早"}],
    )
    result = _take(run_llm(ctx, next(node for node in flow["nodes"] if node["id"] == "llm")))
    assert result.outputs["text"] == "结论"
    assert result.outputs["reasoning_content"] == "先想"
    assert json.loads(result.outputs["usage"])["total_tokens"] == 7
    contents = [item[1] for item in seen["messages"]]
    assert contents[0] == "只看 五天"
    assert contents[1] == "补充 年假几天"
    assert contents[2:] == ["上一答", "更早", "年假几天"]


def test_structured_output_and_jinja_message(monkeypatch):
    def fake_stream(_provider, _model, messages, usage, **_kwargs):
        usage.update({"input_tokens": 1, "output_tokens": 1})
        assert "JSON Schema" in messages[0].content
        yield '{"天数": 5}'

    monkeypatch.setattr("app.clients.stream_answer", fake_stream)
    monkeypatch.setattr("app.flow_llm._bundle", lambda *args, **kwargs: _bundle(*args, **kwargs))
    monkeypatch.setattr("app.flow_exec_common._bundle", lambda *args, **kwargs: _bundle(*args, **kwargs))
    flow = normalize_flow(_flow(
        [
            _node("start", "start", "开始", 0, 0),
            _node(
                "llm", "llm", "提取", 0, 0, modelConfigId="m1",
                messages=[{"role": "user", "edition": "jinja2", "jinja2Text": "{% if topic %}{{ topic }}{% endif %}"}],
                jinjaVariables=[{"variable": "topic", "selector": "{{开始.用户问题}}"}],
                structuredOutputEnabled=True,
                structuredSchema={
                    "type": "object",
                    "properties": {"天数": {"type": "number"}},
                    "required": ["天数"],
                    "additionalProperties": False,
                },
            ),
        ],
        [_edge("start", "llm")],
    ))
    ctx = _ctx(flow, {"start": {"用户问题": "年假"}})
    result = _take(run_llm(ctx, flow["nodes"][1]))
    assert result.outputs["天数"] == "5"
    assert json.loads(result.outputs["structured_output"]) == {"天数": 5}


def test_vision_attaches_image_and_refuses_text_model(monkeypatch, tmp_path):
    seen = {}

    def fake_stream(_provider, _model, messages, usage, **_kwargs):
        seen["content"] = messages[-1].content
        usage.update({"input_tokens": 1, "output_tokens": 1})
        yield "图里是表格"

    monkeypatch.setattr("app.clients.stream_answer", fake_stream)
    monkeypatch.setattr("app.flow_llm.chat_upload_dir", lambda: tmp_path)
    monkeypatch.setattr("app.flow_llm.get_uploads", lambda ids, user_id: [{"id": "up1", "name": "a.png"}] if user_id == "u1" else [])
    (tmp_path / "up1.bin").write_bytes(b"png")
    flow = normalize_flow(_flow(
        [
            _node("start", "start", "开始", 0, 0),
            _node("llm", "llm", "看图", 0, 0, modelConfigId="m1", messages=[{"role": "user", "text": "看这张图"}],
                  vision={"enabled": True, "variable": "{{开始.上传文件}}", "detail": "low"}),
        ],
        [_edge("start", "llm")],
    ))
    user = type("User", (), {"id": "u1"})()
    ctx = _ctx(flow, {"start": {"上传文件": json.dumps([{"id": "up1", "name": "a.png", "extension": "png"}])}}, user=user)
    monkeypatch.setattr("app.flow_llm._bundle", lambda *args, **kwargs: _bundle(*args, vision=True))
    monkeypatch.setattr("app.flow_exec_common._bundle", lambda *args, **kwargs: _bundle(*args, vision=True))
    result = _take(run_llm(ctx, flow["nodes"][1]))
    assert result.outputs["text"] == "图里是表格"
    assert seen["content"][1]["image_url"]["detail"] == "low"
    monkeypatch.setattr("app.flow_llm._bundle", lambda *args, **kwargs: _bundle(*args, vision=False))
    with pytest.raises(AppError, match="不能看图"):
        _take(run_llm(ctx, flow["nodes"][1]))


def test_model_variable_and_publish_rules():
    flow = normalize_flow(_flow(
        [
            _node("start", "start", "开始", 0, 0),
            _node("llm", "llm", "甲", 0, 0, modelSource="variable", modelVariable="对话模型", messages=[{"role": "user", "text": "你好"}]),
            _node("end", "end", "结束", 0, 0),
        ],
        [_edge("start", "llm"), _edge("llm", "end")],
    ))
    flow["settings"] = {"variables": [{"key": "对话模型", "label": "模型", "valueType": "llm", "defaultValue": ""}]}
    assert any("还没选对话模型" in item["message"] for item in validate_flow(normalize_flow(flow)))
    empty = normalize_flow(_flow(
        [_node("start", "start", "开始", 0, 0), _node("llm", "llm", "甲", 0, 0, modelConfigId="m1", messages=[{"role": "system", "text": ""}]), _node("end", "end", "结束", 0, 0)],
        [_edge("start", "llm"), _edge("llm", "end")],
    ))
    assert any("提示词不能为空" in item["message"] for item in validate_flow(empty))


def test_model_settings_send_only_enabled_params(monkeypatch):
    seen = {}

    def fake_stream(_provider, _model, messages, usage, **kwargs):
        seen["kwargs"] = kwargs
        usage.update({"input_tokens": 1, "output_tokens": 1})
        yield "好"

    def deepseek_bundle(*_args, **_kwargs):
        return ({"api_key": "test", "kind": "deepseek", "base_url": "http://example"}, {"supports_vision": True, "model_id": "deepseek-flash"})

    monkeypatch.setattr("app.clients.stream_answer", fake_stream)
    monkeypatch.setattr("app.flow_llm._bundle", deepseek_bundle)
    monkeypatch.setattr("app.flow_exec_common._bundle", deepseek_bundle)
    flow = normalize_flow(_flow(
        [
            _node("start", "start", "开始", 0, 0),
            _node(
                "llm", "llm", "回答", 0, 0, modelConfigId="m1",
                messages=[{"role": "user", "text": "你好"}],
                completionParams={
                    "top_p": 0.96, "reasoning_effort": "high", "thinking": True,
                    "response_format": "json_object", "stop": ["结束"], "service_tier": "auto",
                },
            ),
        ],
        [_edge("start", "llm")],
    ))
    _take(run_llm(_ctx(flow), next(node for node in flow["nodes"] if node["id"] == "llm")))
    assert seen["kwargs"].get("temperature") is None
    assert seen["kwargs"]["top_p"] == 0.96
    assert seen["kwargs"]["stop"] == ["结束"]
    assert seen["kwargs"]["response_format"] == {"type": "json_object"}
    assert seen["kwargs"]["extra_body"]["reasoning_effort"] == "high"
    assert seen["kwargs"]["extra_body"]["thinking"] == {"type": "enabled"}
    assert "service_tier" not in seen["kwargs"]["extra_body"]
    assert "enable_stream" not in seen["kwargs"]


def test_parameter_rules_follow_the_selected_model():
    from app.flow_llm import call_params
    from app.model_params import rules_for

    qwen = rules_for("tongyi", "qwen-plus")
    names = [item["name"] for item in qwen["rules"]]
    assert "top_k" in names and "enable_search" in names and "service_tier" not in names
    assert names[-1] == "stop"
    assert qwen["preset"] is False
    assert next(item for item in qwen["rules"] if item["name"] == "top_p")["max"] == 0.9
    gpt = rules_for("custom", "gpt-4.1")
    assert gpt["provider"] == "openai" and gpt["preset"] is True
    unknown = rules_for("custom", "not-a-real-model")
    assert unknown["matched"] is False
    assert [item["name"] for item in unknown["rules"]][:5] == [
        "temperature", "top_p", "frequency_penalty", "presence_penalty", "max_tokens",
    ]
    sent = call_params({
        "completionParams": {"temperature": 0.2, "enable_search": False, "extra_headers": '{"X-Test": "1"}'},
    }, "tongyi", "qwen-plus")
    assert sent["temperature"] == 0.2
    assert sent["extra_body"]["enable_search"] is False
    assert sent["extra_headers"] == {"X-Test": "1"}
    assert "extra_headers" not in sent["extra_body"]
    quiet = call_params({"completionParams": {"enable_stream": False}}, "custom", "gpt-5.4-2026-03-05")
    assert quiet["stream"] is False
    assert "enable_stream" not in quiet.get("extra_body", {})
    with pytest.raises(AppError, match="Top P"):
        call_params({"completionParams": {"top_p": 0.95}}, "tongyi", "qwen-plus")
