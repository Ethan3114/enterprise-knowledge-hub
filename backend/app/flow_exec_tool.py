"""调用工具节点的执行。复用工具库的 run_tool，所以 HTTP 工具的防内网访问、密钥引用、调用记录都一样。"""

from collections.abc import Iterator

from .errors import AppError
from .flow_exec_common import ExecContext, NodeResult, clip
from .store_tools import tools_by_ids
from .tool_runner import needs_confirm_by_default, run_tool

SKIPPED = "【调试】这个工具需要用户确认，调试和评测时不会真正执行。"
GUEST_SKIPPED = "匿名访问不能执行会修改数据的操作，这一步已跳过。"
DENIED = "用户取消了这次操作，没有执行。"


def load_tool(node: dict) -> dict:
    tool_id = node["config"]["toolId"]
    tool = tools_by_ids([tool_id] if tool_id else []).get(tool_id or "")
    if tool is None:
        raise AppError("选择的工具已被删除")
    if not tool["enabled"]:
        raise AppError(f"工具「{tool['name']}」已被停用")
    return tool


def tool_args(ctx: ExecContext, node: dict) -> dict:
    return {key: ctx.pool.render(value) for key, value in node["config"]["args"].items()}


def guest_policy(ctx: ExecContext) -> str | None:
    """匿名访问（分享链接 / 对外 API）时，会改数据的工具怎么处理：off 不执行 / confirm 必须访问者确认。非匿名返回 None。"""
    guest = ctx.state.get("guest")
    return guest["writeTools"] if guest else None


def run_tool_node(ctx: ExecContext, node: dict, *, approved: bool | None = None) -> Iterator[dict]:
    """approved：None 表示节点没要求确认；True 用户点了确认；False 用户取消。"""
    tool = load_tool(node)
    args = tool_args(ctx, node)
    if approved is False:
        return NodeResult({"结果": DENIED}, detail="用户取消，未执行", output=DENIED)
    if approved is None and guest_policy(ctx) == "off" and needs_confirm_by_default(tool):
        return NodeResult({"结果": GUEST_SKIPPED}, detail="匿名访问：未执行", output=GUEST_SKIPPED)
    if node["config"]["confirm"] and approved is None and (ctx.debug or ctx.auto):
        return NodeResult({"结果": SKIPPED}, detail="调试模式：未真正执行", output=SKIPPED)
    user = ctx.user
    result = run_tool(
        tool, args,
        app_id=ctx.plan.app["id"],
        user_id=user.id if user else None,
        actor=user.name if user else "",
        source="flow",
        credential_id=node["config"].get("credentialId"),
    )
    if not result.ok:
        raise AppError(f"工具「{tool['name']}」调用失败：{clip(result.error or result.summary, 120)}")
    outputs: dict[str, object] = {"结果": result.output}
    if isinstance(result.data, dict):
        for key, value in result.data.items():
            if key != "结果":
                outputs[key] = value
    return NodeResult(outputs, detail=result.summary, output=clip(result.output))
    yield
