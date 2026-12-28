"""工具参数：把页面里配置的参数表变成给模型看的 JSON Schema，并校验模型传来的参数。

参数表的一行：{name, type, required, description, enum?}，type 取 string / number / integer / boolean。
模型有时会把数字写成字符串（"3"），这里会尽量帮它转成正确的类型；转不了就报错，
错误原因会原样交还给模型，让它自己改正后重试。
"""

import re

from .errors import AppError

PARAM_TYPES = {"string", "number", "integer", "boolean", "file", "file-list"}
PARAM_NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_]{0,39}$")


def clean_parameters(raw: object) -> list[dict]:
    """保存工具时检查并整理参数表。"""
    if raw is None:
        return []
    if not isinstance(raw, list) or len(raw) > 20:
        raise AppError("参数表最多 20 行")
    cleaned: list[dict] = []
    for item in raw:
        if not isinstance(item, dict):
            raise AppError("参数表格式不对")
        name = str(item.get("name") or "").strip()
        if not PARAM_NAME.match(name):
            raise AppError(f"参数名「{name}」只能用英文字母、数字和下划线，并且不能以数字开头")
        if any(row["name"] == name for row in cleaned):
            raise AppError(f"参数名「{name}」重复了")
        kind = str(item.get("type") or "string")
        if kind not in PARAM_TYPES:
            raise AppError(f"参数「{name}」的类型不支持")
        options = [str(value).strip() for value in (item.get("enum") or []) if str(value).strip()]
        cleaned.append(
            {
                "name": name,
                "type": kind,
                "required": bool(item.get("required")),
                "description": str(item.get("description") or "").strip()[:200],
                "enum": options[:20],
            }
        )
    return cleaned


def to_json_schema(parameters: list[dict]) -> dict:
    """OpenAI 兼容的 function calling 参数描述。"""
    properties: dict[str, dict] = {}
    for item in parameters:
        json_type = "string" if item["type"] == "file" else ("array" if item["type"] == "file-list" else item["type"])
        schema: dict = {"type": json_type, "description": item.get("description", "")}
        if item.get("enum"):
            schema["enum"] = item["enum"]
        properties[item["name"]] = schema
    return {
        "type": "object",
        "properties": properties,
        "required": [item["name"] for item in parameters if item.get("required")],
    }


def coerce_args(parameters: list[dict], args: object) -> dict:
    """校验并整理模型传来的参数。多出来的参数直接丢掉，缺少必填项、类型不对、不在选项里都报错。"""
    if not isinstance(args, dict):
        raise AppError("参数必须是一个 JSON 对象")
    result: dict = {}
    for item in parameters:
        name = item["name"]
        value = args.get(name)
        if value is None or value == "":
            if item.get("required"):
                raise AppError(f"缺少必填参数 {name}（{item.get('description') or '无说明'}）")
            continue
        result[name] = _convert(name, item["type"], value)
        if item.get("enum") and str(result[name]) not in item["enum"]:
            raise AppError(f"参数 {name} 只能是：{'、'.join(item['enum'])}")
    return result


def _convert(name: str, kind: str, value: object):
    try:
        if kind == "file":
            if isinstance(value, dict):
                return value
            if isinstance(value, str):
                text = value.strip()
                if text.startswith("{"):
                    import json as _json
                    parsed = _json.loads(text)
                    if isinstance(parsed, dict):
                        return parsed
                return text
            raise ValueError
        if kind == "file-list":
            if isinstance(value, list):
                return value
            if isinstance(value, str):
                text = value.strip()
                if text.startswith("["):
                    import json as _json
                    parsed = _json.loads(text)
                    if isinstance(parsed, list):
                        return parsed
                return [text] if text else []
            raise ValueError
        if kind == "string":
            if isinstance(value, (dict, list)):
                import json as _json
                return _json.dumps(value, ensure_ascii=False)
            return str(value)
        if kind == "integer":
            if isinstance(value, bool):
                raise ValueError
            number = float(value)  # type: ignore[arg-type]
            if number != int(number):
                raise ValueError
            return int(number)
        if kind == "number":
            if isinstance(value, bool):
                raise ValueError
            return float(value)  # type: ignore[arg-type]
        if isinstance(value, bool):
            return value
        if str(value).lower() in {"true", "false"}:
            return str(value).lower() == "true"
        raise ValueError
    except (ValueError, TypeError) as error:
        labels = {"string": "文字", "integer": "整数", "number": "数字", "boolean": "是/否", "file": "文件", "file-list": "文件列表"}
        raise AppError(f"参数 {name} 应该是{labels[kind]}") from error
