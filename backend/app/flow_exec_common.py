"""流程执行器各节点共用的东西：运行上下文、节点结果、调用模型、把回复逐段发出去。"""

from collections.abc import Iterator
from dataclasses import dataclass, field

from langchain_core.messages import HumanMessage, SystemMessage

from . import clients, guardrails
from .app_engine import TurnPlan
from .dialogue import _bundle
from .flow_vars import VariablePool

CLIP = 300
STREAM_CHUNK = 8


def clip(text: str, limit: int = CLIP) -> str:
    text = text.strip()
    return text if len(text) <= limit else text[:limit] + "…"


@dataclass
class NodeResult:
    """一个节点跑完的结果：产出的变量、走哪个出口、给人看的一句话和输出摘要。"""

    outputs: dict[str, str] = field(default_factory=dict)
    handle: str = "out"
    detail: str = ""
    output: str = ""


@dataclass
class ExecContext:
    """一次运行里所有节点共享的东西。state 是会存库的纯 JSON，其余是运行时才有的对象。"""

    plan: TurnPlan
    state: dict
    pool: VariablePool
    # 调试：需要确认的工具不真正执行；auto：没有人在场（评测），表单和选择自动作答。
    debug: bool = False
    auto: bool = False

    @property
    def flow(self) -> dict:
        return self.state["flow"]

    @property
    def user(self):
        return self.plan.user


def add_usage(ctx: ExecContext, usage_box: dict) -> None:
    for key in ("input_tokens", "output_tokens"):
        ctx.state["usage"][key] = int(ctx.state["usage"].get(key) or 0) + int(usage_box.get(key) or 0)


def call_model(ctx: ExecContext, model_id: str | None, system: str, prompt: str, *,
               temperature: float, max_tokens: int | None, history: list[dict] | None = None) -> str:
    """调一次模型，返回完整文字。AI 对话、问题分类、信息提取都走这里。"""
    provider, model = _bundle(model_id, "llm", "对话")
    messages: list = [SystemMessage(content=system)] if system.strip() else []
    for item in history or []:
        messages.append(HumanMessage(content=item["content"]) if item["role"] == "user" else _assistant(item["content"]))
    messages.append(HumanMessage(content=prompt))
    box: dict = {}
    text = "".join(clients.stream_answer(provider, model, messages, box, temperature=temperature, max_tokens=max_tokens))
    add_usage(ctx, box)
    return text.strip()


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
