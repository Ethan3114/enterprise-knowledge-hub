"""本地「假模型」服务：只给 e2e 测试和自测演示用，不是真实 AI。

它实现 OpenAI 兼容的 /v1/chat/completions（支持流式和工具调用），靠关键词决定下一步：
  - 提到订单号 + 工单 / 售后  → 要求调用 ticket_create
  - 提到订单号               → 要求调用 order_query
  - 提到人工 / 投诉           → 要求调用 handoff
  - 上一条是工具结果          → 用结果拼一句回答
  - 其他                     → 一句固定回复
这样 Agent 的「规划 → 调工具 → 确认 → 回答」整条链路不需要联网也能完整演示。
"""

import json
import re
import time

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse

app = FastAPI()

ORDER_PATTERN = re.compile(r"SO\d{8}")


def _text(content) -> str:
    """消息内容可能是字符串，也可能是「文字 + 图片」的列表，统一取出文字。"""
    if isinstance(content, list):
        return " ".join(str(part.get("text", "")) for part in content if isinstance(part, dict))
    return str(content or "")


def _describe_tool_result(text: str) -> str:
    """工具返回的是 JSON 时，拼成「键：值，键：值」的一句话；否则原样截取。"""
    try:
        data = json.loads(text)
    except ValueError:
        return f"我查到的结果是：{text[:140]}"
    if isinstance(data, dict):
        return "我查到的结果：" + "，".join(f"{key}：{value}" for key, value in data.items() if value not in ("", None))
    return f"我查到的结果是：{text[:140]}"


# Markdown 渲染和防 XSS 的演示回答：前半是正常排版，后半是恶意内容（不应该生效）。
MARKDOWN_DEMO = (
    "## 年假怎么算\n\n"
    "**工作满一年** 可休 *5 天* 年假，详见 [公司制度](https://example.com/policy)。\n\n"
    "- 第一项：入职满一年\n- 第二项：满十年休 10 天\n\n"
    "| 工龄 | 年假 |\n| --- | --- |\n| 1-9 年 | 5 天 |\n| 10 年以上 | 10 天 |\n\n"
    "```\nprint('hello')\n```\n\n"
    "下面是恶意内容：\n\n"
    "<img src=x onerror=\"window.__xss=1\">\n\n"
    "<script>window.__xss=2</script>\n\n"
    "[点我领奖](javascript:window.__xss=3)\n\n"
    "![追踪像素](https://evil.example/pixel.png)\n"
)


def _flow_reply(text: str) -> str | None:
    """Chat Flow 节点的提示词里带有记号，按记号给出像样的演示结果；不是流程的请求返回 None。"""
    if "【分类】可选类别：" in text:
        labels = text.split("【分类】可选类别：")[1].splitlines()[0].split("|")
        return labels[0]
    if "【提取】需要的项：" in text:
        keys = text.split("【提取】需要的项：")[1].splitlines()[0].split("|")
        return json.dumps({key: f"演示{key}" for key in keys}, ensure_ascii=False)
    if "请输出风险清单" in text:
        if "无风险合同" in text:
            return "整体风险较低：条款对等，未发现明显风险点。"
        return "高风险：第 5 条付款条款为「先款后货」且无违约金上限，对我方明显不利；建议改为分期付款并约定违约金上限。"
    if "请给出分章节的报告大纲" in text:
        note = text.split("修改意见（可能为空）：", 1)[-1].split("\n\n请给出", 1)[0].strip()
        extra = f"\n四、补充章节（按你的意见：{note[:30]}）" if note else ""
        return "报告大纲：\n一、行业背景\n二、竞争格局\n三、趋势判断" + extra
    if "请按大纲写出完整的报告正文" in text:
        return "【演示正文】一、行业背景：储能需求快速增长。二、竞争格局：头部企业集中度提升。三、趋势判断：成本下降带动应用扩大。"
    return None


def _decide(messages: list[dict], tools: list[str]) -> tuple[str, dict | str]:
    """返回 ("tool", {name, args}) 或 ("text", 回答)。"""
    last = next((item for item in reversed(messages) if item.get("role") in ("user", "tool")), None)
    if last is None:
        return "text", "你好，我是演示用的假模型。"
    text = _text(last.get("content"))
    if "【期望要点】" in text:
        # 评测里「模型裁判」的请求：固定给 4 分，只用来演示打分流程
        return "text", '{"score": 4, "reason": "演示裁判：回答基本覆盖了期望要点（假模型，不是真实打分）"}'
    if "【Markdown演示】" in text:
        return "text", MARKDOWN_DEMO
    flow_reply = _flow_reply(text)
    if flow_reply is not None:
        return "text", flow_reply
    if last["role"] == "tool":
        return "text", f"【演示回答】{_describe_tool_result(text)}"
    order = ORDER_PATTERN.search(text)
    if order and ("工单" in text or "售后" in text) and "ticket_create" in tools:
        return "tool", {"name": "ticket_create", "args": {"order_no": order.group(), "issue_type": "物流延迟", "description": text[:60]}}
    if order and "order_query" in tools:
        return "tool", {"name": "order_query", "args": {"order_no": order.group()}}
    if ("人工" in text or "投诉" in text) and "handoff" in tools:
        return "tool", {"name": "handoff", "args": {"reason": "客户要求人工处理：" + text[:30]}}
    return "text", f"【演示回答】收到：{text[:60]}。我是演示用的假模型，不是真实 AI。"


def _chunk(delta: dict, finish: str | None = None, usage: dict | None = None) -> str:
    body = {"id": "mock", "object": "chat.completion.chunk", "created": 0, "model": "mock",
            "choices": [{"index": 0, "delta": delta, "finish_reason": finish}] if delta or finish else []}
    if usage:
        body["usage"] = usage
    return f"data: {json.dumps(body, ensure_ascii=False)}\n\n"


USAGE = {"prompt_tokens": 12, "completion_tokens": 20, "total_tokens": 32}


@app.post("/v1/chat/completions")
async def chat(request: Request):
    body = await request.json()
    tools = [item["function"]["name"] for item in body.get("tools") or []]
    kind, value = _decide(body["messages"], tools)
    stream = bool(body.get("stream"))
    call_id = f"call_{int(time.time() * 1000) % 1000000}"

    if not stream:
        message = {"role": "assistant", "content": value if kind == "text" else None}
        if kind == "tool":
            message["tool_calls"] = [{"id": call_id, "type": "function",
                                      "function": {"name": value["name"], "arguments": json.dumps(value["args"], ensure_ascii=False)}}]
        return JSONResponse({"id": "mock", "object": "chat.completion", "created": 0, "model": "mock",
                             "choices": [{"index": 0, "message": message, "finish_reason": "stop" if kind == "text" else "tool_calls"}],
                             "usage": USAGE})

    def generate():
        if kind == "text":
            for index in range(0, len(value), 6):
                yield _chunk({"content": value[index : index + 6]})
                time.sleep(0.02)
            yield _chunk({}, "stop")
        else:
            arguments = json.dumps(value["args"], ensure_ascii=False)
            yield _chunk({"role": "assistant", "content": "好的，我来处理。"})
            yield _chunk({"tool_calls": [{"index": 0, "id": call_id, "type": "function", "function": {"name": value["name"], "arguments": ""}}]})
            half = len(arguments) // 2
            for piece in (arguments[:half], arguments[half:]):
                yield _chunk({"tool_calls": [{"index": 0, "function": {"arguments": piece}}]})
            yield _chunk({}, "tool_calls")
        yield _chunk({}, usage=USAGE)
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")


@app.post("/v1/embeddings")
async def embeddings(request: Request):
    """假的向量服务：任何文字都返回同一个向量，所以知识库里的片段永远「命中」（只用来跑通引用流程）。"""
    body = await request.json()
    texts = body["input"] if isinstance(body["input"], list) else [body["input"]]
    return {"object": "list", "model": "mock-embedding",
            "data": [{"object": "embedding", "index": index, "embedding": [1.0, 0.0]} for index in range(len(texts))],
            "usage": {"prompt_tokens": 1, "total_tokens": 1}}


@app.get("/demo/weather/{city}")
def weather(city: str, units: str = "c"):
    """模拟的第三方天气接口：给「HTTP 工具」的 e2e 测试调用。"""
    return {"city": city, "temperature": 21, "units": units, "condition": "晴"}
