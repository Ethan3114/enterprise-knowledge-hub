"""Chat Flow 的版本对比（图对比）：比较两份流程，说出「加了哪个节点、删了哪个、改了什么、连线怎么变」。

节点按编号对应（改名、改配置算「修改」，只是在画布上挪位置不算改动）；
连线按「从哪个节点的哪个出口到哪个节点」对应。结果和普通配置对比一样是
{"path", "label", "before", "after"} 的列表，附带 "kind"（added/removed/changed）方便页面上色，
以及 "nodeId" 方便页面在画布上定位。
"""

from .flow_nodes import NODE_SPECS, OPERATORS
from .flow_schema import empty_flow

FIELD_LABELS = {
    "title": "名称", "desc": "说明", "onError": "出错时",
    "fields": "表单字段", "allowUpload": "允许上传文件", "prompt": "提示词", "options": "选项",
    "allowNote": "允许补充说明", "maxRounds": "最多重来次数",
    "knowledgeBaseIds": "知识库", "query": "检索问题", "mode": "检索方式", "topK": "取前几条", "threshold": "相关度门槛",
    "modelConfigId": "对话模型", "completionParams": "模型设置", "temperature": "创造性", "maxTokens": "回复长度上限", "system": "系统提示词",
    "historyTurns": "带入历史轮数", "messages": "提示词", "toolId": "工具", "args": "工具参数", "confirm": "调用前需确认",
    "conditions": "判断条件", "input": "输入内容", "categories": "类别", "template": "拼接模板", "content": "回复内容", "reason": "转人工原因",
    "source": "要处理的内容", "split": "拆分方式", "separator": "分隔符", "maxItems": "最多处理几项", "collect": "每项收集的内容",
    "branches": "并行分支",
}
LOOP_SPLIT_LABELS = {"files": "按上传的文件", "lines": "每行一项", "blocks": "每段（空行隔开）一项", "separator": "自定义分隔符", "json": "JSON 数组"}
ON_ERROR = {"stop": "终止流程", "retry": "重试 2 次"}


def _flat(node: dict) -> dict[str, object]:
    """把节点的名称、说明和配置摊平成 {字段: 值}（位置不参与对比）。"""
    result: dict[str, object] = {"title": node["title"], "desc": node["desc"], "onError": node["onError"]}
    result.update(node["config"])
    return result


def _show(key: str, value: object, names: dict[str, dict[str, str]]) -> str:
    if key == "knowledgeBaseIds" and isinstance(value, list):
        return "、".join(names["kb"].get(item, item) for item in value) or "（无）"
    if key == "modelConfigId":
        return names["model"].get(str(value), "（未选）") if value else "（未选）"
    if key == "toolId":
        return names.get("tool", {}).get(str(value), "（未选）") if value else "（未选）"
    if key == "onError":
        return ON_ERROR.get(str(value), str(value))
    if key == "fields" and isinstance(value, list):
        return "、".join(f"{item.get('label', item.get('key'))}{'*' if item.get('required') else ''}" for item in value) or "（无）"
    if key == "split":
        return LOOP_SPLIT_LABELS.get(str(value), str(value))
    if key in ("options", "categories", "branches") and isinstance(value, list):
        return "、".join(item["label"] for item in value) or "（无）"
    if key == "conditions" and isinstance(value, list):
        parts = []
        for condition in value:
            rules = "；".join(
                f"{rule['left']} {OPERATORS.get(rule['op'], rule['op'])} {rule['right']}".strip() for rule in condition["rules"]
            )
            parts.append(f"{condition['label']}：{rules or '（无规则）'}")
        return " | ".join(parts) or "（无）"
    if key == "args" and isinstance(value, dict):
        return "；".join(f"{name}={text}" for name, text in value.items()) or "（无）"
    if isinstance(value, bool):
        return "开" if value else "关"
    if value is None or value == "":
        return "（空）"
    text = str(value)
    return text if len(text) <= 80 else text[:80] + "…"


def _node_name(node: dict) -> str:
    return node["title"] or NODE_SPECS[node["type"]].label


def diff_flows(before: dict | None, after: dict | None, names: dict[str, dict[str, str]]) -> list[dict]:
    left, right = before or empty_flow(), after or empty_flow()
    left_nodes = {node["id"]: node for node in left["nodes"]}
    right_nodes = {node["id"]: node for node in right["nodes"]}
    changes: list[dict] = []

    for node_id, node in right_nodes.items():
        if node_id not in left_nodes:
            changes.append(
                {"path": f"flow.node.{node_id}", "label": f"节点「{_node_name(node)}」", "before": "（无）",
                 "after": f"新增「{NODE_SPECS[node['type']].label}」节点", "kind": "added", "nodeId": node_id}
            )
    for node_id, node in left_nodes.items():
        if node_id not in right_nodes:
            changes.append(
                {"path": f"flow.node.{node_id}", "label": f"节点「{_node_name(node)}」",
                 "before": f"「{NODE_SPECS[node['type']].label}」节点", "after": "已删除", "kind": "removed", "nodeId": node_id}
            )
    for node_id, node in right_nodes.items():
        old = left_nodes.get(node_id)
        if old is None:
            continue
        if old["type"] != node["type"]:
            changes.append(
                {"path": f"flow.node.{node_id}.type", "label": f"节点「{_node_name(node)}」· 类型",
                 "before": NODE_SPECS[old["type"]].label, "after": NODE_SPECS[node["type"]].label,
                 "kind": "changed", "nodeId": node_id}
            )
            continue
        old_flat, new_flat = _flat(old), _flat(node)
        for key in new_flat:
            if old_flat.get(key) == new_flat[key]:
                continue
            changes.append(
                {"path": f"flow.node.{node_id}.{key}",
                 "label": f"节点「{_node_name(node)}」· {FIELD_LABELS.get(key, key)}",
                 "before": _show(key, old_flat.get(key), names), "after": _show(key, new_flat[key], names),
                 "kind": "changed", "nodeId": node_id}
            )

    def edge_keys(flow: dict, nodes: dict[str, dict]) -> dict[tuple[str, str, str], str]:
        result = {}
        for edge in flow["edges"]:
            source, target = nodes.get(edge["source"]), nodes.get(edge["target"])
            if source and target:
                result[(edge["source"], edge["sourceHandle"], edge["target"])] = f"{_node_name(source)} → {_node_name(target)}"
        return result

    old_edges, new_edges = edge_keys(left, left_nodes), edge_keys(right, right_nodes)
    for key, text in new_edges.items():
        if key not in old_edges:
            changes.append(
                {"path": f"flow.edge.{'.'.join(key)}", "label": "连线", "before": "（无）", "after": f"新增 {text}",
                 "kind": "added", "nodeId": key[0]}
            )
    for key, text in old_edges.items():
        if key not in new_edges:
            changes.append(
                {"path": f"flow.edge.{'.'.join(key)}", "label": "连线", "before": text, "after": "已删除",
                 "kind": "removed", "nodeId": key[0]}
            )

    old_vars = {item["key"]: item for item in left["settings"]["variables"]}
    new_vars = {item["key"]: item for item in right["settings"]["variables"]}
    for key in {**old_vars, **new_vars}:
        if old_vars.get(key) != new_vars.get(key):
            changes.append(
                {"path": f"flow.settings.variables.{key}", "label": f"全局变量「{key}」",
                 "before": old_vars[key]["defaultValue"] or "（空）" if key in old_vars else "（无）",
                 "after": new_vars[key]["defaultValue"] or "（空）" if key in new_vars else "已删除",
                 "kind": "added" if key not in old_vars else "removed" if key not in new_vars else "changed", "nodeId": None}
            )
    return changes
