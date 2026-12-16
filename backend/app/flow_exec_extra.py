"""变量赋值、变量聚合、列表操作。对应 Dify 的这三类节点。

赋值改的是流程设置里已经声明的全局变量，不能凭空造一个新名字。
聚合用在条件分支之后：几条路只会走一条，取第一条有内容的变量。
列表操作处理一段 JSON 数组：筛选、排序、取前几条。
"""

from __future__ import annotations

import json
from collections.abc import Iterator

from .errors import AppError
from .flow_exec_common import ExecContext, NodeResult, clip


def run_assigner(ctx: ExecContext, node: dict) -> Iterator[dict]:
    outputs = {}
    for item in node["config"]["assignments"]:
        key = item["key"]
        if key not in ctx.pool.globals:
            raise AppError(f"全局变量「{key}」还没有在流程设置里声明")
        value = ctx.pool.render(item["value"])
        ctx.pool.globals[key] = value
        outputs[key] = value
    saved = ctx.state.setdefault("globals", {})
    saved.update(ctx.pool.globals)
    detail = "已更新 " + "、".join(outputs) if outputs else "没有要更新的变量"
    return NodeResult(outputs, detail=detail, output=clip(detail))
    yield


def run_aggregator(ctx: ExecContext, node: dict) -> Iterator[dict]:
    outputs = {}
    for group in node["config"]["groups"]:
        chosen = ""
        for item in group["variables"]:
            value = ctx.pool.render(item).strip()
            if value:
                chosen = value
                break
        outputs[group["name"]] = chosen
    detail = "已聚合 " + "、".join(name for name, value in outputs.items() if value) if any(outputs.values()) else "聚合结果是空的"
    preview = next((value for value in outputs.values() if value), "")
    return NodeResult(outputs, detail=detail, output=clip(preview) or detail)
    yield


def run_list_op(ctx: ExecContext, node: dict) -> Iterator[dict]:
    config = node["config"]
    raw = ctx.pool.render(config["source"]).strip()
    try:
        data = json.loads(raw) if raw else []
    except ValueError as error:
        raise AppError("列表操作的输入不是 JSON 数组") from error
    if not isinstance(data, list):
        raise AppError("列表操作的输入不是 JSON 数组")
    items = [item if isinstance(item, str) else json.dumps(item, ensure_ascii=False) for item in data]
    needle = ctx.pool.render(config["contains"]).strip()
    if needle:
        items = [item for item in items if needle in item]
    if config["sort"] == "asc":
        items = sorted(items)
    elif config["sort"] == "desc":
        items = sorted(items, reverse=True)
    take = int(config["take"])
    if take > 0:
        items = items[:take]
    if config["pick"] == "first":
        items = items[:1]
    elif config["pick"] == "last":
        items = items[-1:]
    outputs = {
        "结果": json.dumps(items, ensure_ascii=False),
        "条数": str(len(items)),
        "第一项": items[0] if items else "",
    }
    detail = f"得到 {len(items)} 条"
    return NodeResult(outputs, detail=detail, output=clip(outputs["结果"]))
    yield
