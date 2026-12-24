"""AI 与知识类节点的执行：知识库检索、文档解析、AI 对话、问题分类、信息提取。

直接复用现有的检索函数（dialogue.retrieve_knowledge_bases）和模型调用（clients.stream_answer），
所以知识库权限过滤、检索设置、模型密钥检查和别的应用完全一致。
"""

import json
import re
from collections.abc import Iterator

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage

from . import access, agent_store, clients
from .dialogue import _bundle, grounded_context, hit_out, retrieve_knowledge_bases
from .errors import AppError
from .flow_exec_common import STATE_LOCK, ExecContext, NodeResult, add_usage, call_model, clip, no_thinking_extra
from .flow_exec_tool import guest_policy
from .flow_llm import run_llm
from .store_kb import bump_hit_counts
from .store_tools import tools_by_ids
from .tool_params import to_json_schema
from .tool_runner import needs_confirm_by_default, run_tool, tool_parameters

OTHER_LABELS = ("其他", "其它", "以上都不是")
_THINK_TAG = re.compile(r"<think>.*?</think>", re.DOTALL)


def _strip_think(text: str) -> str:
    return _THINK_TAG.sub("", text or "").strip()


def run_knowledge(ctx: ExecContext, node: dict) -> Iterator[dict]:
    config = node["config"]
    query = ctx.pool.render(config["query"]).strip()
    if not query:
        raise AppError("检索问题是空的（它引用的变量还没有内容）")
    overrides = {"retrieval_mode": config["mode"], "retrieval_count": config["topK"], "score_threshold": config["threshold"]}
    hits, _ = retrieve_knowledge_bases(
        config["knowledgeBaseIds"], query, None, overrides, access.viewer_of(ctx.user) if ctx.user else None
    )
    bump_hit_counts([hit.chunk_id for hit in hits])
    with STATE_LOCK:
        ctx.state["kbSearches"] += 1
        known = {item["chunkId"] for item in ctx.state["citations"]}
        for item in (hit_out(hit) for hit in hits):
            if item["chunkId"] not in known:
                ctx.state["citations"].append(item)
                known.add(item["chunkId"])
        snapshot = list(ctx.state["citations"])
    if hits:
        yield {"type": "citations", "items": snapshot}
    context = grounded_context(hits) if hits else ""
    detail = f"命中 {len(hits)} 条资料" if hits else "没有找到相关资料"
    return NodeResult({"引用内容": context, "引用数量": str(len(hits))}, detail=detail, output=clip(context) or detail)


def _extract_upload_ids(raw: object) -> list[str]:
    """从文件变量（uploadId 字符串、{id, name} 对象或 JSON 数组/列表）中提取 upload ID 列表。"""
    if not raw:
        return []
    val = raw
    if isinstance(raw, str):
        text = raw.strip()
        if not text:
            return []
        if text[0] in "[{":
            try:
                val = json.loads(text)
            except Exception:
                return [text]
        else:
            return [text]
    if isinstance(val, dict):
        uid = str(val.get("id") or val.get("uploadId") or "").strip()
        return [uid] if uid else []
    if isinstance(val, list):
        ids: list[str] = []
        for item in val:
            ids.extend(_extract_upload_ids(item))
        return list(dict.fromkeys(ids))
    return []


def run_doc_parse(ctx: ExecContext, node: dict) -> Iterator[dict]:
    selector = str((node.get("config") or {}).get("variableSelector") or "").strip()
    if selector:
        rendered = ctx.pool.render(selector) if "{{" in selector else (
            ctx.pool.get(*selector.split(".", 1)) if "." in selector else selector
        )
        ids = _extract_upload_ids(rendered)
        if not ids:
            return NodeResult({"文档内容": "", "文件名": ""}, detail="选定文件变量为空", output="", inputs={"selector": selector})
        user = getattr(ctx.plan, "user", None)
        if user is not None:
            rows = agent_store.get_uploads(ids, user.id)
        else:
            rows = []
        parts: list[str] = []
        names: list[str] = []
        for row in rows:
            parts.append(f"【{row['name']}】\n{row['text']}")
            names.append(row["name"])
        if not parts:
            return NodeResult({"文档内容": "", "文件名": ""}, detail="未找到对应上传文件", output="", inputs={"selector": selector, "ids": ids})
        text = "\n\n".join(parts)
        return NodeResult(
            {"文档内容": text, "文件名": "、".join(names)},
            detail=f"解析选定 {len(names)} 个文件、{len(text)} 字",
            output=clip(text),
            inputs={"selector": selector, "files": names},
        )
    text, names = ctx.state["attachments"], ctx.state["attachmentNames"]
    if not text:
        return NodeResult({"文档内容": "", "文件名": ""}, detail="没有上传文件", output="")
    return NodeResult({"文档内容": text, "文件名": "、".join(names)}, detail=f"读到 {len(names)} 个文件、{len(text)} 字",
                      output=clip(text))
    yield


def run_classify(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """让模型从几个类别里选一个。关闭思考模式避免短输出被思考占满；返回为空时报错而不是默默落入默认分支。"""
    config = node["config"]
    categories = config["categories"]
    labels = "|".join(item["label"] for item in categories)
    hints = "\n".join(f"{item['label']}：{item['hint']}" for item in categories if item["hint"])
    text = ctx.pool.render(config["input"]).strip()
    hint_block = f"类别说明：\n{hints}\n" if hints else ""
    prompt = f"【分类】可选类别：{labels}\n{hint_block}\n待分类内容：\n{text}"
    answer = call_model(
        ctx, config["modelConfigId"], "你是分类器。只回答一个类别名称，不要解释。", prompt,
        temperature=0, max_tokens=128, disable_thinking=True,
    )
    cleaned_raw = _strip_think(answer)
    if not cleaned_raw:
        raise AppError("问题分类模型返回为空，请检查模型配置")
    chosen = _match_category(categories, cleaned_raw)
    return NodeResult(
        {"分类": chosen["label"]}, chosen["id"],
        detail=f"模型返回「{clip(cleaned_raw, 40)}」→ 分到「{chosen['label']}」",
        output=clip(cleaned_raw),
        inputs={"input": text, "raw": cleaned_raw, "matchedHandle": chosen["id"]},
    )
    yield


def _match_category(categories: list[dict], answer: str) -> dict:
    cleaned = answer.strip().strip("「」\"'。.")
    for item in categories:
        if item["label"] == cleaned:
            return item
    found = [(answer.find(item["label"]), item) for item in categories if item["label"] in answer]
    if found:
        return min(found, key=lambda pair: pair[0])[1]
    return next((item for item in categories if item["label"] in OTHER_LABELS), categories[-1])


def _coerce_extracted(value: object, kind: str) -> object:
    if value is None or value == "":
        return "" if kind == "string" else ([] if kind == "array" else ({} if kind == "object" else ""))
    if kind == "integer":
        try:
            return int(float(str(value).strip()))
        except ValueError:
            return str(value).strip()
    if kind == "number":
        try:
            num = float(str(value).strip())
            return int(num) if num.is_integer() else num
        except ValueError:
            return str(value).strip()
    if kind == "boolean":
        if isinstance(value, bool):
            return value
        low = str(value).strip().lower()
        if low in ("true", "1", "yes", "是"):
            return True
        if low in ("false", "0", "no", "否"):
            return False
        return bool(value)
    if kind in ("array", "object"):
        if isinstance(value, (list, dict)):
            return value
        try:
            return json.loads(str(value))
        except ValueError:
            return str(value).strip()
    return str(value).strip()


def run_extract(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """让模型从文字里找出指定的几项信息，按 JSON 回答；按字段声明的类型整理输出。"""
    config = node["config"]
    fields = config["fields"]
    keys = [item["key"] for item in fields]
    hints = "\n".join(
        f"{item['key']}（类型：{item.get('type', 'string')}）" + (f"：{item['hint']}" if item["hint"] else "")
        for item in fields
    )
    text = ctx.pool.render(config["input"]).strip()
    prompt = (
        f"【提取】需要的项：{'|'.join(keys)}\n字段类型与说明：\n{hints}\n\n"
        f"待提取内容：\n{text}\n\n只输出一个 JSON 对象，键名必须严格与上面一致，值符合声明的类型，找不到的字符串项写空字符串。"
    )
    answer = call_model(
        ctx, config["modelConfigId"], "你是信息提取器，只输出合法 JSON 对象，不要加解释或代码围栏。", prompt,
        temperature=0, max_tokens=512, disable_thinking=True,
    )
    found = _parse_json_object(_strip_think(answer))
    outputs = {item["key"]: _coerce_extracted(found.get(item["key"]), item.get("type", "string")) for item in fields}
    filled = sum(1 for value in outputs.values() if value not in ("", [], {}, None))
    return NodeResult(
        outputs, detail=f"提取到 {filled}/{len(keys)} 项",
        output=clip("；".join(f"{key}：{value}" for key, value in outputs.items())),
        inputs={"input": text, "types": {item["key"]: item.get("type", "string") for item in fields}},
    )
    yield


def _parse_json_object(text: str) -> dict:
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        return {}
    try:
        value = json.loads(text[start : end + 1])
    except ValueError:
        return {}
    return value if isinstance(value, dict) else {}


def run_agent(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """Agent 节点：把选定工具绑定给模型，循环推理并在需要时调用工具，最后产出 text。"""
    config = node["config"]
    provider, model = _bundle(config["modelConfigId"], "llm", "对话")
    instruction = ctx.pool.render(config["instruction"]).strip()
    query = ctx.pool.render(config["query"]).strip()
    if not query:
        raise AppError("Agent 节点的查询内容是空的")
    policy = guest_policy(ctx)
    loaded = tools_by_ids(config["toolIds"])
    by_key: dict[str, dict] = {}
    specs: list[dict] = []
    for tool_id in config["toolIds"]:
        tool = loaded.get(tool_id)
        if tool is None or not tool["enabled"]:
            continue
        if policy == "off" and needs_confirm_by_default(tool):
            continue
        by_key[tool["key"]] = tool
        specs.append({
            "type": "function",
            "function": {
                "name": tool["key"],
                "description": tool["description"] or tool["name"],
                "parameters": to_json_schema(tool_parameters(tool)),
            },
        })
    messages: list = []
    if instruction:
        messages.append(SystemMessage(content=instruction))
    messages.append(HumanMessage(content=query))
    max_steps = int(config["maxSteps"])
    extra_body = no_thinking_extra(provider, model)
    tool_runs = 0
    tool_trace: list[dict] = []
    answer = ""
    for step in range(max_steps):
        use_specs = specs if step < max_steps - 1 else []
        box: dict = {}
        pieces: list[str] = []
        calls: list[dict] = []
        for kind, payload in clients.stream_agent(
            provider, model, messages, use_specs, box, temperature=0.2, max_tokens=512, extra_body=extra_body,
        ):
            if kind == "text":
                pieces.append(str(payload))
            elif kind == "calls":
                calls = list(payload)  # type: ignore[arg-type]
        add_usage(ctx, box)
        answer = _strip_think("".join(pieces))
        if not calls:
            break
        messages.append(AIMessage(
            content=answer,
            tool_calls=[{"id": call["id"], "name": call["name"], "args": call.get("args") or {}} for call in calls],
        ))
        for call in calls:
            tool = by_key.get(call["name"])
            if call.get("error"):
                content = str(call["error"])
                tool_trace.append({"tool": call["name"], "args": call.get("args") or {}, "ok": False, "summary": content})
            elif tool is None:
                content = f"未找到可用工具「{call['name']}」"
                tool_trace.append({"tool": call["name"], "args": call.get("args") or {}, "ok": False, "summary": content})
            elif needs_confirm_by_default(tool) and (ctx.debug or ctx.auto or policy is not None):
                content = "【安全保护】该工具会产生写入或副作用，当前运行模式跳过实际执行。"
                tool_trace.append({"tool": tool["key"], "args": call.get("args") or {}, "ok": False, "summary": content})
            else:
                user = ctx.user
                res = run_tool(
                    tool, call.get("args") or {}, app_id=ctx.plan.app["id"],
                    user_id=user.id if user else None, actor=user.name if user else "", source="flow",
                )
                tool_runs += 1
                content = res.output if res.ok else f"工具调用失败：{clip(res.error or res.summary, 120)}"
                tool_trace.append({"tool": tool["key"], "args": call.get("args") or {}, "ok": res.ok, "summary": clip(res.summary or content, 120)})
            messages.append(ToolMessage(content=content, tool_call_id=call["id"]))
    detail = f"完成推理（调用工具 {tool_runs} 次）" if tool_runs else "完成推理"
    return NodeResult(
        {"text": answer}, detail=detail, output=clip(answer) or detail,
        inputs={"query": query, "toolCalls": tool_trace},
    )
    yield


def run_rewrite(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """问题优化：结合历史对话和改写提示词，把追问/省略句改写成独立的检索问题。"""
    config = node["config"]
    query = ctx.pool.render(config["query"]).strip()
    if not query:
        raise AppError("要优化的问题是空的")
    system = ctx.pool.render(config.get("prompt") or "").strip() or (
        "结合历史对话补全当前问题中的省略和指代，输出一个语义完整的独立检索问题。只输出改写后的问题，不要解释。"
    )
    history = list(ctx.state.get("history") or []) if config.get("useHistory", True) else []
    turns = int(config.get("historyTurns") or 6)
    recent = history[-turns * 2 :] if history else []
    if recent:
        lines = [f"{'用户' if item.get('role') == 'user' else '助手'}：{item.get('content', '')}" for item in recent]
        prompt = f"历史对话：\n" + "\n".join(lines) + f"\n\n当前问题：{query}\n\n请输出改写后的独立问题："
    else:
        prompt = f"当前问题：{query}\n\n请整理成清晰的独立检索问题："
    answer = call_model(
        ctx, config["modelConfigId"], system, prompt,
        temperature=0, max_tokens=160, disable_thinking=True,
    )
    rewritten = _strip_think(answer).strip().strip("「」\"'").splitlines()[0].strip() if _strip_think(answer) else ""
    if not rewritten:
        rewritten = query
    return NodeResult(
        {"改写问题": rewritten},
        detail=clip(rewritten, 60),
        output=clip(rewritten),
        inputs={"query": query, "historyCount": len(recent), "rewritten": rewritten},
    )
    yield
