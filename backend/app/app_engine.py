"""简易应用引擎：按应用的配置（草稿）完成一次「检索 + 生成」。

以前「写文章/写周报」的提示词和字段写死在代码里。现在它们和所有新建的应用一样，
只是数据库里的一份配置，引擎每次按配置执行：

  1. prepare_turn  检查表单有没有填、知识库和模型是否可用（出错就立刻报给页面）
  2. run_turn      安全检查 → 知识库搜索 → 拼提示词 → 流式生成，一路发出事件
  3. 外层函数      负责落库（对话消息）、记运行日志、处理中断和报错

对外有三种入口，共用同一个 run_turn：
  iter_app_run                  无状态运行（兼容旧接口 /apps/{id}/run）
  iter_app_debug                无状态调试（可以带着还没保存的草稿试）
  iter_app_conversation_turn    对话里的一轮：消息、过程步骤、引用都会存下来
"""

import json
import re
import time
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import datetime

from langchain_core.messages import HumanMessage, SystemMessage

from . import clients
from . import access, guardrails
from .agent_store import set_message_flags
from .handoff import record_handoff
from .uploads import load_attachments
from .app_schema import validate_draft
from .app_store import get_app, get_app_row
from .app_versions import live_config, live_version_number
from .auth import User
from .log_trace import build_trace, outcome_of
from .dialogue import (
    NO_HIT_ANSWER,
    REWRITE_PROMPT,
    _bundle,
    _knowledge_base_names,
    grounded_context,
    hit_out,
    previous_exchange,
    retrieve_knowledge_bases,
)
from .errors import AppError, redact
from .process_steps import StepLog
from .store_kb import bump_hit_counts
from .store import (
    finish_message,
    get_conversation,
    insert_log,
    insert_message,
    previous_messages,
    touch_conversation,
)

FORBIDDEN_ANSWER = "这个话题不在本应用的服务范围内，我没法回答。"
EMPTY_PLACEHOLDER = "（未填写）"
_VARIABLE = re.compile(r"\{\{\s*([^{}]+?)\s*\}\}")


def render_prompt(template: str, variables: dict[str, str]) -> str:
    """把提示词里的 {{变量}} 换成真实内容。不认识的变量原样保留，方便发现拼写错误。"""

    def replace(match: re.Match) -> str:
        name = match.group(1).strip()
        return variables.get(name, match.group(0))

    return _VARIABLE.sub(replace, template)


def _format_field_summary(item: dict, raw: object) -> str:
    kind = item.get("type") or "text"
    if raw is None:
        return ""
    if kind == "checkbox":
        if isinstance(raw, bool):
            return "是" if raw else "否"
        text = str(raw).strip()
        return text
    if kind == "number":
        if isinstance(raw, (int, float)) and not isinstance(raw, bool):
            return str(raw)
        return str(raw).strip()
    if kind == "file":
        if isinstance(raw, dict):
            return str(raw.get("name") or raw.get("id") or "").strip()
        return str(raw).strip()
    if kind == "file-list":
        if isinstance(raw, list):
            names = [str(x.get("name") or x.get("id") or "").strip() for x in raw if isinstance(x, dict)]
            return "、".join(n for n in names if n)
        return str(raw).strip()
    if kind == "json_object":
        if isinstance(raw, dict):
            return json.dumps(raw, ensure_ascii=False) if raw else ""
        return str(raw).strip()
    return str(raw).strip()


def build_request_text(draft: dict, fields: dict, question: str, *, allow_empty_question: bool = False) -> str:
    """把用户填的表单（或直接输入的问题）整理成一段「请求文本」，用来检索和提问。"""
    lines: list[str] = []
    for item in draft["fields"]:
        raw = fields.get(item["key"])
        value = _format_field_summary(item, raw)
        if item["required"] and not value:
            verb = "上传" if item.get("type") in {"file", "file-list"} else "填写"
            raise AppError(f"请{verb}{item['label']}")
        if value and item["type"] == "select" and value not in item["options"]:
            raise AppError(f"「{item['label']}」请从选项里选择")
        if value:
            lines.append(f"{item['label']}：{value}")
    question = (question or "").strip()
    if draft["fields"]:
        if question:
            lines.append(f"补充说明：{question}")
        return "\n".join(lines) or ("（工作流运行）" if allow_empty_question else "")
    if not question:
        if allow_empty_question:
            return "（工作流运行）"
        raise AppError("请输入问题")
    return question


def _variables(draft: dict, fields: dict) -> dict[str, str]:
    values = {item["key"]: (str(fields.get(item["key"]) or "").strip() or EMPTY_PLACEHOLDER) for item in draft["fields"]}
    current = datetime.now().astimezone()
    values["当前时间"] = current.strftime("%Y-%m-%d %H:%M")
    values["当前日期"] = current.strftime("%Y-%m-%d")
    return values


def _retrieval_overrides(draft: dict) -> dict | None:
    """应用没有选择「沿用知识库设置」时，返回应用自己的检索参数。"""
    retrieval = draft["retrieval"]
    if retrieval["useKnowledgeBaseSettings"]:
        return None
    return {
        "retrieval_mode": retrieval["mode"],
        "retrieval_count": retrieval["topK"],
        "score_threshold": retrieval["threshold"],
        "max_context_tokens": retrieval["maxContextTokens"],
        "query_optimization": retrieval["queryOptimization"],
        "rerank_enabled": retrieval["rerank"],
    }


def _forbidden_topic(draft: dict, text: str) -> str | None:
    for topic in draft["security"]["forbiddenTopics"]:
        if topic and topic in text:
            return topic
    return None


@dataclass
class TurnPlan:
    """一轮回答开始前就确定好的东西。"""

    app: dict
    draft: dict
    fields: dict
    request_text: str
    knowledge_base_ids: list[str]
    provider: dict
    model: dict
    # 提问人和这次用的是哪个线上版本（0 表示草稿），检索过滤和日志都要用。
    user: User | None = None
    app_version: int = 0
    # 对话里上传的文件文字（只给模型看，不进检索）和文件名（写进用户消息里）。
    attachments: str = ""
    attachment_names: list[str] = field(default_factory=list)
    # 原始文件编号。资料清洗要读 PDF 本身，不能只用截断后的纯文字。
    upload_ids: list[str] = field(default_factory=list)
    # 这一轮用户实际输入的话。和 request_text 分开：request_text 会把表单拼进去，用户问题只保留原话。
    question: str = ""
    # 上传文件的对象（编号、文件名、大小、后缀），不含抽出来的文字。
    upload_files: list = field(default_factory=list)
    # 落库的对话才有：转人工记录要关联到它们。
    conversation_id: str | None = None
    message_id: str | None = None
    # 不为空时，日志一律记在这个渠道里（评测 eval、对外 API api、分享链接 share），不进业务统计。
    log_channel: str = ""


@dataclass
class TurnOutput:
    """一轮回答过程中收集的结果，外层用它落库和记日志。"""

    steps: StepLog = field(default_factory=StepLog)
    citations: list[dict] = field(default_factory=list)
    pieces: list[str] = field(default_factory=list)
    usage: dict = field(default_factory=dict)
    # 日志里「结果」的特殊情况：handoff（转人工）、nohit（Agent 搜过知识库但没命中）。空表示按默认规则算。
    outcome_hint: str = ""

    @property
    def answer(self) -> str:
        return "".join(self.pieces).strip() or "模型没有返回内容"


def prepare_turn(
    app: dict,
    draft: dict,
    *,
    question: str,
    fields: dict,
    knowledge_base_ids: list[str] | None,
    model_config_id: str | None,
    user: User | None = None,
    app_version: int = 0,
) -> TurnPlan:
    """开始回答前的检查。请求里没给知识库或模型时，用应用配置里的。"""
    request_text = build_request_text(draft, fields, question)
    effective_kb = list(knowledge_base_ids or draft["knowledgeBaseIds"])
    _check_requested_knowledge_bases(effective_kb, draft, user)
    # 没有知识库只在「允许自由回答」时可以（比如会议纪要整理）。
    if not effective_kb and draft["retrieval"]["noHitPolicy"] == "refuse" and app.get("type") != "agent":
        raise AppError("请选择至少一个知识库")
    provider, model = _bundle(model_config_id or draft["model"]["modelConfigId"], "llm", "对话")
    return TurnPlan(app, draft, fields, request_text, effective_kb, provider, model, user, app_version)


def _check_requested_knowledge_bases(knowledge_base_ids: list[str], draft: dict, user: User | None) -> None:
    """请求里临时指定的知识库（比如「写文章」让使用者自己选库），如果不在应用自己配置的范围里，
    提问人至少要对它有「仅通过应用使用」这一档权限——在应用里使用它，正是这一档的含义。"""
    if user is None or user.is_admin:
        return
    extra = [item for item in knowledge_base_ids if item not in draft["knowledgeBaseIds"]]
    if not extra:
        return
    perms = access.kb_perm_map(user)
    if any(item not in perms for item in extra):
        raise AppError("你没有所选知识库的访问权限", 403)


def _system_prompt(plan: TurnPlan, has_context: bool) -> str:
    draft = plan.draft
    prompt = render_prompt(draft["prompt"], _variables(draft, plan.fields)).strip()
    parts = [prompt or f"你正在执行企业知识库应用「{plan.app['name']}」，使用简体中文。"]
    if has_context and draft["security"]["requireCitation"]:
        parts.append("回答里用到资料中的事实时，在句末用 [编号] 标注来源，编号对应资料前面的序号。")
    if not has_context and plan.knowledge_base_ids:
        parts.append("本次没有检索到相关资料。请凭通用知识谨慎回答，并明确告诉用户这不是来自知识库。")
    output_format = draft["experience"]["outputFormat"]
    if output_format == "plain":
        parts.append("输出纯文本，不要使用 Markdown 语法。")
    elif output_format == "json":
        parts.append("只输出一个合法的 JSON，不要加任何解释或代码围栏。")
    return "\n\n".join(parts)


def _human_text(plan: TurnPlan, previous: tuple[str, str], context: str) -> str:
    previous_user, previous_assistant = previous
    label = "用户填写" if plan.draft["fields"] else "当前问题"
    text = ""
    if previous_user:
        text += f"上一轮问题：{previous_user}\n上一轮回答：{previous_assistant or '无'}\n\n"
    text += f"{label}：\n{plan.request_text}"
    if plan.attachments:
        text += f"\n\n用户上传的文件（仅供本次对话参考）：\n{plan.attachments}"
    if context:
        text += f"\n\n资料：\n{context}"
    return text


def run_turn(plan: TurnPlan, previous: tuple[str, str], output: TurnOutput) -> Iterator[dict]:
    """执行一轮回答，依次发出 route / step / citations / token 事件。"""
    draft = plan.draft
    steps = output.steps
    yield {"type": "route", "mode": "manual", "knowledgeBaseIds": plan.knowledge_base_ids, "appId": plan.app["id"]}

    topic = _forbidden_topic(draft, plan.request_text)
    word = guardrails.find_word(draft["security"]["sensitiveWords"], plan.request_text)
    if topic or word:
        yield steps.start("safety", "安全检查")
        yield steps.finish("safety", f"命中禁止话题「{topic}」" if topic else "提问里包含敏感词，已拒绝")
        yield {"type": "citations", "items": []}
        yield from _speak(FORBIDDEN_ANSWER, output)
        return

    hits = []
    if plan.knowledge_base_ids:
        previous_user, previous_assistant = previous

        def rewrite(text: str) -> str:
            rewritten = clients.chat_model(plan.provider, plan.model, temperature=0).invoke(
                REWRITE_PROMPT.format_messages(
                    previous_user=previous_user,
                    previous_assistant=previous_assistant or "无",
                    question=text,
                )
            )
            return clients.message_text(rewritten.content)

        yield steps.start("retrieval", "知识库搜索")
        hits, search_query = retrieve_knowledge_bases(
            plan.knowledge_base_ids,
            plan.request_text,
            rewrite if previous_user else None,
            _retrieval_overrides(draft),
            access.viewer_of(plan.user) if plan.user else None,
        )
        detail = f"命中 {len(hits)} 条资料" if hits else "没有找到相关资料"
        if search_query != plan.request_text:
            detail += f"，改写问题：{search_query}"
        yield steps.finish("retrieval", detail)
    bump_hit_counts([hit.chunk_id for hit in hits])
    output.citations = [hit_out(hit) for hit in hits]
    yield {"type": "citations", "items": output.citations}

    if not hits and plan.knowledge_base_ids and draft["retrieval"]["noHitPolicy"] == "refuse":
        yield from _speak(NO_HIT_ANSWER, output)
        return
    if not hits and plan.knowledge_base_ids and draft["retrieval"]["noHitPolicy"] == "handoff":
        yield steps.start("handoff", "转人工")
        handoff_id = record_handoff(plan, "知识库没有找到相关资料", f"用户问题：{plan.request_text}")
        yield steps.finish("handoff", "知识库没有找到相关资料，已转人工")
        yield {"type": "handoff", "reason": "知识库没有找到相关资料", "handoffId": handoff_id}
        output.outcome_hint = "handoff"
        yield from _speak(draft["experience"]["handoffMessage"], output)
        return

    context = grounded_context(hits) if hits else ""
    messages = [
        SystemMessage(content=_system_prompt(plan, bool(hits))),
        HumanMessage(content=_human_text(plan, previous, context)),
    ]
    model_settings = draft["model"]
    stream = clients.stream_answer(
        plan.provider,
        plan.model,
        messages,
        output.usage,
        temperature=model_settings["temperature"],
        max_tokens=model_settings["maxTokens"],
    )
    words = draft["security"]["sensitiveWords"]
    if words:
        # 配置了敏感词：先攒完整段回答，把敏感词换成 * 再显示。
        masked, count = guardrails.mask(words, "".join(stream))
        if count:
            yield steps.start("output_check", "输出检查")
            yield steps.finish("output_check", f"回答里有 {count} 处敏感词，已用 * 替换")
        yield from _speak(masked, output)
        return
    for text in stream:
        output.pieces.append(text)
        yield {"type": "token", "text": text}


def _speak(text: str, output: TurnOutput) -> Iterator[dict]:
    """不调用模型、直接给出固定回复时，也像模型一样逐字发出去。"""
    for character in text:
        output.pieces.append(character)
        yield {"type": "token", "text": character}


def _log(plan: TurnPlan, prefix: str, conversation_id: str | None, status: str,
         error: str | None, duration_ms: int, output: TurnOutput | None, *, channel: str,
         message_id: str | None = None, turns: int = 1) -> None:
    usage = output.usage if output else {}
    citations = output.citations if output else []
    user = plan.user
    # 评测、API、分享链接的调用要和真人使用分开记：渠道以 plan 上标的为准。
    channel = plan.log_channel or channel
    if channel == "eval":
        prefix = "【评测】"
    insert_log(
        {
            "kind": "app",
            "conversation_id": conversation_id,
            "query": f"{prefix}{plan.app['name']}：{plan.request_text}",
            "knowledge_base_ids": plan.knowledge_base_ids,
            "knowledge_base_names": _knowledge_base_names(plan.knowledge_base_ids),
            "model_name": plan.model["display_name"],
            "prompt_tokens": int(usage.get("input_tokens") or 0) if status == "success" else 0,
            "completion_tokens": int(usage.get("output_tokens") or 0) if status == "success" else 0,
            "duration_ms": duration_ms,
            "status": status,
            "error": error,
            "role": user.role if user else "",
            "app_id": plan.app["id"],
            "app_version": plan.app_version,
            "user_id": user.id if user else None,
            "channel": channel,
            "turns": turns,
            "outcome": output.outcome_hint if output and output.outcome_hint and status == "success"
            else outcome_of(status, bool(plan.knowledge_base_ids), len(citations)),
            "question": plan.request_text,
            "message_id": message_id,
            "trace": build_trace(
                output.steps.steps if output else [], citations, usage,
                output.answer if output and status == "success" else "", error,
            ),
        }
    )


# 不是真人在工作台里用的渠道：评测、对外 API、分享链接。
EXTERNAL_CHANNELS = ("eval", "api", "share")


def _iter_stateless(
    app: dict,
    draft: dict,
    *,
    question: str,
    fields: dict,
    knowledge_base_ids: list[str] | None,
    model_config_id: str | None,
    previous: tuple[str, str],
    user: User,
    log_prefix: str,
    channel: str,
    app_version: int,
    history: list[dict] | None = None,
) -> Iterator[dict]:
    if app["type"] == "workflow":
        raise AppError("Workflow 不从对话开始，请在编排页运行调试")
    if app["type"] == "chatflow":
        # Chat Flow 可能停下来等人填写，只能在对话里用；评测没有人在场，表单和选择自动作答。
        if channel != "eval":
            raise AppError("Chat Flow 请在对话里使用，或在编排页用「运行调试」")
        from .flow_entry import iter_flow_stateless

        yield from iter_flow_stateless(app, draft, app_version, question=question, fields=fields, user=user,
                                       channel=channel, log_prefix=log_prefix)
        return
    plan = prepare_turn(
        app, draft, question=question, fields=fields,
        knowledge_base_ids=knowledge_base_ids, model_config_id=model_config_id,
        user=user, app_version=app_version,
    )
    if channel in EXTERNAL_CHANNELS:
        plan.log_channel = channel
    if app["type"] == "agent":
        # Agent 需要对话来承载「等待确认」，所以正式使用只能走对话；调试和评测走无状态的演示模式
        #（需要确认的工具只演示、不真正执行）。
        if channel not in ("debug", "eval"):
            raise AppError("Agent 应用请在对话里使用")
        from .agent_engine import iter_agent_debug

        yield from iter_agent_debug(plan, history or [])
        return
    started = time.perf_counter()
    output = TurnOutput()
    try:
        yield from run_turn(plan, previous, output)
        duration_ms = int((time.perf_counter() - started) * 1000)
        _log(plan, log_prefix, None, "success", None, duration_ms, output, channel=channel)
        yield {
            "type": "done",
            "promptTokens": int(output.usage.get("input_tokens") or 0),
            "completionTokens": int(output.usage.get("output_tokens") or 0),
            "durationMs": duration_ms,
        }
    except Exception as error:
        message = error.message if isinstance(error, AppError) else redact(str(error))
        output.steps.fail_open_steps(message)
        duration_ms = int((time.perf_counter() - started) * 1000)
        _log(plan, log_prefix, None, "failed", message, duration_ms, output, channel=channel)
        yield {"type": "error", "message": message}


def _load_app(app_id: str, user: User) -> dict:
    """读取应用并确认这个人能用（已发布且在可见范围内；编辑者可以用草稿）。"""
    row = get_app_row(app_id)
    if row is None:
        raise AppError("应用不存在", 404)
    access.ensure_can_use(user, row)
    app = get_app(app_id)
    assert app is not None
    return app


def _runtime(app: dict) -> tuple[dict, int]:
    """正式使用时跑哪份配置：有线上版本就用线上版本，否则（只有编辑者能碰到的草稿应用）用草稿。"""
    config = live_config(app["id"])
    if config is None:
        return app["draft"], 0
    return config, live_version_number(app["id"])


def iter_app_run(
    app_id: str,
    knowledge_base_ids: list[str] | None,
    model_config_id: str | None,
    fields: dict,
    user: User,
    question: str = "",
) -> Iterator[dict]:
    """无状态运行：用应用的线上版本生成一次结果（旧接口 /apps/{id}/run 走这里）。"""
    app = _load_app(app_id, user)
    config, version = _runtime(app)
    yield from _iter_stateless(
        app, config, question=question, fields=fields,
        knowledge_base_ids=knowledge_base_ids, model_config_id=model_config_id,
        previous=("", ""), user=user, log_prefix="", channel="workbench", app_version=version,
    )


def iter_app_debug(
    app_id: str,
    draft: dict | None,
    *,
    question: str,
    fields: dict,
    history: list[dict],
    knowledge_base_ids: list[str] | None,
    model_config_id: str | None,
    user: User,
) -> Iterator[dict]:
    """调试：优先用页面带来的「还没保存的草稿」，没带就用已保存的。调试对话不落库。"""
    app = _load_app(app_id, user)
    effective = validate_draft(draft) if draft is not None else app["draft"]
    # 页面传来的历史只取上一轮成功的问答，和正式对话的规则一致。
    messages = [{"role": item["role"], "content": item["content"], "status": "success"} for item in history]
    yield from _iter_stateless(
        app, effective, question=question, fields=fields,
        knowledge_base_ids=knowledge_base_ids, model_config_id=model_config_id,
        previous=previous_exchange(messages), user=user, log_prefix="【调试】", channel="debug", app_version=0,
        history=messages,
    )


def iter_app_conversation_turn(
    conversation_id: str,
    *,
    question: str,
    fields: dict,
    knowledge_base_ids: list[str] | None,
    model_config_id: str | None,
    user: User,
    upload_ids: list[str] | None = None,
) -> Iterator[dict]:
    """应用对话里的一轮：消息、引用、过程步骤都存进数据库，刷新页面后还在。"""
    conversation = get_conversation(conversation_id)
    if conversation is None or not conversation.get("appId"):
        raise AppError("对话不存在", 404)
    app = _load_app(conversation["appId"], user)
    from .site_run import is_site_app, iter_site_conversation_turn

    if is_site_app(app["id"]):
        # 查规范、施工日志、报销单按资料柜回答，不调用模型，也不自动挑更严的规定。
        yield from iter_site_conversation_turn(app, conversation, question)
        return
    config, version = _runtime(app)
    if app["type"] == "workflow":
        raise AppError("Workflow 不从对话开始，请在编排页运行调试")
    if app["type"] == "chatflow":
        from .flow_entry import iter_flow_conversation_turn

        yield from iter_flow_conversation_turn(app, config, version, conversation, user, question=question,
                                               fields=fields, upload_ids=upload_ids or [])
        return
    plan = prepare_turn(
        app, config, question=question, fields=fields,
        knowledge_base_ids=knowledge_base_ids, model_config_id=model_config_id,
        user=user, app_version=version,
    )
    plan.attachments, plan.attachment_names = load_attachments(upload_ids or [], user, config)
    if app["type"] == "agent":
        from .agent_engine import iter_agent_conversation_turn

        yield from iter_agent_conversation_turn(plan, conversation, user.id)
        return
    started = time.perf_counter()
    previous_rows = previous_messages(conversation_id)
    previous = previous_exchange(previous_rows)
    turns = sum(1 for item in previous_rows if item["role"] == "user") + 1
    stored_question = plan.request_text
    if plan.attachment_names:
        stored_question += f"\n\n📎 附件：{'、'.join(plan.attachment_names)}"
    user_message_id = insert_message(conversation_id, "user", stored_question)
    title = conversation["title"]
    if title == "新对话":
        title = plan.request_text.splitlines()[0][:24] if plan.request_text else title
    touch_conversation(conversation_id, title, plan.knowledge_base_ids, plan.model["id"])
    assistant_id = insert_message(conversation_id, "assistant", "", "building")
    plan.conversation_id, plan.message_id = conversation_id, assistant_id
    output = TurnOutput()
    try:
        yield from run_turn(plan, previous, output)
        duration_ms = int((time.perf_counter() - started) * 1000)
        prompt_tokens = int(output.usage.get("input_tokens") or 0)
        completion_tokens = int(output.usage.get("output_tokens") or 0)
        finish_message(
            assistant_id,
            content=output.answer,
            citations=output.citations,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            duration_ms=duration_ms,
            status="success",
            steps=output.steps.steps,
        )
        if output.outcome_hint == "handoff":
            set_message_flags(assistant_id, handoff=True)
        _log(plan, "", conversation_id, "success", None, duration_ms, output,
             channel="workbench", message_id=assistant_id, turns=turns)
        yield {
            "type": "done",
            "messageId": assistant_id,
            "userMessageId": user_message_id,
            "promptTokens": prompt_tokens,
            "completionTokens": completion_tokens,
            "durationMs": duration_ms,
        }
    except GeneratorExit:
        output.steps.fail_open_steps("已中断")
        duration_ms = int((time.perf_counter() - started) * 1000)
        finish_message(
            assistant_id,
            content="".join(output.pieces) or "回答已中断",
            citations=[],
            prompt_tokens=0,
            completion_tokens=0,
            duration_ms=duration_ms,
            status="cancelled",
            steps=output.steps.steps,
        )
        _log(plan, "", conversation_id, "cancelled", None, duration_ms, output,
             channel="workbench", message_id=assistant_id, turns=turns)
        raise
    except Exception as error:
        message = error.message if isinstance(error, AppError) else redact(str(error))
        output.steps.fail_open_steps(message)
        duration_ms = int((time.perf_counter() - started) * 1000)
        finish_message(
            assistant_id,
            content=message,
            citations=[],
            prompt_tokens=0,
            completion_tokens=0,
            duration_ms=duration_ms,
            status="failed",
            steps=output.steps.steps,
        )
        _log(plan, "", conversation_id, "failed", message, duration_ms, output,
             channel="workbench", message_id=assistant_id, turns=turns)
        yield {"type": "error", "message": message}
