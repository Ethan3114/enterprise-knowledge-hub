"""Chat Flow 的变量池：节点跑完后把产出存进来，后面的节点用 {{节点名.字段}} 取用。

  - 节点产出按节点编号存（改名不影响已有结果），取用时按「节点名」找回编号；
  - {{系统.当前日期}}、{{系统.当前时间}}、{{系统.用户名}} 是系统变量；{{全局.xxx}} 是流程设置里的全局变量；
  - 还没跑到（比如分支没走的那一边、第一次进入回路时的「用户选择」）的变量取到空字符串，不报错；
  - 所有值都是字符串，整个变量池是纯 JSON，随运行状态一起存库。
"""

from datetime import datetime

from .flow_nodes import GLOBAL_NS, SYSTEM_NS, VARIABLE_REF


class VariablePool:
    def __init__(self, flow: dict, user_name: str = "", values: dict[str, dict[str, str]] | None = None) -> None:
        self.ids_by_title = {node["title"].strip(): node["id"] for node in flow["nodes"]}
        self.values: dict[str, dict[str, str]] = values if values is not None else {}
        self.user_name = user_name
        self.globals = {item["key"]: item["defaultValue"] for item in flow["settings"]["variables"]}

    def set(self, node_id: str, outputs: dict[str, str]) -> None:
        self.values[node_id] = {key: _text(value) for key, value in outputs.items()}

    def get(self, title: str, field: str) -> str:
        if title == SYSTEM_NS:
            current = datetime.now().astimezone()
            return {
                "当前日期": current.strftime("%Y-%m-%d"),
                "当前时间": current.strftime("%Y-%m-%d %H:%M"),
                "用户名": self.user_name,
            }.get(field, "")
        if title == GLOBAL_NS:
            return self.globals.get(field, "")
        node_id = self.ids_by_title.get(title)
        return self.values.get(node_id or "", {}).get(field, "")

    def render(self, text: str) -> str:
        """把文字里的 {{节点名.字段}} 换成变量池里的值。"""
        return VARIABLE_REF.sub(lambda match: self.get(match.group(1).strip(), match.group(2).strip()), text or "")


def _text(value: object) -> str:
    if value is None:
        return ""
    return value if isinstance(value, str) else str(value)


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
    if op in {"gt", "lt"}:
        try:
            a, b = float(left), float(right)
        except ValueError:
            a, b = left, right  # type: ignore[assignment]
        return a > b if op == "gt" else a < b  # type: ignore[operator]
    return False
