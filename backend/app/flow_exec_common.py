"""流程执行器各节点共用的东西：运行上下文、节点结果、调用模型、把回复逐段发出去。"""

import threading
from collections.abc import Iterator
from dataclasses import dataclass, field

from langchain_core.messages import HumanMessage, SystemMessage

from . import clients, guardrails
from .app_engine import TurnPlan
from .dialogue import _bundle
from .flow_vars import VariablePool

CLIP = 300
STREAM_CHUNK = 8
# 并行分支会在不同线程里同时改 state（用量、引用、检索次数），改之前要拿这把锁。
STATE_LOCK = threading.RLock()


def clip(text: str, limit: int = CLIP) -> str:
    text = text.strip()
    return text if len(text) <= limit else text[:limit] + "…"


@dataclass
class NodeResult:
    """一个节点跑完的结果：产出的变量、走哪个出口、给人看的一句话和输出摘要。"""

    outputs: dict[str, object] = field(default_factory=dict)
    handle: str = "out"
    detail: str = ""
    output: str = ""
    inputs: dict[str, object] = field(default_factory=dict)


@dataclass
class ExecContext:
    """一次运行里所有节点共享的东西。state 是会存库的纯 JSON，其余是运行时才有的对象。"""

    plan: TurnPlan
    state: dict
    pool: VariablePool
    # 调试：需要确认的工具不真正执行；auto：没有人在场（评测），表单和选择自动作答。
    debug: bool = False
    auto: bool = False
    # 并行分支里不发「正在写」的预览：几个分支同时写，页面上会混成一团。
    quiet: bool = False

    @property
    def flow(self) -> dict:
        return self.state["flow"]

    @property
    def user(self):
        return self.plan.user


def add_usage(ctx: ExecContext, usage_box: dict) -> None:
    with STATE_LOCK:
        for key in ("input_tokens", "output_tokens"):
            ctx.state["usage"][key] = int(ctx.state["usage"].get(key) or 0) + int(usage_box.get(key) or 0)


def stream_messages(ctx: ExecContext, model_id: str | None, messages: list, *,
                    temperature: float | None, max_tokens: int | None, preview_node: str | None = None,
                    top_p: float | None = None, presence_penalty: float | None = None,
                    frequency_penalty: float | None = None, stop: list[str] | None = None,
                    response_format: dict | None = None, extra_body: dict | None = None,
                    extra_headers: dict | None = None, stream: bool = True) -> Iterator[dict]:
    """按已经排好的消息调用模型。返回 (完整文字, 用量)。只把真正设置了的参数传给服务商。"""
    provider, model = _bundle(model_id, "llm", "对话")
    security = ((ctx.state.get("settings") or {}).get("security") or {})
    show = bool(preview_node) and not ctx.auto and not ctx.quiet and not security.get("sensitiveWords")
    box: dict = {}
    pieces: list[str] = []
    options = {"temperature": temperature, "max_tokens": max_tokens}
    if top_p is not None:
        options["top_p"] = top_p
    if presence_penalty is not None:
        options["presence_penalty"] = presence_penalty
    if frequency_penalty is not None:
        options["frequency_penalty"] = frequency_penalty
    if stop:
        options["stop"] = stop
    if response_format:
        options["response_format"] = response_format
    if extra_body:
        options["extra_body"] = extra_body
    if extra_headers:
        options["extra_headers"] = extra_headers
    if stream is False:
        options["stream"] = False
    for piece in clients.stream_answer(provider, model, messages, box, **options):
        if show:
            yield {"type": "preview", "nodeId": preview_node, "text": piece, **({"reset": True} if not pieces else {})}
        pieces.append(piece)
    add_usage(ctx, box)
    return "".join(pieces).strip(), box


def no_thinking_extra(provider: dict, model: dict) -> dict | None:
    """模型规则支持 thinking 开关时，在短输出/结构化/工具调用场景关闭思考，避免思考占满预算或中断工具轮次。"""
    from .model_params import rules_for

    names = {rule["name"] for rule in rules_for(provider["kind"], model["model_id"])["rules"]}
    if "thinking" in names:
        return {"thinking": {"type": "disabled"}}
    return None


def stream_model(ctx: ExecContext, model_id: str | None, system: str, prompt: str, *,
                 temperature: float, max_tokens: int | None, history: list[dict] | None = None,
                 preview_node: str | None = None, response_format: dict | None = None,
                 extra_body: dict | None = None, disable_thinking: bool = False) -> Iterator[dict]:
    """调一次模型。边生成边发 preview 事件（只给「AI 对话」节点用，让访客看到文字一个个出来），
    生成结束时返回完整文字（用 `text = yield from stream_model(...)` 接收）。

    preview 事件只是「正在写的草稿」，不进最终回答，也不落库：最终回答仍然由「指定回复」节点决定。
    配置了敏感词、或没有人在场的运行（评测）不发预览：敏感词要整段替换后才能给人看。
    """
    provider, model = _bundle(model_id, "llm", "对话")
    messages: list = [SystemMessage(content=system)] if system.strip() else []
    for item in history or []:
        messages.append(HumanMessage(content=item["content"]) if item["role"] == "user" else _assistant(item["content"]))
    messages.append(HumanMessage(content=prompt))
    show = bool(preview_node) and not ctx.auto and not ctx.quiet and not ctx.state["settings"]["security"]["sensitiveWords"]
    merged_extra = dict(extra_body or {})
    if disable_thinking:
        merged_extra.update(no_thinking_extra(provider, model) or {})
    box: dict = {}
    pieces: list[str] = []
    options: dict = {"temperature": temperature, "max_tokens": max_tokens}
    if response_format:
        options["response_format"] = response_format
    if merged_extra:
        options["extra_body"] = merged_extra
    for piece in clients.stream_answer(provider, model, messages, box, **options):
        if show:
            # reset：这是这个节点的第一段文字（重试时也会重新开始），页面据此清掉上一份草稿。
            yield {"type": "preview", "nodeId": preview_node, "text": piece, **({"reset": True} if not pieces else {})}
        pieces.append(piece)
    add_usage(ctx, box)
    return "".join(pieces).strip()


def call_model(ctx: ExecContext, model_id: str | None, system: str, prompt: str, *,
               temperature: float, max_tokens: int | None, history: list[dict] | None = None,
               response_format: dict | None = None, extra_body: dict | None = None,
               disable_thinking: bool = False) -> str:
    """调一次模型，返回完整文字（不发预览）。问题分类、信息提取、问题优化走这里。"""
    generator = stream_model(
        ctx, model_id, system, prompt, temperature=temperature, max_tokens=max_tokens, history=history,
        response_format=response_format, extra_body=extra_body, disable_thinking=disable_thinking,
    )
    try:
        while True:
            next(generator)
    except StopIteration as done:
        return done.value


def _assistant(content: str):
    from langchain_core.messages import AIMessage

    return AIMessage(content=content)


def speak(ctx: ExecContext, text: str) -> Iterator[dict]:
    """把一段回复发给用户，并记进最终回答。配置了敏感词时先替换再发。"""
    words = ctx.state["settings"]["security"]["sensitiveWords"]
    if words:
        text, count = guardrails.mask(words, text)
        ctx.state["masked"] = ctx.state.get("masked", 0) + count
    pieces: list[str] = ctx.state["pieces"]
    if pieces and text.strip():
        pieces.append("\n\n")
        yield {"type": "token", "text": "\n\n"}
    for index in range(0, len(text), STREAM_CHUNK):
        part = text[index : index + STREAM_CHUNK]
        pieces.append(part)
        yield {"type": "token", "text": part}
