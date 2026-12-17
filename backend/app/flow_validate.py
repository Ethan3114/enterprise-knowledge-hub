"""Chat Flow 流程检查：这份流程「合不合理」，给业务同事看的中文提示。

检查项（对应「有起点和终点、无孤立节点、无死循环、变量引用合法」）：
  1. 至少有一个入口（用户输入、定时或 Webhook；用户输入最多一个），至少一个「结束」或「转人工」；
  2. 连线本身：指向存在的节点、出口存在、不能连进入口、不能从终点连出去、不能重复；
  3. 孤立节点：没有任何连线的节点，或者从入口走不到的节点；
  4. 走不通：每个出口都要接下去，直到结束；
  5. 死循环：流程不能绕圈。唯一的例外是「用户选择」节点连回前面的节点（让用户重来），
     这种回头路每次都要用户点选，并且受「最多重来几次」限制，所以不会失控；
  6. 变量引用：{{节点名.字段}} 里的节点必须在当前节点的上游，字段必须是那个节点真的产出的；
  7. 各节点自己的必填项（选知识库、选模型、写提示词……）。

每个问题是 {"level": "error"|"warning", "nodeId": 节点编号或 None, "edgeId": 连线编号或 None, "message": 中文说明}。
level=error 的问题会阻止发布，warning 只是提醒。
"""

from collections.abc import Callable
from dataclasses import dataclass

from .flow_validate_control import check_control_flow, check_node_settings, loop_variable_problem
from .flow_nodes import (
    DEFAULT_HANDLE,
    ENTRY_TYPES,
    GLOBAL_NS,
    NODE_SPECS,
    NO_RIGHT_OPERATORS,
    SYSTEM_NS,
    SYSTEM_VARIABLES,
    VARIABLE_REF,
    node_handles,
    node_outputs,
)

FORBIDDEN_TITLE_CHARS = "{}."


@dataclass
class FlowRefs:
    """让校验能确认「选的知识库、模型、工具还在不在」。不传就跳过这类检查。"""

    knowledge_base_exists: Callable[[str], bool] | None = None
    model_exists: Callable[[str], bool] | None = None
    tool_exists: Callable[[str], bool] | None = None
    app_published_exists: Callable[[str], bool] | None = None
    subapp_has_cycle: Callable[[str], bool] | None = None
    current_app_id: str | None = None


def _issue(message: str, node_id: str | None = None, level: str = "error", edge_id: str | None = None) -> dict:
    return {"level": level, "nodeId": node_id, "edgeId": edge_id, "message": message}


def _name(node: dict) -> str:
    return f"「{node['title'] or NODE_SPECS[node['type']].label}」"


def _ordered_back_edges(start_id: str, out_edges: dict[str, list[dict]]) -> list[dict]:
    """从「开始」深度优先走一遍，找出所有「回头路」连线（指向当前路径上已有的节点）。"""
    back: list[dict] = []
    state: dict[str, int] = {}  # 1=正在走，2=走完
    stack: list[tuple[str, int]] = [(start_id, 0)]
    state[start_id] = 1
    while stack:
        node_id, index = stack.pop()
        edges = out_edges.get(node_id, [])
        if index < len(edges):
            stack.append((node_id, index + 1))
            edge = edges[index]
            target = edge["target"]
            if state.get(target) == 1:
                back.append(edge)
            elif target not in state:
                state[target] = 1
                stack.append((target, 0))
        else:
            state[node_id] = 2
    return back


def _ancestors(node_id: str, in_edges: dict[str, list[dict]], ignored: set[str]) -> set[str]:
    """沿连线往回找，得到某个节点上游的所有节点（不走回头路连线）。"""
    seen: set[str] = set()
    todo = [node_id]
    while todo:
        current = todo.pop()
        for edge in in_edges.get(current, []):
            if edge["id"] in ignored or edge["source"] in seen:
                continue
            seen.add(edge["source"])
            todo.append(edge["source"])
    return seen


def _check_llm(node: dict, refs: FlowRefs, issues: list[dict], flow: dict) -> None:
    """模型必选。没开记忆时提示词不能全空。开了记忆时，用户消息里要有这一轮的问题。"""
    config, name = node["config"], _name(node)
    if config.get("modelSource") == "variable":
        key = str(config.get("modelVariable") or "").strip()
        variables = {item["key"]: item for item in flow["settings"]["variables"]}
        chosen = variables.get(key)
        if not chosen or chosen.get("valueType") != "llm" or not str(chosen.get("defaultValue") or "").strip():
            issues.append(_issue(f"{name}还没选对话模型", node["id"]))
        elif refs.model_exists and not refs.model_exists(str(chosen.get("defaultValue"))):
            issues.append(_issue(f"{name}选择的模型已被删除，请重新选择", node["id"]))
    else:
        _check_model(node, refs, issues)
    memory = config.get("memory") or {}
    if memory.get("enabled"):
        if "{{开始.用户问题}}" not in str(memory.get("query") or ""):
            issues.append(_issue(f"{name}的用户消息里要包含这一轮的问题", node["id"]))
    elif not any(_message_text(item).strip() for item in config.get("messages") or []):
        issues.append(_issue(f"{name}的提示词不能为空", node["id"]))
    if any(item.get("edition") == "jinja2" for item in config.get("messages") or []):
        for item in config.get("jinjaVariables") or []:
            if not str(item.get("variable") or "").strip() or not str(item.get("selector") or "").strip():
                issues.append(_issue(f"{name}的 Jinja 变量还没填完整", node["id"]))
                break
    context = config.get("context") or {}
    if context.get("enabled") and not str(context.get("variable") or "").strip():
        issues.append(_issue(f"{name}还没选上下文", node["id"]))
    elif context.get("enabled") and not _mentions_context(config):
        issues.append(_issue(f"{name}选了上下文，但提示词里没有写{{{{上下文}}}}", node["id"], level="warning"))
    vision = config.get("vision") or {}
    if vision.get("enabled") and not str(vision.get("variable") or "").strip():
        issues.append(_issue(f"{name}还没选要看的图片", node["id"]))
    if config.get("structuredOutputEnabled") and not ((config.get("structuredSchema") or {}).get("properties")):
        issues.append(_issue(f"{name}还没填写结构化输出的字段", node["id"]))


def _message_text(item: dict) -> str:
    if item.get("edition") == "jinja2":
        return str(item.get("jinja2Text") or "")
    return str(item.get("text") or "")


def _mentions_context(config: dict) -> bool:
    for item in config.get("messages") or []:
        if item.get("edition") != "jinja2" and "{{上下文}}" in str(item.get("text") or ""):
            return True
    memory = config.get("memory") or {}
    return bool(memory.get("enabled") and "{{上下文}}" in str(memory.get("query") or ""))


def _check_model(node: dict, refs: FlowRefs, issues: list[dict]) -> None:
    model_id = node["config"]["modelConfigId"]
    if not model_id:
        issues.append(_issue(f"{_name(node)}还没选对话模型", node["id"]))
    elif refs.model_exists and not refs.model_exists(model_id):
        issues.append(_issue(f"{_name(node)}选择的模型已被删除，请重新选择", node["id"]))


def _check_node_config(node: dict, refs: FlowRefs, issues: list[dict], flow: dict) -> None:
    """各节点自己的必填项和引用对象是否还在。"""
    config, node_id, name = node["config"], node["id"], _name(node)
    kind = node["type"]
    if kind == "form" and not config["fields"]:
        issues.append(_issue(f"{name}至少要有一个需要用户填写的项", node_id))
    elif kind == "choice":
        if len(config["options"]) < 2:
            issues.append(_issue(f"{name}至少要有两个选项", node_id))
        labels = [item["label"] for item in config["options"]]
        if len(set(labels)) != len(labels):
            issues.append(_issue(f"{name}的选项名称不能重复", node_id))
    elif kind == "knowledge":
        if not config["knowledgeBaseIds"]:
            issues.append(_issue(f"{name}还没选知识库", node_id))
        elif refs.knowledge_base_exists:
            for kb_id in config["knowledgeBaseIds"]:
                if not refs.knowledge_base_exists(kb_id):
                    issues.append(_issue(f"{name}选择的知识库已被删除，请重新选择", node_id))
                    break
        if not config["query"].strip():
            issues.append(_issue(f"{name}的检索问题不能为空", node_id))
    elif kind == "llm":
        _check_llm(node, refs, issues, flow)
    elif kind == "agent":
        _check_model(node, refs, issues)
        if not config["query"].strip():
            issues.append(_issue(f"{name}的查询内容不能为空", node["id"]))
        if refs.tool_exists:
            for tool_id in config["toolIds"]:
                if not refs.tool_exists(tool_id):
                    issues.append(_issue(f"{name}选择的工具已被删除，请重新选择", node["id"]))
                    break
    elif kind == "classify":
        _check_model(node, refs, issues)
        if len(config["categories"]) < 2:
            issues.append(_issue(f"{name}至少要有两个类别", node_id))
        if not config["input"].strip():
            issues.append(_issue(f"{name}还没选要分类的内容", node_id))
    elif kind == "extract":
        _check_model(node, refs, issues)
        if not config["fields"]:
            issues.append(_issue(f"{name}还没填要提取哪些信息", node_id))
        if not config["input"].strip():
            issues.append(_issue(f"{name}还没选要从哪段内容里提取", node_id))
    elif kind == "rewrite":
        _check_model(node, refs, issues)
        if not config["query"].strip():
            issues.append(_issue(f"{name}还没填要优化的问题", node_id))
    elif kind == "subapp":
        target_id = str(config.get("appId") or "").strip()
        if not target_id:
            issues.append(_issue(f"{name}还没选择要调用的已发布应用", node_id))
        elif refs.current_app_id and target_id == refs.current_app_id:
            issues.append(_issue(f"{name}不能调用当前应用本身（会形成递归）", node_id))
        elif refs.app_published_exists and not refs.app_published_exists(target_id):
            issues.append(_issue(f"{name}选择的子应用尚未发布或不存在，只能调用已发布版本", node_id))
        elif refs.subapp_has_cycle and refs.subapp_has_cycle(target_id):
            issues.append(_issue(f"{name}与目标子应用存在间接递归调用，请解除循环引用", node_id))
    elif kind == "export":
        if not config["content"].strip():
            issues.append(_issue(f"{name}还没填要导出的内容", node_id))
        if not config["filename"].strip():
            issues.append(_issue(f"{name}还没填文件名", node_id))
    elif kind == "tool":
        if not config["toolId"]:
            issues.append(_issue(f"{name}还没选工具", node_id))
        elif refs.tool_exists and not refs.tool_exists(config["toolId"]):
            issues.append(_issue(f"{name}选择的工具已被删除，请重新选择", node_id))
    elif kind == "branch":
        if not config["conditions"]:
            issues.append(_issue(f"{name}至少要设置一个条件", node_id))
        for condition in config["conditions"]:
            if not condition["rules"]:
                issues.append(_issue(f"{name}的条件「{condition['label']}」还没写判断规则", node_id))
            for rule in condition["rules"]:
                if not rule["left"].strip():
                    issues.append(_issue(f"{name}的条件「{condition['label']}」有一条规则没选判断对象", node_id))
                elif rule["op"] not in NO_RIGHT_OPERATORS and not rule["right"].strip():
                    issues.append(_issue(f"{name}的条件「{condition['label']}」有一条规则没填比较值", node_id))
    elif kind == "text_join" and not config["template"].strip():
        issues.append(_issue(f"{name}还没写要拼接的内容", node_id))
    elif kind == "reply" and not config["content"].strip():
        issues.append(_issue(f"{name}还没写要回复的内容", node_id))
    elif kind in ("loop", "iteration"):
        check_node_settings(node, issues)
    elif kind == "code" and "def main" not in config["code"]:
        issues.append(_issue(f"{name}的代码里要定义 main 函数", node_id))
    elif kind == "http" and not config["url"].strip():
        issues.append(_issue(f"{name}还没填请求地址", node_id))
    elif kind == "assigner" and not config["assignments"]:
        issues.append(_issue(f"{name}还没写要赋的变量", node_id))
    elif kind == "aggregator" and (not config["groups"] or any(not group["variables"] for group in config["groups"])):
        issues.append(_issue(f"{name}还没选择要聚合的变量", node_id))
    elif kind == "list_op" and not config["source"].strip():
        issues.append(_issue(f"{name}还没填要处理的列表", node_id))


def _check_variables(
    nodes: list[dict],
    in_edges: dict[str, list[dict]],
    ignored: set[str],
    global_keys: set[str],
    issues: list[dict],
    loop_bodies: dict[str, set[str]] | None = None,
    back_into_loop: set[str] | None = None,
) -> None:
    """每一处 {{节点名.字段}} 都要找得到：节点在上游，字段是它的产出。"""
    by_title = {node["title"]: node for node in nodes if node["title"]}
    system_fields = {field for field, _label in SYSTEM_VARIABLES}
    for node in nodes:
        upstream = _ancestors(node["id"], in_edges, ignored)
        # 循环和迭代的入口输入（要处理的内容 / 输入数组 / 初始变量）只在首次进入时求值，不能引用循环体里的节点。
        is_ctrl = node["type"] in ("loop", "iteration")
        before_loop = _ancestors(node["id"], in_edges, ignored | (back_into_loop or set())) if is_ctrl else upstream
        for place, text in NODE_SPECS[node["type"]].texts(node["config"]):
            is_init_place = is_ctrl and (place in ("要处理的内容", "输入数组") or place.startswith("初始变量「"))
            upstream_here = before_loop if is_init_place else upstream
            for namespace, field in VARIABLE_REF.findall(text or ""):
                ref = f"{{{{{namespace}.{field}}}}}"
                if namespace == SYSTEM_NS:
                    if field not in system_fields:
                        issues.append(_issue(f"{_name(node)}的{place}里写了{ref}，但系统变量没有「{field}」", node["id"]))
                elif namespace == GLOBAL_NS:
                    if field not in global_keys:
                        issues.append(_issue(f"{_name(node)}的{place}里写了{ref}，但没有定义全局变量「{field}」", node["id"]))
                else:
                    source = by_title.get(namespace)
                    if source is None:
                        issues.append(_issue(f"{_name(node)}的{place}里写了{ref}，但流程里没有叫「{namespace}」的节点", node["id"]))
                    elif source["id"] not in upstream_here and not (source["id"] == node["id"] and is_ctrl and not is_init_place):
                        issues.append(
                            _issue(f"{_name(node)}的{place}里引用了{ref}，但「{namespace}」不在它前面，运行到这里时还没有这个值", node["id"])
                        )
                    elif field not in node_outputs(source["type"], source["config"]):
                        issues.append(_issue(f"{_name(node)}的{place}里写了{ref}，但「{namespace}」没有「{field}」这个输出", node["id"]))
                    elif problem := loop_variable_problem(source, field, node, loop_bodies or {}):
                        issues.append(_issue(f"{_name(node)}的{place}里写了{ref}：{problem}", node["id"]))


def validate_flow(flow: dict, refs: FlowRefs | None = None) -> list[dict]:
    """检查一份（已通过格式校验的）流程，返回问题列表；空列表表示可以发布。"""
    refs = refs or FlowRefs()
    nodes, edges = flow["nodes"], flow["edges"]
    issues: list[dict] = []
    if not nodes:
        return [_issue("流程里还没有节点：从左侧加号里选择开始方式")]

    by_id = {node["id"]: node for node in nodes}
    entries = [node for node in nodes if node["type"] in ENTRY_TYPES]
    user_inputs = [node for node in entries if node["type"] == "start"]
    placeholders = [node for node in nodes if node["type"] == "start_placeholder"]
    if len(user_inputs) > 1:
        for extra in user_inputs[1:]:
            issues.append(_issue("用户输入只能有一个", extra["id"]))
    if not entries and not placeholders:
        issues.append(_issue("还没选择开始方式：请选用户输入、定时或 Webhook"))
    for item in placeholders:
        issues.append(_issue("还没选定开始方式", item["id"]))
    seen_tokens: dict[str, str] = {}
    for node in nodes:
        if node["type"] != "trigger_webhook":
            continue
        token = str(node["config"].get("token") or "").strip()
        if not token:
            issues.append(_issue(f"{_name(node)}还没有钩子地址", node["id"]))
        elif token in seen_tokens:
            issues.append(_issue("两个 Webhook 用了同一个地址", node["id"]))
        else:
            seen_tokens[token] = node["id"]
    if not any(NODE_SPECS[node["type"]].terminal for node in nodes):
        issues.append(_issue("缺少「结束」节点：流程需要在某处结束（结束或转人工）"))

    seen_titles: dict[str, str] = {}
    for node in nodes:
        title = node["title"].strip()
        if not title:
            issues.append(_issue(f"有一个{NODE_SPECS[node['type']].label}节点没有名称", node["id"]))
        elif any(char in title for char in FORBIDDEN_TITLE_CHARS):
            issues.append(_issue(f"{_name(node)}的名称不能包含 {{ }} 或小数点（它要被别的节点当变量名引用）", node["id"]))
        elif title in seen_titles:
            issues.append(_issue(f"有两个节点都叫「{title}」，名称要唯一，否则变量分不清", node["id"]))
        else:
            seen_titles[title] = node["id"]

    valid_edges: list[dict] = []
    seen_connections: set[tuple[str, str, str]] = set()
    for edge in edges:
        source, target = by_id.get(edge["source"]), by_id.get(edge["target"])
        if source is None or target is None:
            issues.append(_issue("有一条连线指向了不存在的节点，请删掉它", None, edge_id=edge["id"]))
        elif source["id"] == target["id"]:
            issues.append(_issue(f"{_name(source)}不能连到它自己", source["id"], edge_id=edge["id"]))
        elif target["type"] in ENTRY_TYPES or target["type"] == "start_placeholder":
            issues.append(_issue(f"{_name(target)}是流程的入口，不能有连线连进来", source["id"], edge_id=edge["id"]))
        elif source["type"] == "note" or target["type"] == "note":
            issues.append(_issue("便签只写在画布上，不能连进流程", source["id"], edge_id=edge["id"]))
        elif NODE_SPECS[source["type"]].terminal:
            issues.append(_issue(f"{_name(source)}是流程的终点，后面不能再接节点", source["id"], edge_id=edge["id"]))
        elif edge["sourceHandle"] not in node_handles(source["type"], source["config"]):
            issues.append(_issue(f"{_name(source)}有一条连线对应的出口已经不存在了，请删掉它重新连", source["id"], edge_id=edge["id"]))
        elif (key := (source["id"], edge["sourceHandle"], target["id"])) in seen_connections:
            issues.append(_issue(f"{_name(source)}到{_name(target)}有重复的连线", source["id"], edge_id=edge["id"], level="warning"))
        else:
            seen_connections.add(key)
            valid_edges.append(edge)

    out_edges: dict[str, list[dict]] = {}
    in_edges: dict[str, list[dict]] = {}
    for edge in valid_edges:
        out_edges.setdefault(edge["source"], []).append(edge)
        in_edges.setdefault(edge["target"], []).append(edge)

    for node in nodes:
        _check_node_config(node, refs, issues, flow)

    # 孤立 / 够不着的节点。便签和还没选定的入口不参与运行。
    reachable: set[str] = set()
    if entries:
        todo = [node["id"] for node in entries]
        reachable.update(todo)
        while todo:
            for edge in out_edges.get(todo.pop(), []):
                if edge["target"] not in reachable:
                    reachable.add(edge["target"])
                    todo.append(edge["target"])
        for node in nodes:
            if node["id"] in reachable or node["type"] in ENTRY_TYPES or node["type"] in ("note", "start_placeholder"):
                continue
            if not out_edges.get(node["id"]) and not in_edges.get(node["id"]):
                issues.append(_issue(f"{_name(node)}是孤立的，没有连到流程里：请把它接进来，或者删掉", node["id"]))
            else:
                issues.append(_issue(f"从入口出发走不到{_name(node)}：请检查它前面的连线", node["id"]))

    # 死循环：只允许「用户选择」连回前面的节点，以及循环体连回「循环」节点（循环自己数着项数）。
    back_edges: list[dict] = []
    seen_back: set[str] = set()
    for entry in entries:
        for edge in _ordered_back_edges(entry["id"], out_edges):
            if edge["id"] in seen_back:
                continue
            seen_back.add(edge["id"])
            back_edges.append(edge)
    allowed_back: set[str] = set()
    for edge in back_edges:
        source, target = by_id[edge["source"]], by_id[edge["target"]]
        if source["type"] == "choice" or target["type"] in ("loop", "iteration"):
            allowed_back.add(edge["id"])
        else:
            issues.append(
                _issue(
                    f"流程在{_name(source)}和{_name(target)}之间绕圈了，运行起来会死循环。"
                    "要「不满意就重来」的话，请用「用户选择」节点连回去",
                    source["id"],
                    edge_id=edge["id"],
                )
            )

    # 走不通：每个出口都要接下去。
    for node in nodes:
        spec = NODE_SPECS[node["type"]]
        if spec.terminal or node["id"] not in reachable or node["type"] in ("note", "start_placeholder"):
            continue
        handled = {edge["sourceHandle"] for edge in out_edges.get(node["id"], [])}
        for handle in node_handles(node["type"], node["config"]):
            if handle in handled:
                continue
            if handle == DEFAULT_HANDLE:
                issues.append(_issue(f"{_name(node)}后面还没有接下一个节点，流程走到这里就断了", node["id"]))
            else:
                label = _handle_label(node, handle)
                issues.append(_issue(f"{_name(node)}的「{label}」出口还没有接下一个节点", node["id"]))

    global_keys = {item["key"] for item in flow["settings"]["variables"]}
    # 「用户选择」连回前面时，回路上的节点可以引用后面的选择结果（第一次运行时为空，重来时才有值）。
    loop_bodies = check_control_flow(
        flow, out_edges, lambda node_id: _ancestors(node_id, in_edges, {edge["id"] for edge in back_edges}), issues
    )
    back_into_loop = {edge["id"] for edge in back_edges if by_id[edge["target"]]["type"] in ("loop", "iteration")}
    _check_variables(nodes, in_edges, set(), global_keys, issues, loop_bodies, back_into_loop)
    return issues


def _handle_label(node: dict, handle: str) -> str:
    """出口的显示名：分支条件名、选项名或「否则」。"""
    if node["type"] == "branch":
        for condition in node["config"]["conditions"]:
            if condition["id"] == handle:
                return condition["label"]
        return "否则"
    if node["type"] == "choice":
        for option in node["config"]["options"]:
            if option["id"] == handle:
                return option["label"]
    if node["type"] == "classify":
        for category in node["config"]["categories"]:
            if category["id"] == handle:
                return category["label"]
    if node["type"] == "loop":
        return {"body": "循环体", "done": "完成后"}.get(handle, handle)
    if node["type"] == "iteration":
        return {"body": "迭代体", "done": "完成后"}.get(handle, handle)
    return handle


def errors_only(issues: list[dict]) -> list[dict]:
    return [item for item in issues if item["level"] == "error"]
