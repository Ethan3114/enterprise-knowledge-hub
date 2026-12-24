"""基础节点的执行：开始、指定回复、文本拼接、条件分支、转人工、结束。"""

from collections.abc import Iterator

from .app_schema import parse_number
from .errors import AppError
from .flow_exec_common import ExecContext, NodeResult, clip, speak
from .flow_vars import compare
from .handoff import record_handoff


def run_start(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """用户输入不编写内容：这一轮的话和上传的文件已经在运行状态里，这里只交出去。

    数字保持数字，0 不能变成空字符串。勾选保持布尔值。单个文件交出一个对象，文件列表交出对象数组。
    json_object 只接受对象；必填却没给、类型不对或不符合结构约束时直接失败。
    """
    state = ctx.state
    question = state["question"] if "question" in state else (state.get("requestText") or "")
    files = list(state.get("uploadFiles") or [])
    outputs: dict[str, object] = {
        "用户问题": question,
        "userinput.query": question,
        "上传文件": files,
        "userinput.files": [dict(item) for item in files],
    }
    given = state.get("fields") or {}
    inputs: dict[str, object] = {
        "用户问题": question,
        "userinput.query": question,
        "上传文件": files,
        "userinput.files": [dict(item) for item in files],
    }
    for item in node["config"]["fields"]:
        value = _start_field(item, given)
        if value is not None:
            outputs[item["key"]] = value
            inputs[item["key"]] = value
    detail = clip(question, 60) or "已接收输入"
    return NodeResult(outputs, detail=detail, output=clip(question), inputs=inputs)
    yield  # 让它成为生成器，和别的节点保持同一种写法


def _start_field(item: dict, given: dict) -> object:
    """按字段类型取出这一轮的值。可选字段没填时返回 None，调用方不写入输出。"""
    key = item["key"]
    label = item["label"]
    kind = item["type"]
    raw = given.get(key)
    if kind == "number":
        return _start_number(label, raw, item["required"], item.get("default"))
    if kind == "checkbox":
        return _start_checkbox(label, raw, item["required"], item.get("defaultChecked"))
    if kind == "file":
        return _start_file(
            label, raw, item["required"], item.get("extensions") or [], item.get("fileTypes") or [], item.get("uploadMethods") or [],
        )
    if kind == "file-list":
        return _start_file_list(
            label, raw, item["required"], item.get("maxCount"), item.get("extensions") or [],
            item.get("fileTypes") or [], item.get("uploadMethods") or [],
        )
    if kind == "json_object":
        return _start_json_object(label, raw, item["required"], item.get("jsonSchema"))
    if raw is None:
        value = ""
    elif not isinstance(raw, str):
        raise AppError(f"「{label}」要填文字")
    else:
        value = raw.replace("\x00", "").strip()
    if not value and kind in {"text", "textarea", "select"} and not item["required"]:
        fallback = item.get("default")
        if isinstance(fallback, str) and fallback.strip():
            value = fallback.strip()
    if item["required"] and not value:
        raise AppError(f"请填写{label}")
    limit = item.get("maxLength")
    if value and kind in {"text", "textarea"} and isinstance(limit, int) and not isinstance(limit, bool) and len(value) > limit:
        raise AppError(f"「{label}」不能超过 {limit} 个字")
    if value and kind == "select" and value not in item["options"]:
        raise AppError(f"「{label}」请从选项里选择")
    if value and kind == "multiselect":
        chosen = [part.strip() for part in value.replace("，", "、").replace(",", "、").split("、") if part.strip()]
        unknown = [part for part in chosen if part not in item["options"]]
        if unknown:
            raise AppError(f"「{label}」请从选项里选择")
        return "、".join(chosen)
    return value


def _start_number(label: str, raw: object, required: bool, default: object = None) -> object:
    """数字保持数字。字符串里的 0 和 1.5 会转成数字；可选项没填时才用默认值。"""
    try:
        number = parse_number(raw)
    except ValueError:
        raise AppError(f"「{label}」要填数字") from None
    if number is None:
        if required:
            raise AppError(f"请填写{label}")
        return default if isinstance(default, (int, float)) and not isinstance(default, bool) else None
    return number


def _start_checkbox(label: str, raw: object, required: bool, default: object) -> object:
    """勾选收成布尔值。空值在必填时失败；可选且设了默认值时用默认值。"""
    if raw is None or raw == "":
        if required:
            raise AppError(f"请填写{label}")
        if isinstance(default, bool):
            return default
        return None
    if isinstance(raw, bool):
        return raw
    if isinstance(raw, str):
        text = raw.strip().lower()
        if text in {"true", "1", "yes", "on"}:
            return True
        if text in {"false", "0", "no", "off"}:
            return False
    if isinstance(raw, (int, float)) and raw in {0, 1}:
        return raw == 1
    raise AppError(f"「{label}」要选是或否")


def _file_extension(item: dict) -> str:
    """从扩展名或文件名取出不带点的小写后缀。"""
    raw = str(item.get("extension") or "").strip().lower().lstrip(".")
    if raw:
        return raw
    name = str(item.get("name") or "")
    if "." not in name:
        return ""
    return name.rsplit(".", 1)[-1].strip().lower()


_FILE_CATEGORIES = {
    "image": {"jpg", "jpeg", "png", "webp", "gif", "svg"},
    "video": {"mp4", "mov", "mpeg", "webm"},
    "audio": {"mp3", "m4a", "wav", "amr", "mpga"},
    "document": {
        "txt", "markdown", "md", "mdx", "pdf", "html", "htm", "xlsx", "xls", "vtt", "properties",
        "doc", "docx", "csv", "eml", "msg", "ppt", "pptx", "xml", "epub", "odt",
    },
}


def _file_category(item: dict) -> str:
    """按扩展名归到图片、文档、音频或视频。认不出时再看 MIME，最后算作其他。"""
    extension = _file_extension(item)
    for name, extensions in _FILE_CATEGORIES.items():
        if extension in extensions:
            return name
    mime = str(item.get("mimeType") or "").partition(";")[0].strip().lower()
    if mime.startswith("image/"):
        return "image"
    if mime.startswith("video/"):
        return "video"
    if mime.startswith("audio/"):
        return "audio"
    if mime.startswith("text/") or mime.startswith("application/vnd.openxmlformats-officedocument") or mime in {
        "application/pdf", "application/msword", "application/vnd.ms-excel", "application/vnd.ms-powerpoint",
        "application/epub+zip", "application/vnd.oasis.opendocument.text", "message/rfc822",
    }:
        return "document"
    return "custom"


def _check_file_extension(label: str, item: dict, allowed: list) -> None:
    """写了允许的扩展名时，文件必须落在里面。没写就不限制。"""
    if not allowed:
        return
    allowed_set = {str(ext).strip().lower().lstrip(".") for ext in allowed}
    if _file_extension(item) not in allowed_set:
        raise AppError(f"「{label}」不接受这种文件")


def _file_transfer(item: dict) -> str:
    """认出文件是本地上传、远程地址，还是工具产出。没写方式时，有地址算远程，有编号算本地。"""
    explicit = str(item.get("transferMethod") or item.get("transfer_method") or "").strip()
    if explicit in {"local_file", "remote_url", "tool_file", "datasource_file"}:
        return explicit
    if item.get("url") or item.get("remoteUrl"):
        return "remote_url"
    if item.get("id") or item.get("uploadFileId") or item.get("upload_file_id"):
        return "local_file"
    return ""


def _check_upload_method(label: str, item: dict, methods: list) -> None:
    """限制本地上传或远程地址。没选就不限制；工具产出的文件始终放行。"""
    chosen = [name for name in ("local_file", "remote_url") if name in methods]
    if not chosen:
        return
    method = _file_transfer(item)
    if method == "tool_file" or method in chosen:
        return
    raise AppError(f"「{label}」不接受这种上传方式")


def _check_file_rules(label: str, item: dict, extensions: list, categories: list, methods: list) -> None:
    """没选大类时只看扩展名。选了大类后，扩展名只限制落在「其他」里的文件。上传方式单独检查。"""
    chosen = [name for name in ("image", "document", "audio", "video", "custom") if name in categories]
    if not chosen:
        _check_file_extension(label, item, extensions)
    else:
        category = _file_category(item)
        type_allowed = category in chosen
        if not type_allowed and "custom" not in chosen:
            raise AppError(f"「{label}」不接受这种文件")
        if category == "custom" or not type_allowed:
            allowed_set = {str(ext).strip().lower().lstrip(".") for ext in extensions}
            if _file_extension(item) not in allowed_set:
                raise AppError(f"「{label}」不接受这种文件")
    _check_upload_method(label, item, methods)


def _start_file(label: str, raw: object, required: bool, extensions: list, categories: list, methods: list) -> object:
    """单个文件必须是一个文件对象。可选字段给空字符串时当作没上传。"""
    if raw is None or raw == "":
        if required:
            raise AppError(f"请上传{label}")
        return None
    if not isinstance(raw, dict):
        raise AppError(f"「{label}」必须是一个文件")
    _check_file_rules(label, raw, extensions, categories, methods)
    return dict(raw)


def _start_file_list(label: str, raw: object, required: bool, max_count: object, extensions: list, categories: list, methods: list) -> object:
    """文件列表必须是文件对象数组。空数组可以留下；超过个数上限或类型不对才失败。"""
    if raw is None or raw == "":
        if required:
            raise AppError(f"请上传{label}")
        return None
    if not isinstance(raw, list) or any(not isinstance(item, dict) for item in raw):
        raise AppError(f"「{label}」必须是文件列表")
    if isinstance(max_count, int) and not isinstance(max_count, bool) and len(raw) > max_count:
        raise AppError(f"「{label}」最多 {max_count} 个文件")
    for item in raw:
        _check_file_rules(label, item, extensions, categories, methods)
    return [dict(item) for item in raw]


def _start_json_object(label: str, raw: object, required: bool, schema: dict | None) -> object:
    if raw is None:
        if required:
            raise AppError(f"请填写{label}")
        return None
    # 空对象和空字符串视为没填。必填的空对象不再额外报错，和「没给值就跳过后续校验」一致。
    if raw == "" or raw == {}:
        return None
    if not isinstance(raw, dict):
        raise AppError(f"「{label}」必须是对象")
    if schema:
        _check_object_schema(label, raw, schema)
    return raw


def _check_object_schema(label: str, value: dict, schema: dict, depth: int = 0) -> None:
    """核对对象：类型、必填、枚举、字数、多余字段，以及往下最多 8 层。还不是完整的 Draft7。"""
    if schema.get("type") not in {None, "object"}:
        raise AppError(f"「{label}」的结构约束必须是对象")
    missing = [key for key in schema.get("required") or [] if key not in value]
    if missing:
        raise AppError(f"「{label}」缺少{missing[0]}")
    properties = schema.get("properties") or {}
    if schema.get("additionalProperties") is False:
        extra = [key for key in value if key not in properties]
        if extra:
            raise AppError(f"「{label}」不能多出{extra[0]}")
    if depth >= 8:
        return
    for key, rule in properties.items():
        if key not in value or not isinstance(rule, dict):
            continue
        _check_schema_rule(label, key, value[key], rule, depth)


def _check_schema_rule(label: str, key: str, item: object, rule: dict, depth: int = 0) -> None:
    """检查一个属性的类型、枚举、字数，以及嵌套对象和数组里的每一项。"""
    expected = rule.get("type")
    if expected and not _json_type_ok(item, expected):
        raise AppError(f"「{label}」的{key}类型不对")
    allowed = rule.get("enum")
    if isinstance(allowed, list) and item not in allowed:
        raise AppError(f"「{label}」的{key}不在允许的值里")
    if isinstance(item, str):
        maximum = rule.get("maxLength")
        minimum = rule.get("minLength")
        if isinstance(maximum, int) and not isinstance(maximum, bool) and len(item) > maximum:
            raise AppError(f"「{label}」的{key}不能超过 {maximum} 个字")
        if isinstance(minimum, int) and not isinstance(minimum, bool) and len(item) < minimum:
            raise AppError(f"「{label}」的{key}至少要 {minimum} 个字")
    if isinstance(item, dict) and depth < 8 and (expected == "object" or rule.get("properties") or rule.get("required")):
        _check_object_schema(f"{label}的{key}", item, rule, depth + 1)
    if isinstance(item, list):
        maximum = rule.get("maxItems")
        minimum = rule.get("minItems")
        if isinstance(maximum, int) and not isinstance(maximum, bool) and len(item) > maximum:
            raise AppError(f"「{label}」的{key}不能超过 {maximum} 项")
        if isinstance(minimum, int) and not isinstance(minimum, bool) and len(item) < minimum:
            raise AppError(f"「{label}」的{key}至少要 {minimum} 项")
        item_rule = rule.get("items")
        if isinstance(item_rule, dict) and depth < 8:
            for index, child in enumerate(item):
                _check_schema_rule(label, f"{key}[{index}]", child, item_rule, depth + 1)


def _json_type_ok(value: object, expected: str) -> bool:
    if expected == "object":
        return isinstance(value, dict)
    if expected == "array":
        return isinstance(value, list)
    if expected == "string":
        return isinstance(value, str)
    if expected == "boolean":
        return isinstance(value, bool)
    if expected == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    if expected == "integer":
        return isinstance(value, int) and not isinstance(value, bool)
    return True


def run_reply(ctx: ExecContext, node: dict) -> Iterator[dict]:
    text = ctx.pool.render(node["config"]["content"]).strip()
    if text:
        yield from speak(ctx, text)
    return NodeResult({}, detail=f"已回复 {len(text)} 字", output=clip(text))


def run_text_join(ctx: ExecContext, node: dict) -> Iterator[dict]:
    text = ctx.pool.render(node["config"]["template"])
    return NodeResult({"文本": text}, detail=f"拼成 {len(text)} 字", output=clip(text))
    yield


def run_branch(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """从上到下找第一个满足的条件，走它的出口；都不满足走「否则」。"""
    for condition in node["config"]["conditions"]:
        checks = [
            compare(ctx.pool.render(rule["left"]), rule["op"], ctx.pool.render(rule["right"]))
            for rule in condition["rules"]
        ]
        if checks and (all(checks) if condition["match"] == "all" else any(checks)):
            return NodeResult({"命中分支": condition["label"]}, condition["id"], detail=f"走「{condition['label']}」")
    return NodeResult({"命中分支": "否则"}, "else", detail="走「否则」")
    yield


def run_handoff(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """转人工：记一条转人工记录（调试时没有对话，不会真的记），把话交代给用户，流程结束。"""
    reason = ctx.pool.render(node["config"]["reason"]).strip()[:200] or "用户需要人工服务"
    summary = f"用户问题：{ctx.state['requestText']}\n已回复：{''.join(ctx.state['pieces'])[:500]}"
    handoff_id = record_handoff(ctx.plan, reason, summary)
    ctx.state["handoff"] = {"reason": reason, "handoffId": handoff_id}
    yield {"type": "handoff", "reason": reason, "handoffId": handoff_id}
    yield from speak(ctx, ctx.state["settings"]["experience"]["handoffMessage"])
    return NodeResult({}, detail=reason, output=reason)


def run_end(ctx: ExecContext, node: dict) -> Iterator[dict]:
    items = (node.get("config") or {}).get("outputs") or []
    outputs: dict[str, object] = {}
    for item in items:
        var_name = str(item.get("variable") or "").strip()
        selector = str(item.get("valueSelector") or "").strip()
        if not var_name:
            continue
        rendered = ctx.pool.render(selector) if "{{" in selector else (
            ctx.pool.get(*selector.split(".", 1)) if "." in selector else selector
        )
        outputs[var_name] = rendered
    if outputs:
        ctx.state["endOutputs"] = outputs
        summary = "；".join(f"{k}={v}" for k, v in outputs.items())
        return NodeResult(outputs, detail=f"流程结束（{len(outputs)} 项输出）", output=clip(summary))
    return NodeResult({}, detail="流程结束")
    yield
