"""循环、并行、汇合三类「流程控制」节点的执行。

  - 循环（run_loop）：第一次进来先把「要处理的内容」拆成一项一项（split_items），之后每次进来（循环体最后一个节点
    连回来）先收集上一项的结果，再决定走「循环体」处理下一项，还是走「完成后」。进度存在 state["loops"][节点编号]，
    是纯 JSON，所以循环体里停下来等用户（表单、选择、确认）也没问题，回来接着跑；
  - 并行（run_parallel）：只是个「发令枪」，真正同时跑几个分支的是 flow_parallel.run_region；
  - 汇合（run_join）：并行的每个分支都跑完后才轮到它，把各分支的结果按模板拼成「汇总」。
"""

import json
import re
from collections.abc import Iterator

from .errors import AppError
from .flow_exec_common import ExecContext, NodeResult, clip
from .flow_nodes import LOOP_BODY_HANDLE, LOOP_DONE_HANDLE, LOOP_MAX_ITEMS

# 每一项收集到的结果之间的分隔线（汇总成「结果」时用）。
RESULT_SEPARATOR = "\n\n---\n\n"
# 循环、并行里单个节点最多跑多少步（整条流程的总步数上限，防止循环体写错变成死循环）。
MAX_FLOW_STEPS = 400
# 汇合把各支结果代进模板之后，交给下一段之前的总长度。模板格子本身最长 8000，代进去可以更长，这里卡住。
JOIN_OUTPUT_MAX = 12000
JOIN_CLIP_NOTE = "\n…（汇总过长，已截断）"


def _file_items(text: str, names: list[str]) -> list[dict]:
    """上传的多个文件被拼成「【文件名】\\n正文」一段接一段。这里按真实的文件名一个个找回来，
    不用「【…】」这种格式去猜：合同正文里常有「【甲方】」之类的小标题，猜会切错。"""
    marks: list[tuple[int, int, str]] = []
    cursor = 0
    for name in names:
        marker = f"【{name}】\n"
        index = text.find(marker, cursor)
        while index > 0 and text[index - 1] != "\n":
            index = text.find(marker, index + 1)
        if index < 0:
            return []
        marks.append((index, index + len(marker), name))
        cursor = index + len(marker)
    items = []
    for number, (_start, body_start, name) in enumerate(marks):
        end = marks[number + 1][0] if number + 1 < len(marks) else len(text)
        body = text[body_start:end].strip()
        if body:
            items.append({"name": name, "text": body})
    return items


def split_items(text: str, split: str, separator: str, file_names: list[str]) -> list[dict]:
    """把「要处理的内容」拆成 [{name, text}]：name 是给人看的名字（文件名或「第 N 项」）。空内容拆出 0 项。"""
    text = (text or "").strip()
    if not text:
        return []
    if split == "files":
        items = _file_items(text, file_names)
        if items:
            return items
        return [{"name": "全文", "text": text}]
    if split == "json":
        try:
            data = json.loads(text)
        except ValueError as error:
            raise AppError("要处理的内容不是合法的 JSON 数组（应形如 [\"第一项\", \"第二项\"]）") from error
        if not isinstance(data, list):
            raise AppError("要处理的内容不是 JSON 数组（应形如 [\"第一项\", \"第二项\"]）")
        parts = [item if isinstance(item, str) else json.dumps(item, ensure_ascii=False) for item in data]
    elif split == "lines":
        parts = text.splitlines()
    elif split == "blocks":
        parts = re.split(r"\n\s*\n", text)
    else:
        if not separator:
            raise AppError("拆分方式选了「自定义分隔符」，但没有填分隔符")
        parts = text.split(separator)
    cleaned = [part.strip() for part in parts if part and part.strip()]
    return [{"name": f"第 {number} 项", "text": part} for number, part in enumerate(cleaned, 1)]


def run_loop(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """第一次进来拆分；以后每次进来先收集上一项；然后处理下一项或收尾。"""
    config = node["config"]
    loops = ctx.state.setdefault("loops", {})
    progress = loops.get(node["id"])
    if progress is None:
        items = split_items(ctx.pool.render(config["source"]), config["split"], config["separator"], ctx.state["attachmentNames"])
        limit = min(config["maxItems"], LOOP_MAX_ITEMS)
        if len(items) > limit:
            raise AppError(f"要处理的内容有 {len(items)} 项，超过了「{node['title']}」设置的上限 {limit} 项。请减少内容，或在节点设置里调大上限（最多 {LOOP_MAX_ITEMS} 项）")
        progress = {"items": items, "index": 0, "results": []}
        loops[node["id"]] = progress
    else:
        collected = ctx.pool.render(config["collect"]).strip()
        if collected:
            progress["results"].append(collected)
        progress["index"] += 1
    items, index = progress["items"], progress["index"]
    total = len(items)
    if index >= total:
        loops.pop(node["id"], None)
        result = RESULT_SEPARATOR.join(progress["results"])
        outputs = {"当前项": "", "当前项名称": "", "序号": str(total), "总数": str(total), "结果": result, "已处理数": str(total)}
        detail = f"全部处理完：共 {total} 项" if total else "没有要处理的内容，直接进入「完成后」"
        return NodeResult(outputs, LOOP_DONE_HANDLE, detail=detail, output=clip(result) or detail)
    item = items[index]
    outputs = {
        "当前项": item["text"], "当前项名称": item["name"], "序号": str(index + 1), "总数": str(total),
        "结果": "", "已处理数": str(index),
    }
    return NodeResult(outputs, LOOP_BODY_HANDLE, detail=f"第 {index + 1}/{total} 项：{clip(item['name'], 40)}", output=clip(item["text"]))
    yield


def run_parallel(ctx: ExecContext, node: dict) -> Iterator[dict]:
    count = len(node["config"]["branches"])
    return NodeResult({}, detail=f"同时开跑 {count} 个分支")
    yield


def cap_join_text(text: str) -> tuple[str, bool]:
    """五支拼完再往下走之前收口：太长就截断，避免下一段把整段送进模型。"""
    if len(text) <= JOIN_OUTPUT_MAX:
        return text, False
    room = max(0, JOIN_OUTPUT_MAX - len(JOIN_CLIP_NOTE))
    return text[:room] + JOIN_CLIP_NOTE, True


def run_join(ctx: ExecContext, node: dict) -> Iterator[dict]:
    rendered = ctx.pool.render(node["config"]["template"]).strip()
    text, clipped = cap_join_text(rendered)
    detail = f"汇总 {len(text)} 字" + ("（过长已截断）" if clipped else "")
    return NodeResult({"汇总": text}, detail=detail, output=clip(text))
    yield
