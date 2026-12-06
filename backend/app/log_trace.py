"""把一次问答整理成日志里的「结果」和「执行明细」。

结果（outcome）：
  ok      正常回答
  nohit   绑定了知识库却没检索到资料（知识缺口的线索）
  failed  出错或被中断
  handoff 转人工（Agent 调用了「转人工」，或没找到资料时按配置转人工）
"""

import json

MAX_ANSWER = 4000


def outcome_of(status: str, has_knowledge_base: bool, citation_count: int) -> str:
    if status != "success":
        return "failed"
    if has_knowledge_base and citation_count == 0:
        return "nohit"
    return "ok"


def build_trace(steps: list[dict], citations: list[dict], usage: dict, answer: str, error: str | None) -> str:
    """执行明细：每一步的名称和耗时、命中的资料和分数、token、最终答案。存成 JSON 文本。"""
    payload = {
        "steps": steps,
        "citations": [
            {
                "documentName": item.get("documentName", ""),
                "location": item.get("location", ""),
                "semanticScore": item.get("semanticScore"),
                "rerankScore": item.get("rerankScore"),
            }
            for item in citations
        ],
        "usage": {
            "inputTokens": int(usage.get("input_tokens") or 0),
            "outputTokens": int(usage.get("output_tokens") or 0),
        },
        "answer": answer[:MAX_ANSWER],
        "error": error,
    }
    return json.dumps(payload, ensure_ascii=False)
