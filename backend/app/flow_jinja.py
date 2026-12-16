"""LLM 提示词的 Jinja 写法。只认变量、if 和 for，不执行 Python。

作者在节点上声明「变量名 → {{节点.字段}}」。这里拿到的已经是字符串。
对象和数组要先是 JSON，才能用点号往下取、用 for 逐项展开。
"""

import json
import re

from .errors import AppError

_TOKEN = re.compile(r"\{\{.*?\}\}|\{%.*?%\}|\{#.*?#\}", re.DOTALL)
_MAX_STEPS = 400
_MAX_LOOP = 100


def render_jinja(template: str, variables: dict[str, str]) -> str:
    """把模板渲染成文字。写了还不支持的标签时，用中文说明拒绝。"""
    tokens = _tokens(template or "")
    text, index = _block(tokens, 0, frozenset(), dict(variables), 0)
    if index != len(tokens):
        raise AppError("Jinja 模板没有写完，请检查 if 和 for 是否都有结尾")
    return text


def _tokens(template: str) -> list[tuple[str, str]]:
    pieces: list[tuple[str, str]] = []
    cursor = 0
    for match in _TOKEN.finditer(template):
        if match.start() > cursor:
            pieces.append(("text", template[cursor:match.start()]))
        raw = match.group(0)
        if raw.startswith("{#"):
            pieces.append(("comment", ""))
        elif raw.startswith("{{"):
            pieces.append(("var", raw[2:-2].strip()))
        else:
            pieces.append(("tag", " ".join(raw[2:-2].split())))
        cursor = match.end()
    if cursor < len(template):
        pieces.append(("text", template[cursor:]))
    return pieces


def _block(tokens: list[tuple[str, str]], index: int, stop: frozenset[str], env: dict[str, str], steps: int) -> tuple[str, int]:
    parts: list[str] = []
    while index < len(tokens):
        steps += 1
        if steps > _MAX_STEPS:
            raise AppError("Jinja 模板展开太长，请缩短循环")
        kind, value = tokens[index]
        if kind == "tag" and _tag_name(value) in stop:
            return "".join(parts), index
        if kind == "text":
            parts.append(value)
        elif kind == "comment":
            pass
        elif kind == "var":
            parts.append(_lookup(value, env))
        else:
            name = _tag_name(value)
            if name == "if":
                text, index = _render_if(tokens, index, env, steps)
                parts.append(text)
                continue
            if name == "for":
                text, index = _render_for(tokens, index, value, env, steps)
                parts.append(text)
                continue
            if name in {"else", "elif", "endif", "endfor"}:
                raise AppError("Jinja 模板的 if 或 for 没有配对")
            raise AppError("这个 Jinja 模板用了还不支持的写法。目前可以用变量、if 和 for")
        index += 1
    return "".join(parts), index


def _render_if(tokens, index, env, steps):
    branches: list[tuple[str, list]] = []
    tag = tokens[index][1]
    index += 1
    while True:
        body, index, closer = _split_if(tokens, index)
        branches.append((tag, body))
        index += 1
        if closer == "endif":
            break
        tag = tokens[index - 1][1]
    chosen = ""
    for condition, body in branches:
        name = _tag_name(condition)
        if name == "else":
            matched = True
        else:
            pieces = condition.split(None, 1)
            if len(pieces) < 2:
                raise AppError("if 后面要写一个变量")
            matched = _truthy(_lookup(pieces[1], env))
        if matched:
            chosen, _ = _block(body, 0, frozenset(), env, steps)
            break
    return chosen, index


def _render_for(tokens, index, tag, env, steps):
    match = re.fullmatch(r"for\s+([\w\u4e00-\u9fff]+)\s+in\s+(.+)", tag)
    if match is None:
        raise AppError("for 要写成 {% for 名字 in 列表 %}")
    item_name, source = match.group(1), match.group(2).strip()
    body, stop = _span(tokens, index + 1, "for", "endfor")
    items = _iterate(_lookup(source, env))
    if len(items) > _MAX_LOOP:
        raise AppError("for 一次最多展开 100 项")
    rendered: list[str] = []
    for item in items:
        nested = dict(env)
        nested[item_name] = item
        text, _ = _block(body, 0, frozenset(), nested, steps)
        rendered.append(text)
    return "".join(rendered), stop + 1


def _split_if(tokens, index):
    body: list[tuple[str, str]] = []
    depth = 0
    while index < len(tokens):
        kind, value = tokens[index]
        if kind == "tag":
            name = _tag_name(value)
            if name == "if":
                depth += 1
            elif name == "endif" and depth == 0:
                return body, index, "endif"
            elif name == "endif":
                depth -= 1
            elif name in {"elif", "else"} and depth == 0:
                return body, index, name
        body.append(tokens[index])
        index += 1
    raise AppError("Jinja 的 if 还没有 endif")


def _span(tokens, index, open_name, close_name):
    body: list[tuple[str, str]] = []
    depth = 0
    while index < len(tokens):
        kind, value = tokens[index]
        if kind == "tag":
            name = _tag_name(value)
            if name == open_name:
                depth += 1
            elif name == close_name and depth == 0:
                return body, index
            elif name == close_name:
                depth -= 1
        body.append(tokens[index])
        index += 1
    raise AppError("Jinja 的 for 还没有 endfor")


def _tag_name(tag: str) -> str:
    return tag.split(None, 1)[0] if tag else ""


def _lookup(expr: str, env: dict[str, str]) -> str:
    expr = expr.strip()
    if not expr or "|" in expr:
        raise AppError("Jinja 变量先不要加过滤器，直接写变量名")
    name, _, rest = expr.partition(".")
    if name in {"true", "false"}:
        current: object = "true" if name == "true" else ""
    else:
        current = env.get(name, "")
    for part in [piece for piece in rest.split(".") if piece]:
        current = _child(current, part)
    if isinstance(current, (dict, list)):
        return json.dumps(current, ensure_ascii=False)
    return "" if current is None else str(current)


def _child(current: object, part: str) -> object:
    if isinstance(current, str):
        try:
            current = json.loads(current)
        except ValueError:
            return ""
    if isinstance(current, dict):
        return current.get(part, "")
    if isinstance(current, list) and part.isdigit() and int(part) < len(current):
        return current[int(part)]
    return ""


def _truthy(value: str) -> bool:
    return bool(value.strip()) and value.strip().lower() not in {"false", "0", "null", "none", "[]", "{}"}


def _iterate(value: str) -> list[str]:
    text = value.strip()
    if not text:
        return []
    try:
        parsed = json.loads(text)
    except ValueError:
        parsed = None
    if isinstance(parsed, list):
        return [_as_text(item) for item in parsed]
    if "\n" in text:
        return [line for line in text.splitlines() if line.strip()]
    return [text]


def _as_text(item: object) -> str:
    if isinstance(item, (dict, list)):
        return json.dumps(item, ensure_ascii=False)
    return "" if item is None else str(item)
