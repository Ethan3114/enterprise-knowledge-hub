"""循环节点的执行。

第一次进来先把「要处理的内容」拆成一项一项（split_items），之后每次进来（循环体最后一个节点
连回来）先收集上一项的结果，再决定走「循环体」处理下一项，还是走「完成后」。进度存在 state["loops"][节点编号]，
是纯 JSON，所以循环体里停下来等用户（表单、选择、确认）也没问题，回来接着跑。

几条线从同一个节点拉出去时，引擎会把它们都放进待办，并先跑离开始更近的节点。后面的拼接节点因此等两边都结束。
"""

import json
import re
from collections.abc import Iterator

from .errors import AppError
from .flow_exec_common import ExecContext, NodeResult, clip
from .flow_nodes import LOOP_BODY_HANDLE, LOOP_DONE_HANDLE, LOOP_MAX_ITEMS
from .flow_vars import compare

# 每一项收集到的结果之间的分隔线（汇总成「结果」时用）。
RESULT_SEPARATOR = "\n\n---\n\n"
# 整条流程的总步数上限，防止循环体写错变成死循环。
MAX_FLOW_STEPS = 400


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


def _add_number(base: str, delta: str) -> str:
    try:
        a = float(base or "0")
        b = float(delta or "1")
    except ValueError as error:
        raise AppError(f"循环变量数值累加失败：「{base}」+「{delta}」不是数字") from error
    total = a + b
    return str(int(total)) if total.is_integer() else str(total)


def _break_matched(ctx: ExecContext, config: dict) -> bool:
    rules = config.get("breakConditions") or []
    if not rules:
        return False
    checks = [compare(ctx.pool.render(rule["left"]), rule["op"], ctx.pool.render(rule["right"])) for rule in rules]
    return any(checks) if config.get("breakMatch") == "any" else all(checks)


def _run_condition_loop(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """条件循环：初始化变量，每轮执行循环体后更新变量，满足终止条件或达到最大次数后从「完成后」退出。"""
    config = node["config"]
    loops = ctx.state.setdefault("loops", {})
    progress = loops.get(node["id"])
    limit = min(int(config.get("maxIterations") or 10), LOOP_MAX_ITEMS)
    var_defs = config.get("variables") or []
    if progress is None:
        variables = {item["key"]: ctx.pool.render(item.get("initialValue", "")) for item in var_defs}
        progress = {"mode": "condition", "iterations": 0, "vars": variables}
        loops[node["id"]] = progress
        outputs = {"执行次数": "0", "轮次": "0", **variables}
        ctx.pool.set(node["id"], outputs)
        if _break_matched(ctx, config):
            loops.pop(node["id"], None)
            return NodeResult(outputs, LOOP_DONE_HANDLE, detail="初始即满足终止条件，执行 0 次", output=json.dumps(outputs, ensure_ascii=False))
    else:
        variables = dict(progress["vars"])
        for item in var_defs:
            key = item["key"]
            if item.get("updateMode") == "inc":
                step = ctx.pool.render(item.get("updateValue") or "1").strip() or "1"
                variables[key] = _add_number(variables.get(key, "0"), step)
            else:
                raw_expr = item.get("updateValue") or ""
                if raw_expr != "":
                    variables[key] = ctx.pool.render(raw_expr)
        progress["vars"] = variables
        progress["iterations"] = int(progress["iterations"]) + 1
        done_count = progress["iterations"]
        outputs = {"执行次数": str(done_count), "轮次": str(done_count), **variables}
        ctx.pool.set(node["id"], outputs)
        if _break_matched(ctx, config):
            loops.pop(node["id"], None)
            return NodeResult(
                outputs, LOOP_DONE_HANDLE,
                detail=f"第 {done_count} 轮满足终止条件，已退出",
                output=clip(json.dumps(outputs, ensure_ascii=False)),
            )
        if done_count >= limit:
            loops.pop(node["id"], None)
            return NodeResult(
                outputs, LOOP_DONE_HANDLE,
                detail=f"达到最大次数 {limit}，已退出",
                output=clip(json.dumps(outputs, ensure_ascii=False)),
            )
    next_round = int(progress["iterations"]) + 1
    outputs = {"执行次数": str(progress["iterations"]), "轮次": str(next_round), **progress["vars"]}
    return NodeResult(outputs, LOOP_BODY_HANDLE, detail=f"第 {next_round}/{limit} 轮", output=clip(json.dumps(outputs, ensure_ascii=False)))
    yield


def run_loop(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """第一次进来拆分；以后每次进来先收集上一项；然后处理下一项或收尾。条件模式走 _run_condition_loop。"""
    config = node["config"]
    if config.get("mode") == "condition":
        return (yield from _run_condition_loop(ctx, node))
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


def run_iteration(ctx: ExecContext, node: dict) -> Iterator[dict]:
    """独立迭代：接收上游 JSON 数组，对每项执行迭代体，按输入顺序收集为 JSON 数组输出。"""
    config = node["config"]
    iterations = ctx.state.setdefault("iterations", {})
    progress = iterations.get(node["id"])
    if progress is None:
        raw = ctx.pool.render(config["source"]).strip()
        if not raw:
            data: list = []
        else:
            try:
                data = json.loads(raw)
            except ValueError as error:
                raise AppError("迭代的输入不是合法的 JSON 数组") from error
            if not isinstance(data, list):
                raise AppError("迭代的输入不是合法的 JSON 数组")
        limit = min(int(config["maxItems"]), LOOP_MAX_ITEMS)
        if len(data) > limit:
            raise AppError(f"输入数组有 {len(data)} 项，超过了「{node['title']}」上限 {limit} 项")
        items = [item if isinstance(item, str) else json.dumps(item, ensure_ascii=False) for item in data]
        progress = {"items": items, "index": 0, "results": []}
        iterations[node["id"]] = progress
    else:
        collected = ctx.pool.render(config["outputVar"])
        progress["results"].append(collected)
        progress["index"] += 1
    items, index = progress["items"], progress["index"]
    total = len(items)
    if index >= total:
        iterations.pop(node["id"], None)
        result_json = json.dumps(progress["results"], ensure_ascii=False)
        outputs = {"当前项": "", "索引": str(total), "总数": str(total), "结果": result_json, "已处理数": str(total)}
        detail = f"迭代完成：共 {total} 项" if total else "输入数组为空，直接进入「完成后」"
        return NodeResult(outputs, LOOP_DONE_HANDLE, detail=detail, output=clip(result_json) or detail)
    outputs = {
        "当前项": items[index], "索引": str(index), "总数": str(total),
        "结果": "[]", "已处理数": str(index),
    }
    return NodeResult(outputs, LOOP_BODY_HANDLE, detail=f"迭代第 {index + 1}/{total} 项（索引 {index}）", output=clip(items[index]))
    yield
