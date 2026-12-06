"""循环、并行、汇合三类节点的专属检查（和 flow_validate 一起用，问题格式相同）。

循环（连回循环节点的线是「受控的回头路」：循环自己数着项数，不会死循环，所以和「用户选择」重来不同，不受重来次数限制）：
  - 循环体（从「循环体」出口走到的节点）要连回这个循环，否则只会处理第一项；
  - 「完成后」那边不能再连回循环，也不能和循环体共用节点（否则不知道算哪一边的）；
  - 循环体里不能再放循环（暂不支持嵌套）；
  - 每一项自己的变量（当前项、序号……）只能在循环体里用，「结果」要等循环结束后才有。
并行：规则在 flow_parallel.find_region 里（校验和运行用同一套）；这里再检查汇合节点有没有并行节点配套。
"""

from .flow_nodes import LOOP_BODY_HANDLE, LOOP_DONE_HANDLE, LOOP_ITEM_FIELDS, PARALLEL_MAX_BRANCHES
from .flow_parallel import find_region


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
    """循环 / 并行 / 汇合自己的必填项。"""
    config, name = node["config"], _name(node)
    if node["type"] == "loop":
        if not config["source"].strip():
            issues.append(_issue(f"{name}还没填要处理的内容（比如插入「开始 / 文件内容」）", node["id"]))
        if config["split"] == "separator" and not config["separator"]:
            issues.append(_issue(f"{name}选了「自定义分隔符」，但还没填分隔符", node["id"]))
    elif node["type"] == "parallel":
        branches = config["branches"]
        if len(branches) < 2:
            issues.append(_issue(f"{name}至少要有两个分支（不然不用并行）", node["id"]))
        labels = [item["label"] for item in branches]
        if len(set(labels)) != len(labels):
            issues.append(_issue(f"{name}的分支名称不能重复", node["id"]))
        if len(branches) > PARALLEL_MAX_BRANCHES:
            issues.append(_issue(f"{name}最多 {PARALLEL_MAX_BRANCHES} 个分支", node["id"]))
    elif node["type"] == "join" and not config["template"].strip():
        issues.append(_issue(f"{name}还没写汇总内容：把各分支的结果用变量拼起来", node["id"]))


def check_control_flow(flow: dict, out_edges: dict[str, list[dict]], ancestors_of, issues: list[dict]) -> dict[str, set[str]]:
    """检查循环和并行的结构。返回每个循环的「循环体」节点集合，变量检查要用。

    ancestors_of(node_id) 是 flow_validate 里「不走回头路的上游节点」函数。
    """
    nodes = {node["id"]: node for node in flow["nodes"]}
    bodies: dict[str, set[str]] = {}
    loop_ids = [node["id"] for node in flow["nodes"] if node["type"] == "loop"]
    for loop_id in loop_ids:
        loop = nodes[loop_id]
        edges = out_edges.get(loop_id, [])
        body, loops_back = _walk([edge for edge in edges if edge["sourceHandle"] == LOOP_BODY_HANDLE], out_edges, loop_id)
        done, done_reenters = _walk([edge for edge in edges if edge["sourceHandle"] == LOOP_DONE_HANDLE], out_edges, loop_id)
        bodies[loop_id] = body
        if body and not loops_back:
            issues.append(_issue(f"{_name(loop)}的循环体没有连回「{loop['title']}」：不连回去只会处理第一项，请把循环体最后一个节点连回循环", loop_id))
        if done_reenters:
            issues.append(_issue(f"{_name(loop)}的「完成后」那边又连回了循环，会没完没了。「完成后」之后的节点不能再回到循环", loop_id))
        shared = body & done
        if shared:
            issues.append(_issue(f"{_name(nodes[sorted(shared)[0]])}既在{_name(loop)}的循环体里，又在「完成后」那边：两边的节点要分开（循环体里不能直接跳出去）", loop_id))
        for other in sorted(body):
            if nodes[other]["type"] == "loop":
                issues.append(_issue(f"{_name(nodes[other])}放在了{_name(loop)}的循环体里：暂不支持循环套循环，请拆成两个流程步骤", other))
            elif nodes[other]["type"] in ("end", "handoff"):
                issues.append(_issue(f"循环体里有{_name(nodes[other])}：走到这里整个流程就结束了，后面的项不会再处理", other, level="warning"))
        before = ancestors_of(loop_id)
        for other in sorted(body & before):
            issues.append(_issue(f"{_name(nodes[other])}既在{_name(loop)}前面又在它的循环体里：循环体不能连回循环之前的节点", other))

    parallels = [node for node in flow["nodes"] if node["type"] == "parallel"]
    joined: set[str] = set()
    for node in parallels:
        region, problems = find_region(flow, node["id"])
        for problem in problems:
            issues.append(_issue(f"{_name(node)}：{problem}", node["id"]))
        if region.join_id:
            if region.join_id in joined:
                issues.append(_issue(f"{_name(nodes[region.join_id])}被两个并行节点共用了，一个汇合节点只能配一个并行", node["id"]))
            joined.add(region.join_id)
    for node in flow["nodes"]:
        if node["type"] == "join" and node["id"] not in joined:
            issues.append(_issue(f"{_name(node)}没有对应的并行节点：汇合要接在并行节点的各个分支后面", node["id"]))
    return bodies


def loop_variable_problem(source: dict, field: str, user: dict, bodies: dict[str, set[str]]) -> str | None:
    """引用循环节点的变量是否放对了地方；放对了返回 None，放错了返回原因。"""
    if source["type"] != "loop":
        return None
    in_body = user["id"] in bodies.get(source["id"], set())
    if field in LOOP_ITEM_FIELDS and not in_body and user["id"] != source["id"]:
        return f"「{field}」是循环里每一项自己的值，只能在循环体里用（循环结束后只剩「结果」「总数」）"
    if field == "结果" and (in_body or user["id"] == source["id"]):
        return "「结果」要等循环全部结束后才有，请放到循环「完成后」那边的节点里用"
    return None
