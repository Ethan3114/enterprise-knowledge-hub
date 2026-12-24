"""评测打分：规则指标 + 模型裁判。这个文件不碰数据库，输入一次回答的结果，输出每条断言过没过、裁判给几分。

一道题「通过」要同时满足：
  1. 所有规则断言都通过；
  2. 如果请了裁判，裁判给分 ≥ JUDGE_PASS_SCORE（满分 5 分）。裁判出错（比如模型连不上）不算这道题失败，
     只是这道题没有模型分，报告里会写明原因。
"""

import json
import re
from dataclasses import dataclass, field

from langchain_core.messages import HumanMessage, SystemMessage

from . import clients
from .eval_store import ASSERTION_TYPES

JUDGE_PASS_SCORE = 3
MAX_JUDGE_ANSWER = 3000


@dataclass
class CaseRun:
    """一道题跑完后收集到的东西。"""

    answer: str = ""
    citations: list[dict] = field(default_factory=list)
    tools: list[str] = field(default_factory=list)
    visited_nodes: list[str] = field(default_factory=list)
    branch_decisions: dict[str, str] = field(default_factory=dict)
    handoff: bool = False
    error: str = ""
    duration_ms: int = 0
    prompt_tokens: int = 0
    completion_tokens: int = 0

    @property
    def tokens(self) -> int:
        return self.prompt_tokens + self.completion_tokens


def _label(kind: str, value: str) -> str:
    return f"{ASSERTION_TYPES[kind]}「{value}」" if value else ASSERTION_TYPES[kind]


def check_rules(assertions: list[dict], run: CaseRun) -> list[dict]:
    """逐条检查规则断言，返回 [{type, value, label, passed, detail}]。"""
    results = []
    answer = run.answer
    lowered = answer.lower()
    for item in assertions:
        kind, value = item["type"], item.get("value", "")
        if kind == "contains":
            passed = value.lower() in lowered
            detail = "回答里有这个词" if passed else "回答里没有找到这个词"
        elif kind == "not_contains":
            passed = value.lower() not in lowered
            detail = "回答里没有出现" if passed else "回答里出现了不该出现的内容"
        elif kind == "has_citation":
            passed = bool(run.citations)
            detail = f"引用了 {len(run.citations)} 条资料" if passed else "回答没有引用任何资料"
        elif kind == "source_hit":
            hit = [c for c in run.citations if value.lower() in (c.get("documentName") or "").lower()]
            passed = bool(hit)
            names = "、".join(sorted({c.get("documentName", "") for c in run.citations})) or "没有引用"
            detail = "命中了期望的来源" if passed else f"实际引用：{names}"
        elif kind == "tool_called":
            passed = value in run.tools
            detail = "调用了这个工具" if passed else f"实际调用：{'、'.join(run.tools) or '没有调用任何工具'}"
        elif kind == "handoff":
            passed = run.handoff
            detail = "触发了转人工" if passed else "没有触发转人工"
        elif kind == "no_handoff":
            passed = not run.handoff
            detail = "没有转人工" if passed else "不该转人工却转了"
        elif kind == "must_visit":
            passed = value in run.visited_nodes
            actual = " → ".join(run.visited_nodes) or "（无）"
            detail = f"经过了节点 {value}" if passed else f"未经过期望节点 {value}，实际路径：{actual}"
        elif kind == "forbid_visit":
            passed = value not in run.visited_nodes
            actual = " → ".join(run.visited_nodes) or "（无）"
            detail = f"未经过禁止节点 {value}" if passed else f"误经过禁止节点 {value}，实际路径：{actual}"
        elif kind == "visit_order":
            expected = [part.strip() for part in value.split(",") if part.strip()]
            pos = -1
            passed = True
            for target in expected:
                try:
                    nxt = run.visited_nodes.index(target, pos + 1)
                except ValueError:
                    passed = False
                    break
                pos = nxt
            actual = " → ".join(run.visited_nodes) or "（无）"
            detail = "执行顺序符合预期" if passed else f"期望顺序：{' → '.join(expected)}，实际路径：{actual}"
        elif kind == "branch_taken":
            node_id, sep, expected_handle = value.partition("=")
            node_id, expected_handle = node_id.strip(), expected_handle.strip()
            actual_handle = run.branch_decisions.get(node_id)
            passed = bool(sep and actual_handle == expected_handle)
            detail = (
                f"节点 {node_id} 命中出口 {expected_handle}"
                if passed
                else f"节点 {node_id} 期望出口 {expected_handle}，实际出口：{actual_handle or '（未执行）'}"
            )
        else:
            passed = not run.handoff
            detail = "没有转人工" if passed else "不该转人工却转了"
        results.append({"type": kind, "value": value, "label": _label(kind, value), "passed": passed, "detail": detail})
    return results


JUDGE_SYSTEM = (
    "你是严格、公正的评测员，负责给企业知识库助手的回答打分。\n"
    "打分标准（1-5 分整数）：5=完全覆盖期望要点且没有错误；4=基本覆盖，有轻微遗漏；"
    "3=覆盖一半左右或有不严谨之处；2=只有少量相关内容；1=答非所问或与期望相反。\n"
    "只输出一个 JSON，不要任何别的文字，格式：{\"score\": 整数, \"reason\": \"一句话理由\"}"
)


def judge_messages(question: str, expected: str, answer: str, citations: list[dict]) -> list:
    sources = "、".join(sorted({c.get("documentName", "") for c in citations})) or "无"
    text = (
        f"【用户问题】\n{question}\n\n【期望要点】\n{expected}\n\n"
        f"【助手回答】\n{answer[:MAX_JUDGE_ANSWER]}\n\n【回答引用的资料】{sources}"
    )
    return [SystemMessage(content=JUDGE_SYSTEM), HumanMessage(content=text)]


_JSON = re.compile(r"\{.*?\}", re.DOTALL)
_DIGIT = re.compile(r"[1-5]")


def parse_judge(text: str) -> tuple[int | None, str]:
    """从裁判的回复里取出分数和理由。裁判偶尔会多说话或不守格式，所以尽量宽容。"""
    for match in _JSON.finditer(text or ""):
        try:
            payload = json.loads(match.group(0))
        except json.JSONDecodeError:
            continue
        try:
            score = int(round(float(payload.get("score"))))
        except (TypeError, ValueError):
            continue
        if 1 <= score <= 5:
            return score, str(payload.get("reason") or "").strip()[:300]
    found = _DIGIT.search(text or "")
    if found and ("分" in text or "score" in text.lower()):
        return int(found.group(0)), (text or "").strip()[:300]
    return None, ""


def run_judge(provider, model, question: str, expected: str, run: CaseRun) -> dict:
    """请模型当裁判。返回 {score, reason, passed, error?, tokens}；出错时 score 为 None。"""
    usage: dict = {}
    try:
        reply = clients.invoke_text(
            provider, model, judge_messages(question, expected, run.answer, run.citations), usage_box=usage
        )
    except Exception as error:  # noqa: BLE001 - 裁判出什么错都不能让整次评测中断
        from .errors import redact

        return {"score": None, "reason": "", "passed": None, "error": redact(str(error)), "tokens": 0}
    tokens = int(usage.get("input_tokens") or 0) + int(usage.get("output_tokens") or 0)
    score, reason = parse_judge(reply)
    if score is None:
        return {"score": None, "reason": "", "passed": None, "error": "裁判没有给出有效的分数", "tokens": tokens}
    return {"score": score, "reason": reason, "passed": score >= JUDGE_PASS_SCORE, "error": "", "tokens": tokens}


def case_passed(checks: list[dict], judge: dict | None, run: CaseRun) -> bool:
    if run.error:
        return False
    if not all(item["passed"] for item in checks):
        return False
    return judge is None or judge.get("passed") is not False
