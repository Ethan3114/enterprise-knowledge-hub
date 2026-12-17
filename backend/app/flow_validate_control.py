"""循环节点的专属检查（和 flow_validate 一起用，问题格式相同）。

连回循环节点的线是「受控的回头路」：循环自己数着项数，不会死循环，所以和「用户选择」重来不同，不受重来次数限制。
  - 循环体（从「循环体」出口走到的节点）要连回这个循环，否则只会处理第一项；
  - 「完成后」那边不能再连回循环，也不能和循环体共用节点（否则不知道算哪一边的）；
  - 循环体里不能再放循环（暂不支持嵌套）；
  - 每一项自己的变量（当前项、序号……）只能在循环体里用，「结果」要等循环结束后才有。
几条线从同一个出口拉出去，会都跑到，再在后面的节点汇合。这不需要单独的并行节点。
"""

from .flow_nodes import (
    ITERATION_ITEM_FIELDS,
    LOOP_BODY_HANDLE,
    LOOP_DONE_HANDLE,
    LOOP_ITEM_FIELDS,
    NO_RIGHT_OPERATORS,
)

CONTROL_TYPES = {"loop", "iteration"}


def _issue(message: str, node_id: str | None = None, level: str = "error", edge_id: str | None = None) -> dict:
    return {"level": level, "nodeId": node_id, "edgeId": edge_id, "message": message}


def _name(node: dict) -> str:
    return f"「{node['title']}」"


def _walk(start_edges: list[dict], out_edges: dict[str, list[dict]], stop: str) -> tuple[set[str], bool]:
    """顺着连线走，遇到 stop 节点就不再往下。返回（走到的节点, 有没有走到 stop）。"""
    seen: set[str] = set()
    hit = False
    todo = [edge["target"] for edge in start_edges]
    while todo:
        current = todo.pop()
        if current == stop:
            hit = True
            continue
        if current in seen:
            continue
        seen.add(current)
        todo.extend(edge["target"] for edge in out_edges.get(current, []))
    return seen, hit


def check_node_settings(node: dict, issues: list[dict]) -> None:
    """循环和迭代节点自己的必填项。"""
    config, name = node["config"], _name(node)
    if node["type"] == "iteration":
        if not config["source"].strip():
            issues.append(_issue(f"{name}还没选择输入数组变量", node["id"]))
        if not config["outputVar"].strip():
            issues.append(_issue(f"{name}还没选择每轮要收集的输出字段", node["id"]))
        return
    if node["type"] != "loop":
        return
    if config.get("mode") == "condition":
        for rule in config.get("breakConditions") or []:
            if not rule["left"].strip():
                issues.append(_issue(f"{name}有一条终止条件没选判断对象", node["id"]))
            elif rule["op"] not in NO_RIGHT_OPERATORS and not rule["right"].strip():
                issues.append(_issue(f"{name}有一条终止条件没填比较值", node["id"]))
        return
    if not config["source"].strip():
        issues.append(_issue(f"{name}还没填要处理的内容（比如插入「开始 / 用户问题」）", node["id"]))
    if config["split"] == "separator" and not config["separator"]:
        issues.append(_issue(f"{name}选了「自定义分隔符」，但还没填分隔符", node["id"]))


def check_control_flow(flow: dict, out_edges: dict[str, list[dict]], ancestors_of, issues: list[dict]) -> dict[str, set[str]]:
    """检查循环与迭代的结构。返回每个控制节点的「体」节点集合，变量检查要用。

    ancestors_of(node_id) 是 flow_validate 里「不走回头路的上游节点」函数。
    """
    nodes = {node["id"]: node for node in flow["nodes"]}
    bodies: dict[str, set[str]] = {}
    ctrl_ids = [node["id"] for node in flow["nodes"] if node["type"] in CONTROL_TYPES]
    for ctrl_id in ctrl_ids:
        ctrl = nodes[ctrl_id]
        kind_word = "迭代" if ctrl["type"] == "iteration" else "循环"
        edges = out_edges.get(ctrl_id, [])
        body, loops_back = _walk([edge for edge in edges if edge["sourceHandle"] == LOOP_BODY_HANDLE], out_edges, ctrl_id)
        done, done_reenters = _walk([edge for edge in edges if edge["sourceHandle"] == LOOP_DONE_HANDLE], out_edges, ctrl_id)
        bodies[ctrl_id] = body
        if body and not loops_back:
            issues.append(_issue(f"{_name(ctrl)}的{kind_word}体没有连回「{ctrl['title']}」：请把{kind_word}体最后一个节点连回{_name(ctrl)}", ctrl_id))
        if done_reenters:
            issues.append(_issue(f"{_name(ctrl)}的「完成后」那边又连回了{kind_word}，会没完没了。「完成后」之后的节点不能再回到{kind_word}", ctrl_id))
        shared = body & done
        if shared:
            issues.append(_issue(f"{_name(nodes[sorted(shared)[0]])}既在{_name(ctrl)}的{kind_word}体里，又在「完成后」那边：两边的节点要分开", ctrl_id))
        for other in sorted(body):
            if nodes[other]["type"] in CONTROL_TYPES:
                other_word = "迭代" if nodes[other]["type"] == "iteration" else "循环"
                issues.append(_issue(f"{_name(nodes[other])}放在了{_name(ctrl)}的{kind_word}体里：暂不支持{kind_word}套{other_word}，请拆成两个流程步骤", other))
            elif nodes[other]["type"] in ("end", "handoff"):
                issues.append(_issue(f"{kind_word}体里有{_name(nodes[other])}：走到这里整个流程就结束了，后面的项不会再处理", other, level="warning"))
        before = ancestors_of(ctrl_id)
        for other in sorted(body & before):
            issues.append(_issue(f"{_name(nodes[other])}既在{_name(ctrl)}前面又在它的{kind_word}体里：不能连回前面的节点", other))
    return bodies


def loop_variable_problem(source: dict, field: str, user: dict, bodies: dict[str, set[str]]) -> str | None:
    """引用循环或迭代节点的变量是否放对了地方；放对了返回 None，放错了返回原因。"""
    if source["type"] == "iteration":
        in_body = user["id"] in bodies.get(source["id"], set())
        if field in ITERATION_ITEM_FIELDS and not in_body and user["id"] != source["id"]:
            return f"「{field}」是迭代里每一项自己的值，只能在迭代体里用（迭代结束后只剩「结果」「总数」）"
        if field == "结果" and (in_body or user["id"] == source["id"]):
            return "「结果」要等迭代全部结束后才有，请放到迭代「完成后」那边的节点里用"
        return None
    if source["type"] != "loop" or source["config"].get("mode") == "condition":
        return None
    in_body = user["id"] in bodies.get(source["id"], set())
    if field in LOOP_ITEM_FIELDS and not in_body and user["id"] != source["id"]:
        return f"「{field}」是循环里每一项自己的值，只能在循环体里用（循环结束后只剩「结果」「总数」）"
    if field == "结果" and (in_body or user["id"] == source["id"]):
        return "「结果」要等循环全部结束后才有，请放到循环「完成后」那边的节点里用"
    return None
