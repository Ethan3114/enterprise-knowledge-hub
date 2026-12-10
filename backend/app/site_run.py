"""三个窗口的对话不走模型。

老师页面上的对话框如果直接提问，也按资料柜回答，避免没配模型时答不出来，
也避免模型自己挑一本更严的。
"""

import time
from collections.abc import Iterator

from .errors import AppError
from .site_catalog import build_log, check_expense, lookup
from .site_seed import SITE_APP_IDS
from .store import finish_message, insert_message, touch_conversation


def is_site_app(app_id: str) -> bool:
    return app_id in SITE_APP_IDS


def reply_text(app_id: str, question: str) -> tuple[str, list[dict]]:
    text = (question or "").strip()
    if app_id == "code-lookup":
        result = lookup(text)
        return result["answer"], _citations(result["hits"])
    if app_id == "site-log":
        result = build_log({"work": text, "quality": text})
        return result["draft"], _citations(result["hits"])
    if app_id == "expense-check":
        invoice = "没有发票" if "没有发票" in text or "没票" in text else "增值税普通发票"
        result = check_expense({
            "kind": "招待" if "招待" in text else "其他",
            "invoice": invoice,
            "amount": "",
            "buyerFilled": "普票" in text or "普通发票" in text,
            "taxIdFilled": "税号" in text and "没" not in text,
        })
        lines = [
            f"结论：{result['verdict']}",
            result["summary"],
            "还缺：" + ("、".join(result["missing"]) if result["missing"] else "没有"),
            result["conflictNote"],
            "",
        ]
        for book in result["books"]:
            lines.append(f"{book['name']}（{book['number']}，{book['year']}）")
            lines.append(book["excerpt"])
            lines.append("")
        return "\n".join(lines).strip(), _citations(result["books"])
    raise AppError("这个窗口不在这一阶段", 404)


def _citations(hits: list[dict]) -> list[dict]:
    return [
        {
            "documentName": hit["name"],
            "location": f"{hit['number']} · {hit['year']} · {hit['status']}",
            "content": hit["excerpt"],
            "knowledgeBaseName": hit["shelfLabel"],
        }
        for hit in hits
    ]


def iter_site_conversation_turn(app: dict, conversation: dict, question: str) -> Iterator[dict]:
    """和普通应用一样把问答存下来，只是文字来自资料柜。"""
    started = time.perf_counter()
    answer, citations = reply_text(app["id"], question)
    conversation_id = conversation["id"]
    stored = (question or "").strip() or "（空）"
    user_message_id = insert_message(conversation_id, "user", stored)
    title = conversation["title"]
    if title == "新对话":
        title = stored.splitlines()[0][:24]
    touch_conversation(conversation_id, title, [], "")
    assistant_id = insert_message(conversation_id, "assistant", "", "building")
    steps = [{"id": "catalog", "name": "翻资料柜", "status": "done", "detail": f"对照 {len(citations)} 本"}]
    try:
        yield {"type": "route", "mode": "manual", "knowledgeBaseIds": [], "appId": app["id"]}
        yield {"type": "step", "id": "catalog", "name": "翻资料柜", "status": "running"}
        yield {"type": "step", "id": "catalog", "name": "翻资料柜", "status": "done", "detail": steps[0]["detail"]}
        yield {"type": "citations", "items": citations}
        # 按句送出，页面能逐段出现，又不必一个字一个请求。
        for piece in _pieces(answer):
            yield {"type": "token", "text": piece}
        duration_ms = int((time.perf_counter() - started) * 1000)
        finish_message(
            assistant_id,
            content=answer,
            citations=citations,
            prompt_tokens=0,
            completion_tokens=0,
            duration_ms=duration_ms,
            status="success",
            steps=steps,
        )
        yield {
            "type": "done",
            "messageId": assistant_id,
            "userMessageId": user_message_id,
            "promptTokens": 0,
            "completionTokens": 0,
            "durationMs": duration_ms,
        }
    except Exception:
        finish_message(
            assistant_id,
            content="没有答成",
            citations=[],
            prompt_tokens=0,
            completion_tokens=0,
            duration_ms=int((time.perf_counter() - started) * 1000),
            status="failed",
            steps=steps,
        )
        raise


def _pieces(text: str) -> list[str]:
    if not text:
        return ["（没有写下内容）"]
    size = 80
    return [text[index:index + size] for index in range(0, len(text), size)]

