"""LLM 节点怎么组提示词、怎么读图、怎么拆思考和结构化结果。

对齐 Dify 的运行顺序：作者写的消息，然后是记忆里的历史，最后是这一轮的用户消息。
上下文只替换提示词里的 {{上下文}}。节点自己不查知识库。
"""

import base64
import json
import re
from collections.abc import Iterator

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

from .agent_store import get_uploads
from .dialogue import _bundle
from .errors import AppError
from .model_params import apply_model_rules
from .flow_exec_common import ExecContext, NodeResult, clip, stream_messages
from .flow_jinja import render_jinja
from .uploads import IMAGE_MIME, chat_upload_dir

_THINK = re.compile(r"<think>(.*?)</think>", re.IGNORECASE | re.DOTALL)
_ROLES = {"system": SystemMessage, "user": HumanMessage, "assistant": AIMessage}


def run_llm(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """按节点上的消息、记忆、视觉和结构化设置调用一次模型。"""
    config = node["config"]
    model_id, messages, params = prepare_call(ctx, config)
    answer, usage = yield from stream_messages(ctx, model_id, messages, preview_node=node["id"], **params)
    outputs = build_outputs(answer, usage, config)
    preview = outputs.get("text") or outputs.get("structured_output") or ""
    return NodeResult(outputs, detail=f"生成 {len(preview)} 字", output=clip(preview))


def prepare_call(ctx: ExecContext, config: dict) -> tuple[str, list, dict]:
    """选出模型，拼好消息。视觉打开时，图片跟在最后一条用户消息上。"""
    model_id = resolve_model_id(ctx, config)
    provider, model = _bundle(model_id, "llm", "对话")
    images = vision_images(ctx, config)
    if images and not model.get("supports_vision"):
        raise AppError("这个模型不能看图。请换一个打开了视觉的模型，或关掉视觉")
    messages = build_messages(ctx, config)
    if images:
        _attach_images(messages, images, config.get("vision", {}).get("detail") or "high")
    if not messages:
        raise AppError("提示词是空的")
    return model_id, messages, call_params(config, provider.get("kind") or "", model.get("model_id") or "")


def resolve_model_id(ctx: ExecContext, config: dict) -> str:
    """固定模型，或者流程里类型为模型的全局变量。"""
    if config.get("modelSource") == "variable":
        key = str(config.get("modelVariable") or "").strip()
        if not key:
            raise AppError("还没选对话模型")
        model_id = ctx.pool.get("全局", key).strip()
        if not model_id:
            raise AppError("这个模型变量还没有值")
        return model_id
    return str(config.get("modelConfigId") or "")


def build_messages(ctx: ExecContext, config: dict) -> list:
    """作者的消息 + 记忆里的历史 + 这一轮用户消息。结构化要求写在最前面。"""
    context = context_text(ctx, config)
    messages: list = []
    schema = _schema_instruction(config)
    if schema:
        messages.append(SystemMessage(content=schema))
    for item in config.get("messages") or []:
        text = _render_message(ctx, item, context, config.get("jinjaVariables") or [])
        if not text.strip():
            continue
        role = item.get("role") or "user"
        factory = _ROLES.get(role, HumanMessage)
        messages.append(factory(content=text))
    memory = config.get("memory") or {}
    if memory.get("enabled"):
        window = int(memory.get("windowSize") or 50)
        history = list(ctx.state.get("history") or [])
        if memory.get("windowEnabled"):
            history = history[-max(window, 1):]
        else:
            history = history[-50:]
        for item in history:
            content = str(item.get("content") or "")
            if not content.strip():
                continue
            factory = HumanMessage if item.get("role") == "user" else AIMessage
            messages.append(factory(content=content))
        query = _render_basic(ctx, memory.get("query") or "", "")
        if query.strip():
            messages.append(HumanMessage(content=query))
    return messages


def context_text(ctx: ExecContext, config: dict) -> str:
    context = config.get("context") or {}
    if not context.get("enabled"):
        return ""
    variable = str(context.get("variable") or "").strip()
    if not variable:
        raise AppError("还没选上下文")
    return ctx.pool.render(variable)


def call_params(config: dict, kind: str = "", model_id: str = "") -> dict:
    """只发送这个模型规则里打开的参数。思考模式、回复格式、请求头按各家插件的写法转换。"""
    raw = apply_model_rules(kind, model_id, dict(config.get("completionParams") or {}))
    params: dict = {
        "temperature": float(raw.pop("temperature")) if "temperature" in raw else None,
        "max_tokens": raw.pop("max_tokens", None),
    }
    for key in ("top_p", "presence_penalty", "frequency_penalty"):
        if key in raw:
            params[key] = raw.pop(key)
    stop = raw.pop("stop", None)
    if stop:
        params["stop"] = stop
    if "enable_stream" in raw and raw.pop("enable_stream") is False:
        params["stream"] = False
    headers = _extra_headers(raw.pop("extra_headers", None))
    chosen = raw.pop("response_format", None)
    schema_text = raw.pop("json_schema", None)
    response_format = _response_format(config, chosen if isinstance(chosen, str) else None, schema_text)
    if response_format:
        params["response_format"] = response_format
    if "thinking" in raw:
        raw["thinking"] = {"type": "enabled" if raw.pop("thinking") else "disabled"}
    extra = {key: value for key, value in raw.items() if value is not None and value != ""}
    if extra:
        params["extra_body"] = extra
    if headers:
        params["extra_headers"] = headers
    return params


def _extra_headers(raw: object) -> dict[str, str] | None:
    """通义把额外请求头做成一段 JSON 字符串，发出去时要变成 HTTP 头，不能留在请求体里。"""
    if raw in (None, ""):
        return None
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except ValueError as error:
            raise AppError("额外请求头不是合法的 JSON") from error
    if not isinstance(raw, dict):
        raise AppError("额外请求头要是一个 JSON 对象")
    return {str(key): "" if value is None else str(value) for key, value in raw.items()}


def build_outputs(answer: str, usage: dict, config: dict) -> dict[str, str]:
    """text 是生成内容。打开推理标签分离后，think 标签里的内容进 reasoning_content。"""
    visible, reasoning = split_reasoning(answer, config.get("reasoningFormat") or "tagged")
    if not visible.strip() and not reasoning.strip():
        raise AppError("模型没有返回内容")
    outputs = {
        "text": visible,
        "reasoning_content": reasoning,
        "usage": usage_json(usage),
    }
    if config.get("structuredOutputEnabled"):
        parsed = parse_structured(visible, config.get("structuredSchema") or {})
        outputs["structured_output"] = json.dumps(parsed, ensure_ascii=False)
        for key in (config.get("structuredSchema") or {}).get("properties") or {}:
            outputs[key] = _cell(parsed.get(key))
    return outputs


def split_reasoning(text: str, mode: str) -> tuple[str, str]:
    found = [part.strip() for part in _THINK.findall(text or "")]
    if mode == "separated":
        return _THINK.sub("", text or "").strip(), "\n\n".join(part for part in found if part)
    return (text or "").strip(), ""


def parse_structured(text: str, schema: dict) -> dict:
    """从模型回复里取出一个 JSON 对象，并按结构里的必填项检查。"""
    raw = _THINK.sub("", text or "")
    fenced = re.search(r"```(?:json)?\s*(\{.*\})\s*```", raw, re.DOTALL)
    blob = fenced.group(1) if fenced else raw
    start, end = blob.find("{"), blob.rfind("}")
    if start < 0 or end <= start:
        raise AppError("模型没有按约定的 JSON 返回")
    try:
        value = json.loads(blob[start:end + 1])
    except ValueError as error:
        raise AppError("模型没有按约定的 JSON 返回") from error
    if not isinstance(value, dict):
        raise AppError("模型没有按约定的 JSON 返回")
    required = schema.get("required") or []
    missing = [key for key in required if key not in value or value.get(key) in (None, "")]
    if missing:
        raise AppError("结构化结果里缺少「" + "、".join(missing) + "」")
    return value


def vision_images(ctx: ExecContext, config: dict) -> list[dict]:
    """视觉变量应是开始节点那种文件列表。只取图片，并读回当时保存的文件。"""
    vision = config.get("vision") or {}
    if not vision.get("enabled"):
        return []
    variable = str(vision.get("variable") or "").strip()
    if not variable:
        raise AppError("还没选要看的图片")
    raw = ctx.pool.render(variable).strip()
    try:
        items = json.loads(raw) if raw else []
    except ValueError as error:
        raise AppError("要看的图片不是文件列表") from error
    if not isinstance(items, list):
        raise AppError("要看的图片不是文件列表")
    user = ctx.plan.user if ctx.plan is not None else None
    if user is None:
        raise AppError("没有登录用户，读不到上传的图片")
    ids = [item.get("id") for item in items if isinstance(item, dict) and item.get("id")]
    rows = {row["id"]: row for row in get_uploads([item for item in ids if isinstance(item, str)], user.id)}
    images: list[dict] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        ext = str(item.get("extension") or "").lower().lstrip(".")
        if ext not in IMAGE_MIME:
            continue
        row = rows.get(item.get("id"))
        if row is None:
            raise AppError("有图片已经过期或不存在，请重新上传")
        path = chat_upload_dir() / f"{row['id']}.bin"
        if not path.is_file():
            raise AppError(f"「{row['name']}」没有留在服务器上，看不了图")
        encoded = base64.b64encode(path.read_bytes()).decode("ascii")
        images.append({"mime": IMAGE_MIME[ext], "data": encoded})
    if not images:
        raise AppError("没有找到可以看的图片")
    return images


def usage_json(box: dict) -> str:
    prompt = int(box.get("input_tokens") or box.get("prompt_tokens") or 0)
    completion = int(box.get("output_tokens") or box.get("completion_tokens") or 0)
    total = int(box.get("total_tokens") or prompt + completion)
    return json.dumps(
        {"prompt_tokens": prompt, "completion_tokens": completion, "total_tokens": total},
        ensure_ascii=False,
    )


def _render_message(ctx: ExecContext, item: dict, context: str, jinja_variables: list[dict]) -> str:
    if item.get("edition") == "jinja2":
        env = {var["variable"]: ctx.pool.render(var.get("selector") or "") for var in jinja_variables if var.get("variable")}
        return render_jinja(item.get("jinja2Text") or "", env)
    return _render_basic(ctx, item.get("text") or "", context)


def _render_basic(ctx: ExecContext, text: str, context: str) -> str:
    return ctx.pool.render((text or "").replace("{{上下文}}", context))


def _schema_instruction(config: dict) -> str:
    if not config.get("structuredOutputEnabled"):
        return ""
    schema = config.get("structuredSchema") or {}
    if not schema.get("properties"):
        return ""
    return "只输出一个 JSON 对象，符合下面的 JSON Schema，不要代码围栏，不要解释。\n" + json.dumps(schema, ensure_ascii=False)


def _response_format(config: dict, chosen: str | None, schema_text: object = None) -> dict | None:
    """text 不传。结构化输出优先。其余选项变成 {"type": 选项值}。"""
    schema = config.get("structuredSchema") or {}
    if config.get("structuredOutputEnabled") and schema.get("properties"):
        return {"type": "json_schema", "json_schema": {"name": "structured_output", "schema": schema}}
    if not chosen or chosen == "text":
        return None
    if chosen == "json_schema":
        body = schema if schema.get("properties") else _parse_schema_text(schema_text)
        if not body:
            return None
        return {"type": "json_schema", "json_schema": {"name": "structured_output", "schema": body}}
    return {"type": chosen}


def _parse_schema_text(schema_text: object) -> dict | None:
    if isinstance(schema_text, dict):
        return schema_text
    if not isinstance(schema_text, str) or not schema_text.strip():
        return None
    try:
        parsed = json.loads(schema_text)
    except ValueError as error:
        raise AppError("json_schema 不是合法的 JSON") from error
    if not isinstance(parsed, dict):
        raise AppError("json_schema 要是一个 JSON 对象")
    return parsed


def _attach_images(messages: list, images: list[dict], detail: str) -> None:
    content = [{"type": "image_url", "image_url": {"url": f"data:{item['mime']};base64,{item['data']}", "detail": detail}} for item in images]
    for message in reversed(messages):
        if isinstance(message, HumanMessage):
            text = message.content if isinstance(message.content, str) else ""
            message.content = [{"type": "text", "text": text}, *content]
            return
    messages.append(HumanMessage(content=[{"type": "text", "text": ""}, *content]))


def _cell(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    if isinstance(value, bool):
        return "true" if value else "false"
    return str(value)
