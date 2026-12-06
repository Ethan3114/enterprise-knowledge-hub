"""并行区域：并行节点 → 几个分支 → 汇合节点，这一整块叫一个「并行区域」。

两件事放在这里：
  1. find_region：弄清一个并行节点的区域（每个分支包含哪些节点、在哪个汇合节点碰头），顺便检查它合不合规矩。
     校验（flow_validate）和执行都用它，所以「能发布」和「能跑」永远是同一套标准；
  2. run_region：真正同时跑几个分支。每个分支一个线程，各自按「层级」从小到大一个个跑自己的节点；
     线程把事件（步骤、引用……）放进同一个队列，主线程一边取一边往外发，所以页面上能同时看到几个分支在动。

为什么限制这么多（见 README「B5」）：并行区域里不能停下来等人（表单、选择、需要确认的工具），
也不能再套循环、再套并行、也不能提前结束——这些都会让「停在哪、从哪继续」变得说不清。
"""

import queue
import threading
from collections.abc import Iterator
from dataclasses import dataclass, field, replace
from typing import TYPE_CHECKING

from .errors import AppError

if TYPE_CHECKING:
    from .flow_exec_common import ExecContext

# 分支里允许出现的节点类型：都是「算出一个结果就往下走」的节点。
BRANCH_NODE_TYPES = {"llm", "knowledge", "doc_parse", "classify", "extract", "text_join", "branch", "tool"}
# 事件队列里的「这个分支跑完了」信号。
_DONE = object()


@dataclass
class Region:
    join_id: str
    heads: dict[str, list[str]] = field(default_factory=dict)  # 分支出口 → 分支里第一批节点
    members: set[str] = field(default_factory=set)  # 区域里的节点（不含并行节点和汇合节点）


def _title(node: dict) -> str:
    return f"「{node['title']}」"


def find_region(flow: dict, parallel_id: str) -> tuple[Region, list[str]]:
    """返回（区域, 问题列表）。问题列表为空才算合规；有问题时区域只供校验参考，不能拿去运行。"""
    nodes = {node["id"]: node for node in flow["nodes"]}
    out_edges: dict[str, list[dict]] = {}
    for edge in flow["edges"]:
        out_edges.setdefault(edge["source"], []).append(edge)
    parallel = nodes[parallel_id]
    problems: list[str] = []
    labels = {item["id"]: item["label"] for item in parallel["config"]["branches"]}
    region = Region(join_id="")
    reached: dict[str, set[str]] = {}
    joins: dict[str, set[str]] = {}

    for handle, label in labels.items():
        heads = [edge["target"] for edge in out_edges.get(parallel_id, []) if edge["sourceHandle"] == handle]
        region.heads[handle] = heads
        seen: set[str] = set()
        met: set[str] = set()
        before = len(problems)
        todo = list(heads)
        while todo:
            current = todo.pop()
            node = nodes.get(current)
            if node is None or current in seen or current in met:
                continue
            if node["type"] == "join":
                met.add(current)
                continue
            seen.add(current)
            if node["type"] not in BRANCH_NODE_TYPES:
                problems.append(f"并行分支「{label}」里不能放{_title(node)}（{_type_label(node)}）：并行分支里只能放检索、AI 对话、提取、分类、拼接这类「算出结果就往下走」的节点")
                continue
            if node["type"] == "tool" and node["config"].get("confirm"):
                problems.append(f"并行分支「{label}」里的{_title(node)}设置了「调用前需确认」：并行时没法停下来等人确认，请取消确认，或把它放到并行之外")
            todo.extend(edge["target"] for edge in out_edges.get(current, []))
        reached[handle] = seen
        joins[handle] = met
        if heads and not met and len(problems) == before:
            problems.append(f"并行分支「{label}」没有走到「汇合」节点：每个分支最后都要接到同一个汇合节点")
        if len(met) > 1:
            problems.append(f"并行分支「{label}」同时接到了好几个汇合节点，请只留一个")

    all_joins = {join for met in joins.values() for join in met}
    if len(all_joins) > 1:
        problems.append("并行的各个分支接到了不同的汇合节点：所有分支要在同一个「汇合」节点碰头")
    if len(all_joins) == 1:
        region.join_id = next(iter(all_joins))

    handles = list(labels)
    for index, first in enumerate(handles):
        for second in handles[index + 1:]:
            shared = reached[first] & reached[second]
            if shared:
                shared_node = nodes[sorted(shared)[0]]
                problems.append(f"并行分支「{labels[first]}」和「{labels[second]}」共用了{_title(shared_node)}：每个分支的节点要各自独立，只在汇合处碰头")
    region.members = set().union(*reached.values()) if reached else set()

    # 区域是封闭的：外面的节点不能连进来，汇合节点也只能接这个并行的分支。
    inside = region.members | {parallel_id}
    for edge in flow["edges"]:
        target = edge["target"]
        if target in region.members and edge["source"] not in inside:
            problems.append(f"{_title(nodes[edge['source']])}连到了并行分支里的{_title(nodes[target])}：并行分支只能从并行节点进去")
        if target == region.join_id and edge["source"] not in inside:
            problems.append(f"「{nodes[region.join_id]['title']}」只能接并行节点的分支，但{_title(nodes[edge['source']])}也连了进来")
    return region, list(dict.fromkeys(problems))


def _type_label(node: dict) -> str:
    from .flow_nodes import NODE_SPECS

    return NODE_SPECS[node["type"]].label


def run_region(run, node: dict, region: Region) -> Iterator[dict]:
    """同时跑完并行节点的所有分支（run 是 FlowRun）。任何一个分支出错，其余分支跑完手头的节点就停，然后报错。"""
    events: queue.Queue = queue.Queue()
    cancel = threading.Event()
    errors: list[BaseException] = []
    error_lock = threading.Lock()
    quiet_ctx: "ExecContext" = replace(run.ctx, quiet=True)

    def work(handle: str) -> None:
        todo = [target for target in region.heads[handle] if target != region.join_id]
        try:
            while todo and not cancel.is_set():
                pick = min(range(len(todo)), key=lambda index: (run.levels.get(todo[index], 0), index))
                branch_node = run.nodes[todo.pop(pick)]
                if branch_node["type"] == "tool" and run.needs_input(branch_node):
                    raise AppError(f"并行分支里的「{branch_node['title']}」需要确认后才能执行，并行时没法停下来等人。请把它放到并行之外")
                runner = run.run_node(branch_node, quiet_ctx)
                try:
                    while True:
                        events.put(next(runner))
                except StopIteration as stop:
                    result = stop.value
                for edge in run.out_edges.get(branch_node["id"], []):
                    if edge["sourceHandle"] == result.handle and edge["target"] != region.join_id and edge["target"] not in todo:
                        todo.append(edge["target"])
        except BaseException as error:  # noqa: BLE001 线程里的任何错误都要带回主线程
            with error_lock:
                errors.append(error)
            cancel.set()
        finally:
            events.put(_DONE)

    threads = [threading.Thread(target=work, args=(handle,), name=f"flow-branch-{handle}", daemon=True) for handle in region.heads]
    for thread in threads:
        thread.start()
    remaining = len(threads)
    try:
        while remaining:
            item = events.get()
            if item is _DONE:
                remaining -= 1
            else:
                yield item
    finally:
        cancel.set()
    for thread in threads:
        thread.join(timeout=1)
    if errors:
        raise errors[0]
