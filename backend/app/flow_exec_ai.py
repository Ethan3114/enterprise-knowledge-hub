"""AI 与知识类节点的执行：知识库检索、文档解析、AI 对话、问题分类、信息提取。

直接复用现有的检索函数（dialogue.retrieve_knowledge_bases）和模型调用（clients.stream_answer），
所以知识库权限过滤、检索设置、模型密钥检查和别的应用完全一致。
"""

import json
from collections.abc import Iterator

from . import access
from .dialogue import grounded_context, hit_out, retrieve_knowledge_bases
from .errors import AppError
from .flow_exec_common import STATE_LOCK, ExecContext, NodeResult, call_model, clip, stream_model
from .store_kb import bump_hit_counts

OTHER_LABELS = ("其他", "其它", "以上都不是")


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


def run_doc_parse(ctx: ExecContext, node: dict) -> Iterator[dict]:
    text, names = ctx.state["attachments"], ctx.state["attachmentNames"]
    if not text:
        return NodeResult({"文档内容": "", "文件名": ""}, detail="没有上传文件", output="")
    return NodeResult({"文档内容": text, "文件名": "、".join(names)}, detail=f"读到 {len(names)} 个文件、{len(text)} 字",
                      output=clip(text))
    yield


def run_llm(ctx: ExecContext, node: dict) -> Iterator[dict]:
    config = node["config"]
    history = ctx.state["history"][-config["historyTurns"] * 2:] if config["historyTurns"] else []
    answer = yield from stream_model(
        ctx, config["modelConfigId"], ctx.pool.render(config["system"]), ctx.pool.render(config["prompt"]),
        temperature=config["temperature"], max_tokens=config["maxTokens"], history=history, preview_node=node["id"],
    )
    if not answer:
        raise AppError("模型没有返回内容")
    return NodeResult({"回答": answer}, detail=f"生成 {len(answer)} 字", output=clip(answer))


def run_classify(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """让模型从几个类别里选一个。模型没答在类别里时，走名为「其他」的类别，没有就走最后一个。"""
    config = node["config"]
    categories = config["categories"]
    labels = "|".join(item["label"] for item in categories)
    hints = "\n".join(f"{item['label']}：{item['hint']}" for item in categories if item["hint"])
    text = ctx.pool.render(config["input"]).strip()
    hint_block = f"类别说明：\n{hints}\n" if hints else ""
    prompt = f"【分类】可选类别：{labels}\n{hint_block}\n待分类内容：\n{text}"
    answer = call_model(ctx, config["modelConfigId"], "你是分类器。只回答一个类别名称，不要解释。", prompt,
                        temperature=0, max_tokens=64)
    chosen = _match_category(categories, answer)
    return NodeResult({"分类": chosen["label"]}, chosen["id"], detail=f"分到「{chosen['label']}」", output=clip(answer))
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


def run_extract(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """让模型从文字里找出指定的几项信息，按 JSON 回答；找不到的项是空。"""
    config = node["config"]
    keys = [item["key"] for item in config["fields"]]
    hints = "\n".join(f"{item['key']}：{item['hint']}" for item in config["fields"] if item["hint"])
    text = ctx.pool.render(config["input"]).strip()
    hint_block = f"项说明：\n{hints}\n" if hints else ""
    prompt = (
        f"【提取】需要的项：{'|'.join(keys)}\n{hint_block}\n"
        f"待提取内容：\n{text}\n\n只输出一个 JSON 对象，键就是上面的项名，找不到的项写空字符串。"
    )
    answer = call_model(ctx, config["modelConfigId"], "你是信息提取器，只输出 JSON，不要加解释或代码围栏。", prompt,
                        temperature=0, max_tokens=800)
    found = _parse_json_object(answer)
    outputs = {key: str(found.get(key) or "").strip() for key in keys}
    filled = sum(1 for value in outputs.values() if value)
    return NodeResult(outputs, detail=f"提取到 {filled}/{len(keys)} 项",
                      output=clip("；".join(f"{key}：{value}" for key, value in outputs.items())))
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
