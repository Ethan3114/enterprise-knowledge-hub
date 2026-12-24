"""原生应用流程图的自动排版。

设计原则：
1. 仅对缺失坐标（省略 position）或全部处于原点重叠的节点做自动排版；
2. 已有人工布局的节点坐标保持原样不变；
3. 按拓扑层级从左到右排列，分支（branch/classify/choice）按出口顺序自上而下展开，
   迭代（iteration）与循环（loop）的 body 路径单独下沉一条支路、done 路径水平向右延续，
   便签（note）放到画布上方空白处，整体清晰不重叠。
"""

from __future__ import annotations

import copy
from collections import defaultdict

from .flow_engine import analyze
from .flow_nodes import ENTRY_TYPES, LOOP_BODY_HANDLE, LOOP_DONE_HANDLE, node_handles

COL_X_START = 80.0
COL_X_STEP = 320.0
ROW_Y_START = 120.0
ROW_Y_STEP = 165.0
NOTE_Y_OFFSET = 20.0
MIN_X_DIST = 240.0
MIN_Y_DIST = 110.0


def _all_origin(nodes: list[dict]) -> bool:
    if len(nodes) <= 1:
        return False
    return all(
        float((n.get("position") or {}).get("x", 0)) == 0.0
        and float((n.get("position") or {}).get("y", 0)) == 0.0
        for n in nodes
    )


def _handle_rank(node: dict, handle: str) -> int:
    handles = node_handles(node["type"], node.get("config") or {})
    try:
        return handles.index(handle)
    except ValueError:
        return len(handles)


def _collect_body_nodes(
    loop_id: str,
    nodes_by_id: dict[str, dict],
    out_edges: dict[str, list[dict]],
    back_ids: set[str],
) -> set[str]:
    """收集从 loop/iteration 的 body 出口出发的子图节点（不跨回 loop 本身）。"""
    body_starts = [
        e["target"]
        for e in out_edges.get(loop_id, [])
        if e.get("sourceHandle") == LOOP_BODY_HANDLE and e["target"] in nodes_by_id
    ]
    seen: set[str] = set()
    stack = list(body_starts)
    while stack:
        cur = stack.pop()
        if cur in seen or cur == loop_id:
            continue
        seen.add(cur)
        for edge in out_edges.get(cur, []):
            if edge["id"] in back_ids:
                continue
            nxt = edge["target"]
            if nxt != loop_id and nxt in nodes_by_id and nxt not in seen:
                stack.append(nxt)
    return seen


def auto_layout_flow(
    flow: dict,
    missing_position_ids: set[str] | None = None,
    *,
    force: bool = False,
) -> tuple[dict, bool, list[str]]:
    """对流程图执行自动排版。

    返回 (排版后的 flow 副本, 是否发生了坐标调整, 被自动排版的 nodeId 列表)。
    """
    result = copy.deepcopy(flow)
    nodes: list[dict] = result.get("nodes") or []
    edges: list[dict] = result.get("edges") or []
    if not nodes:
        return result, False, []

    if force or _all_origin(nodes):
        to_layout = {n["id"] for n in nodes}
    else:
        to_layout = set(missing_position_ids or set()) & {n["id"] for n in nodes}

    if not to_layout:
        return result, False, []

    nodes_by_id = {n["id"]: n for n in nodes}
    out_edges: dict[str, list[dict]] = defaultdict(list)
    in_edges: dict[str, list[dict]] = defaultdict(list)
    for edge in edges:
        if edge["source"] in nodes_by_id and edge["target"] in nodes_by_id:
            out_edges[edge["source"]].append(edge)
            in_edges[edge["target"]].append(edge)

    active_nodes = [n for n in nodes if n["type"] != "note"]
    note_nodes = [n for n in nodes if n["type"] == "note"]

    levels, back_ids = analyze(result)
    max_level = max(levels.values(), default=0)

    # 给未连通的活跃节点分配层级，放在最右侧之后
    orphan_level = max_level + 1
    for node in active_nodes:
        if node["id"] not in levels:
            levels[node["id"]] = orphan_level

    # 识别 loop/iteration 的 body 子图，便于在纵向上与 done 支路分离
    body_owner: dict[str, str] = {}
    for node in active_nodes:
        if node["type"] in ("loop", "iteration"):
            for nid in _collect_body_nodes(node["id"], nodes_by_id, out_edges, back_ids):
                body_owner.setdefault(nid, node["id"])

    # 确保 loop/iteration 的 done 支路至少排在 body 最深列之后（若有 body）或紧接其后
    for node in active_nodes:
        if node["type"] not in ("loop", "iteration"):
            continue
        lid = node["id"]
        done_targets = [
            e["target"]
            for e in out_edges.get(lid, [])
            if e.get("sourceHandle") == LOOP_DONE_HANDLE and e["target"] in nodes_by_id
        ]
        body_members = [nid for nid, owner in body_owner.items() if owner == lid]
        min_done_col = max((levels.get(nid, levels[lid]) for nid in body_members), default=levels[lid]) + 1
        # BFS 推动 done 支路向右避免与 body 节点重叠
        stack = [(t, min_done_col) for t in done_targets if t not in body_owner]
        while stack:
            cur, req_col = stack.pop()
            if levels.get(cur, 0) < req_col:
                levels[cur] = req_col
                for edge in out_edges.get(cur, []):
                    if edge["id"] not in back_ids and edge["target"] not in body_owner:
                        stack.append((edge["target"], req_col + 1))

    # 按层级分列，并按父节点的槽位顺序（handle 顺序 + y 坐标）排序减少连线交叉
    columns: dict[int, list[str]] = defaultdict(list)
    for node in active_nodes:
        columns[levels[node["id"]]].append(node["id"])

    computed_pos: dict[str, tuple[float, float]] = {}
    # 先把已有人工布局节点坐标放进参考表
    fixed_positions: list[tuple[float, float]] = []
    for node in nodes:
        if node["id"] not in to_layout:
            pos = node.get("position") or {}
            x, y = float(pos.get("x", 0)), float(pos.get("y", 0))
            computed_pos[node["id"]] = (x, y)
            fixed_positions.append((x, y))

    for col in sorted(columns):
        col_ids = columns[col]

        def sort_key(nid: str) -> tuple[int, float, int, str]:
            # 非 body 节点排在上方，body 节点排在下方；同组内按父节点 y 与出口顺序排
            in_body = 1 if nid in body_owner else 0
            parents = [e for e in in_edges.get(nid, []) if e["id"] not in back_ids and e["source"] in computed_pos]
            if parents:
                avg_y = sum(computed_pos[e["source"]][1] for e in parents) / len(parents)
                min_rank = min(_handle_rank(nodes_by_id[e["source"]], e.get("sourceHandle", "out")) for e in parents)
            else:
                avg_y = ROW_Y_START
                min_rank = 0
            is_entry = 0 if nodes_by_id[nid]["type"] in ENTRY_TYPES else 1
            return (in_body, avg_y + min_rank * 40.0, is_entry, nid)

        col_ids.sort(key=sort_key)

        # 居中对齐或自上而下排布，若存在 body 节点则给 body 留出额外纵向间距
        cursor_y = ROW_Y_START
        prev_in_body = False
        for idx, nid in enumerate(col_ids):
            in_body = nid in body_owner
            if in_body and not prev_in_body and idx > 0:
                cursor_y += 50.0
            prev_in_body = in_body
            if nid in computed_pos:
                cursor_y = max(cursor_y, computed_pos[nid][1] + ROW_Y_STEP)
                continue
            x = COL_X_START + col * COL_X_STEP
            y = cursor_y
            # 避让已有人工节点
            while any(abs(x - fx) < MIN_X_DIST and abs(y - fy) < MIN_Y_DIST for fx, fy in fixed_positions):
                y += ROW_Y_STEP
            computed_pos[nid] = (round(x, 1), round(y, 1))
            fixed_positions.append(computed_pos[nid])
            cursor_y = y + ROW_Y_STEP

    # 便签排在顶部空白带
    for idx, note in enumerate(note_nodes):
        nid = note["id"]
        if nid in computed_pos:
            continue
        x = COL_X_START + idx * COL_X_STEP
        y = NOTE_Y_OFFSET
        while any(abs(x - fx) < MIN_X_DIST and abs(y - fy) < MIN_Y_DIST for fx, fy in fixed_positions):
            x += COL_X_STEP
        computed_pos[nid] = (round(x, 1), round(y, 1))
        fixed_positions.append(computed_pos[nid])

    laid_out_ids: list[str] = []
    for node in nodes:
        nid = node["id"]
        if nid in to_layout and nid in computed_pos:
            nx, ny = computed_pos[nid]
            node["position"] = {"x": nx, "y": ny}
            laid_out_ids.append(nid)

    return result, bool(laid_out_ids), laid_out_ids
