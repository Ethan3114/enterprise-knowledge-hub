"""检索和对话。

发给模型的历史只有上一轮成功的问答。知识库列表由页面手动选择，
请求里记下 routeMode=manual，以后自动路由只替换这个列表。
"""

import time
from collections.abc import Iterator

from langchain_core.prompts import ChatPromptTemplate

from . import access, clients, vector_cache
from .auth import User
from .log_trace import build_trace, outcome_of
from .errors import AppError, redact
from .db import transaction
from .metadata import label_line
from .process_steps import StepLog
from .retrieval import Hit, keyword_ranking, search
from .store_kb import bump_hit_counts
from .store import (
    finish_message,
    get_conversation,
    get_default_llm,
    get_knowledge_base_row,
    get_model_bundle,
    insert_log,
    insert_message,
    previous_messages,
    touch_conversation,
)

NO_HIT_ANSWER = "资料中没有找到足够相关的内容。可以换一种问法，或确认知识库已经构建完成。"
SYSTEM_PROMPT = """你是企业知识库助手。只根据给定资料回答，使用简体中文。
如果资料不足以回答，直接说资料中没有找到依据，不要编造。
提到事实时写出来源文件和位置。"""
ANSWER_PROMPT = ChatPromptTemplate.from_messages(
    [
        ("system", SYSTEM_PROMPT),
        (
            "human",
            "上一轮问题：{previous_user}\n上一轮回答：{previous_assistant}\n\n资料：\n{context}\n\n当前问题：{question}",
        ),
    ]
)
REWRITE_PROMPT = ChatPromptTemplate.from_messages(
    [
        ("system", "把当前问题改写成可以独立检索的一句话。结合上一轮补全省略的对象。只输出问句，不要回答。"),
        ("human", "上一轮问题：{previous_user}\n上一轮回答：{previous_assistant}\n当前问题：{question}"),
    ]
)


def previous_exchange(messages: list[dict]) -> tuple[str, str]:
    """取上一轮已经成功的问答。当前这次用户问题不应包含在 messages 里。"""
    assistant_index = None
    for index in range(len(messages) - 1, -1, -1):
        if messages[index]["role"] == "assistant" and messages[index]["status"] == "success":
            assistant_index = index
            break
    if assistant_index is None:
        return "", ""
    previous_user = ""
    for index in range(assistant_index - 1, -1, -1):
        if messages[index]["role"] == "user":
            previous_user = messages[index]["content"]
            break
    return previous_user[:2000], str(messages[assistant_index]["content"])[:1500]


def grounded_context(hits: list[Hit]) -> str:
    """引用的是正文片段。标签只附在片段后面，用于溯源，不单独占一条检索结果。"""
    seen_bodies: list[str] = []
    parts: list[str] = []
    body_index = 0
    for hit in hits:
        body = hit.context or hit.content
        if body in seen_bodies:
            continue
        seen_bodies.append(body)
        body_index += 1
        label = label_line(hit.document_metadata)
        header = f"[{body_index}] {hit.document_name} | {hit.location}"
        if label:
            header += f"\n标签：{label}"
        parts.append(f"{header}\n{body}")
    return "\n\n".join(parts)


def hit_out(hit: Hit) -> dict:
    return {
        "chunkId": hit.chunk_id,
        "documentId": hit.document_id,
        "documentName": hit.document_name,
        "knowledgeBaseName": hit.knowledge_base_name,
        "location": hit.location,
        "content": hit.content,
        "metadata": hit.document_metadata,
        "semanticScore": None if hit.semantic_score is None else round(hit.semantic_score, 4),
        "rerankScore": None if hit.rerank_score is None else round(hit.rerank_score, 4),
        "semanticRank": hit.semantic_rank,
        "keywordRank": hit.keyword_rank,
        "rrfScore": None if hit.rrf_score is None else round(hit.rrf_score, 4),
        "titlePath": hit.title_path,
    }


def retrieve_knowledge_bases(
    knowledge_base_ids: list[str],
    query: str,
    rewrite=None,
    overrides: dict | None = None,
    viewer: "access.Viewer | None" = None,
) -> tuple[list[Hit], str]:
    """检索一个或多个知识库。

    overrides 是应用自己的检索参数（mode/retrieval_count/score_threshold/max_context_tokens/
    query_optimization/rerank_enabled），给了就盖过知识库自己的设置；不给就完全沿用知识库设置。
    """
    bases = []
    for knowledge_base_id in knowledge_base_ids:
        row = get_knowledge_base_row(knowledge_base_id)
        if row is None:
            raise AppError("有知识库不存在", 404)
        bases.append(row)
    # 分块和向量走内存缓存（vector_cache.py），知识库内容变了会自动重读。
    rows = access.filter_rows_for_viewer(vector_cache.rows_for(knowledge_base_ids), viewer)
    active_ids = {row["knowledge_base_id"] for row in rows}
    active = [row for row in bases if row["id"] in active_ids]
    if not active:
        return [], query
    embedding_ids = {row["embedding_model_id"] for row in active}
    if len(embedding_ids) != 1:
        raise AppError("所选知识库使用了不同的 Embedding 模型，请分开提问")
    dimensions = {row["embedding_dim"] for row in rows}
    if len(dimensions) != 1:
        raise AppError("所选知识库的向量维度不一致，请分开提问")
    settings = _merge_settings(active, overrides)
    search_query = query
    if settings["query_optimization"] and rewrite is not None:
        try:
            rewritten = rewrite(query).strip()
            search_query = rewritten or query
        except Exception:
            search_query = query
    query_vector = None
    if settings["retrieval_mode"] != "keyword":
        provider, model = _bundle(next(iter(embedding_ids)), "embedding", "Embedding")
        query_vector = clients.embed_query(provider, model, search_query)
    rerank_fn = None
    if settings["rerank_enabled"]:
        provider, model = _bundle(settings["rerank_model_id"], "rerank", "Rerank")

        def rerank_fn(text: str, documents: list[str]):
            return clients.rerank(provider, model, text, documents, settings["retrieval_count"])

    found_keywords: list[str] = []
    if settings["retrieval_mode"] in {"keyword", "hybrid"}:
        with transaction() as connection:
            found_keywords = keyword_ranking(connection, [row["id"] for row in active], search_query)
    hits = search(
        rows=rows,
        query=search_query,
        retrieval_mode=settings["retrieval_mode"],
        retrieval_count=settings["retrieval_count"],
        score_threshold=settings["score_threshold"],
        max_context_tokens=settings["max_context_tokens"],
        query_vector=query_vector,
        keyword_ids=found_keywords,
        rerank_fn=rerank_fn,
    )
    return hits, search_query


def iter_chat(conversation_id: str, question: str, knowledge_base_ids: list[str], model_config_id: str, user: User) -> Iterator[dict]:
    started = time.perf_counter()
    conversation = get_conversation(conversation_id)
    if conversation is None:
        raise AppError("对话不存在", 404)
    if not question.strip():
        raise AppError("请输入问题")
    if not knowledge_base_ids:
        raise AppError("请选择至少一个知识库")
    provider, model = _bundle(model_config_id, "llm", "对话")
    history = previous_messages(conversation_id)
    previous_user, previous_assistant = previous_exchange(history)
    user_message_id = insert_message(conversation_id, "user", question.strip())
    title = conversation["title"]
    if title == "新对话":
        title = question.strip()[:24]
    # 页面没选模型时，记下来的是实际用的默认对话模型。
    touch_conversation(conversation_id, title, knowledge_base_ids, model["id"])
    assistant_id = insert_message(conversation_id, "assistant", "", "building")
    names = _knowledge_base_names(knowledge_base_ids)
    produced: list[str] = []
    steps = StepLog()
    try:
        yield {"type": "route", "mode": "manual", "knowledgeBaseIds": knowledge_base_ids}
        def rewrite(text: str) -> str:
            if not previous_user:
                return text
            rewritten = clients.chat_model(provider, model, temperature=0).invoke(
                REWRITE_PROMPT.format_messages(
                    previous_user=previous_user,
                    previous_assistant=previous_assistant or "无",
                    question=text,
                )
            )
            return clients.message_text(rewritten.content)

        yield steps.start("retrieval", "知识库搜索")
        hits, _search_query = retrieve_knowledge_bases(
            knowledge_base_ids,
            question.strip(),
            rewrite if previous_user else None,
            None,
            access.viewer_of(user),
        )
        yield steps.finish("retrieval", f"命中 {len(hits)} 条资料")
        bump_hit_counts([hit.chunk_id for hit in hits])
        citations = [hit_out(hit) for hit in hits]
        yield {"type": "citations", "items": citations}
        usage: dict = {}
        if not hits:
            answer = NO_HIT_ANSWER
            for character in answer:
                produced.append(character)
                yield {"type": "token", "text": character}
        else:
            context = grounded_context(hits)
            messages = ANSWER_PROMPT.format_messages(
                previous_user=previous_user or "无",
                previous_assistant=previous_assistant or "无",
                context=context,
                question=question.strip(),
            )
            pieces: list[str] = []
            for text in clients.stream_answer(provider, model, messages, usage):
                pieces.append(text)
                produced.append(text)
                yield {"type": "token", "text": text}
            answer = "".join(pieces).strip() or "模型没有返回内容"
        duration_ms = int((time.perf_counter() - started) * 1000)
        prompt_tokens = int(usage.get("input_tokens") or 0)
        completion_tokens = int(usage.get("output_tokens") or 0)
        finish_message(
            assistant_id,
            content=answer,
            citations=citations,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            duration_ms=duration_ms,
            status="success",
            steps=steps.steps,
        )
        _log(user, "chat", question.strip(), knowledge_base_ids, names, model["display_name"], prompt_tokens, completion_tokens, duration_ms, "success", None, conversation_id, assistant_id, steps.steps, citations, usage, answer)
        yield {
            "type": "done",
            "messageId": assistant_id,
            "userMessageId": user_message_id,
            "promptTokens": prompt_tokens,
            "completionTokens": completion_tokens,
            "durationMs": duration_ms,
        }
    except GeneratorExit:
        steps.fail_open_steps("已中断")
        duration_ms = int((time.perf_counter() - started) * 1000)
        finish_message(
            assistant_id,
            content="".join(produced) or "回答已中断",
            citations=[],
            prompt_tokens=0,
            completion_tokens=0,
            duration_ms=duration_ms,
            status="cancelled",
            steps=steps.steps,
        )
        _log(user, "chat", question.strip(), knowledge_base_ids, names, model["display_name"], 0, 0, duration_ms, "cancelled", None, conversation_id, assistant_id, steps.steps)
        raise
    except Exception as error:
        message = error.message if isinstance(error, AppError) else redact(str(error))
        steps.fail_open_steps(message)
        duration_ms = int((time.perf_counter() - started) * 1000)
        finish_message(
            assistant_id,
            content=message,
            citations=[],
            prompt_tokens=0,
            completion_tokens=0,
            duration_ms=duration_ms,
            status="failed",
            steps=steps.steps,
        )
        _log(user, "chat", question.strip(), knowledge_base_ids, names, model["display_name"], 0, 0, duration_ms, "failed", message, conversation_id, assistant_id, steps.steps)
        yield {"type": "error", "message": message}


def _merge_settings(active: list, overrides: dict | None = None) -> dict:
    overrides = overrides or {}
    modes = {row["retrieval_mode"] for row in active}
    rerank_enabled = overrides.get("rerank_enabled")
    if rerank_enabled is None:
        rerank_enabled = any(row["rerank_enabled"] for row in active)
        # 沿用知识库设置时，只有开了重排的库才需要它的重排模型。
        rerank_ids = {row["rerank_model_id"] for row in active if row["rerank_enabled"]}
    else:
        # 应用单独指定了是否重排：只要知识库里配了重排模型就能用。
        rerank_ids = {row["rerank_model_id"] for row in active}
    rerank_ids.discard(None)
    if rerank_enabled and len(rerank_ids) > 1:
        raise AppError("所选知识库的重排模型不一致")
    if rerank_enabled and not rerank_ids:
        raise AppError("请先为知识库选择 Rerank 模型")
    merged = {
        "retrieval_mode": next(iter(modes)) if len(modes) == 1 else "hybrid",
        "retrieval_count": max(int(row["retrieval_count"]) for row in active),
        "score_threshold": min(float(row["score_threshold"]) for row in active),
        "max_context_tokens": min(int(row["max_context_tokens"]) for row in active),
        "query_optimization": any(row["query_optimization"] for row in active),
        "rerank_enabled": bool(rerank_enabled),
        "rerank_model_id": next(iter(rerank_ids)) if rerank_enabled and rerank_ids else None,
    }
    for key in ("retrieval_mode", "retrieval_count", "score_threshold", "max_context_tokens", "query_optimization"):
        if overrides.get(key) is not None:
            merged[key] = overrides[key]
    return merged


def _bundle(model_config_id: str | None, capability: str, label: str):
    # 对话模型可以不指定：用全站唯一的默认。检索、看图仍必须单独选。
    if not model_config_id and capability == "llm":
        fallback = get_default_llm()
        if fallback is not None:
            model_config_id = fallback[1]["id"]
    if not model_config_id:
        raise AppError(f"请先选择{label}模型")
    bundle = get_model_bundle(model_config_id)
    if bundle is None or bundle[1]["capability"] != capability:
        raise AppError(f"找不到可用的{label}模型")
    if not bundle[0]["api_key"]:
        raise AppError(f"请先填写{label}服务商的 API 密钥")
    return bundle


def _knowledge_base_names(knowledge_base_ids: list[str]) -> str:
    names = []
    for knowledge_base_id in knowledge_base_ids:
        row = get_knowledge_base_row(knowledge_base_id)
        if row is not None:
            names.append(row["name"])
    return "、".join(names)


def _log(user, kind, query, knowledge_base_ids, names, model_name, prompt_tokens, completion_tokens, duration_ms,
         status, error, conversation_id, message_id=None, steps=None, citations=None, usage=None, answer="") -> None:
    citations = citations or []
    insert_log(
        {
            "kind": kind,
            "conversation_id": conversation_id,
            "query": query,
            "knowledge_base_ids": knowledge_base_ids,
            "knowledge_base_names": names,
            "model_name": model_name,
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "duration_ms": duration_ms,
            "status": status,
            "error": error,
            "role": user.role,
            "user_id": user.id,
            "channel": "chat",
            "outcome": outcome_of(status, bool(knowledge_base_ids), len(citations)),
            "question": query,
            "message_id": message_id,
            "trace": build_trace(steps or [], citations, usage or {}, answer if status == "success" else "", error),
        }
    )
