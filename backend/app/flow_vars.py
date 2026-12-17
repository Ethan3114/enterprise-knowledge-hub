"""Chat Flow 的变量池：节点跑完后把产出存进来，后面的节点用 {{节点名.字段}} 取用。

  - 节点产出按节点编号存（改名不影响已有结果），取用时按「节点名」找回编号；
  - {{系统.当前日期}}、{{系统.当前时间}}、{{系统.用户名}}，以及用户、应用、流程、运行、对话编号是系统变量；
    {{全局.xxx}} 是流程设置里的全局变量；
  - 还没跑到（比如分支没走的那一边、第一次进入回路时的「用户选择」）的变量取到空字符串，不报错；
  - 池里按字符串保存，方便写进运行记录。数字 0 会写成 "0"，对象和数组写成 JSON，不能变成 Python 的字面量。
"""

import json
from datetime import datetime

from .flow_nodes import GLOBAL_NS, SYSTEM_NS, VARIABLE_REF


class VariablePool:
    def __init__(self, flow: dict, user_name: str = "", values: dict[str, dict[str, str]] | None = None,
                 system: dict | None = None) -> None:
        self.ids_by_title = {node["title"].strip(): node["id"] for node in flow["nodes"]}
        self.values: dict[str, dict[str, str]] = values if values is not None else {}
        self.user_name = user_name
        self.system = system or {}
        self.globals = {item["key"]: item["defaultValue"] for item in flow["settings"]["variables"]}

    def set(self, node_id: str, outputs: dict[str, object]) -> None:
        self.values[node_id] = {key: _text(value) for key, value in outputs.items()}

    def get(self, title: str, field: str) -> str:
        if title == SYSTEM_NS:
            current = datetime.now().astimezone()
            user_id = str(self.system.get("user_id") or "")
            app_id = str(self.system.get("app_id") or "")
            run_id = str(self.system.get("workflow_run_id") or "")
            conversation_id = str(self.system.get("conversation_id") or "")
            count = self.system.get("dialogue_count")
            count_text = str(count) if isinstance(count, int) and not isinstance(count, bool) else "0"
            stamp = str(int(current.timestamp()))
            # 中台一个应用只有一份流程，所以流程编号和应用编号相同。
            return {
                "当前日期": current.strftime("%Y-%m-%d"),
                "当前时间": current.strftime("%Y-%m-%d %H:%M"),
                "用户名": self.user_name,
                "用户编号": user_id, "user_id": user_id, "sys.user_id": user_id,
                "应用编号": app_id, "app_id": app_id, "sys.app_id": app_id,
                "流程编号": app_id, "workflow_id": app_id, "sys.workflow_id": app_id,
                "运行编号": run_id, "workflow_run_id": run_id, "sys.workflow_run_id": run_id,
                "对话编号": conversation_id, "conversation_id": conversation_id, "sys.conversation_id": conversation_id,
                "对话轮次": count_text, "dialogue_count": count_text, "sys.dialogue_count": count_text,
                "时间戳": stamp, "timestamp": stamp, "sys.timestamp": stamp,
            }.get(field, "")
        if title == GLOBAL_NS:
            return self.globals.get(field, "")
        node_id = self.ids_by_title.get(title)
        return self.values.get(node_id or "", {}).get(field, "")

    def render(self, text: str) -> str:
        """把文字里的 {{节点名.字段}} 换成变量池里的值。"""
        return VARIABLE_REF.sub(lambda match: self.get(match.group(1).strip(), match.group(2).strip()), text or "")


def _text(value: object) -> str:
    """模板和运行记录只存字符串。0 保留成 "0"；对象和数组用 JSON，避免引号被改成 Python 格式。"""
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def compare(left: str, op: str, right: str) -> bool:
    """条件分支里的一条规则：左值 op 右值。大于/小于优先按数字比，不是数字就按文字比。"""
    if op == "empty":
        return not left.strip()
    if op == "not_empty":
        return bool(left.strip())
    if op == "eq":
        return left.strip() == right.strip()
    if op == "ne":
        return left.strip() != right.strip()
    if op == "contains":
        return right in left
    if op == "not_contains":
        return right not in left
    if op == "starts_with":
        return left.strip().startswith(right.strip())
    if op in {"gt", "gte", "lt", "lte"}:
        try:
            a, b = float(left), float(right)
        except ValueError:
            a, b = left, right  # type: ignore[assignment]
        if op == "gt":
            return a > b  # type: ignore[operator]
        if op == "gte":
            return a >= b  # type: ignore[operator]
        if op == "lt":
            return a < b  # type: ignore[operator]
        return a <= b  # type: ignore[operator]
    return False


def system_context(plan: object, state: dict, run_id: str = "") -> dict:
    """这一轮能填进系统变量的编号。流程编号和应用编号相同，因为一个应用只有一份流程。"""
    user = getattr(plan, "user", None)
    app = getattr(plan, "app", None) or {}
    turns = state.get("turns") if isinstance(state, dict) else 0
    if isinstance(turns, bool) or not isinstance(turns, int):
        turns = 0
    return {
        "user_id": getattr(user, "id", "") or "",
        "app_id": str(app.get("id") or "") if isinstance(app, dict) else "",
        "workflow_run_id": run_id or "",
        "conversation_id": str(getattr(plan, "conversation_id", "") or ""),
        "dialogue_count": turns,
    }
