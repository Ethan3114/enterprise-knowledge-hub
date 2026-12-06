"""内置工具（代码实现）。

「订单查询 / 客户查询 / 创建售后工单」三个演示工具读写 demo_data.py 里的本地假数据，
所以演示智能客服不需要任何外部服务。以后接真实系统时，把它们换成 HTTP 工具即可。

每个内置工具有：key（调用名）、name（显示名）、description（给模型看的说明）、
parameters（参数表）、side_effect（会改数据，默认需要用户确认）、run（执行函数）。
"""

from collections.abc import Callable
from dataclasses import dataclass

from . import demo_data


@dataclass(frozen=True)
class SystemTool:
    key: str
    name: str
    description: str
    parameters: list[dict]
    side_effect: bool
    run: Callable[[dict, str], dict]
    summarize: Callable[[dict], str]


def _param(name: str, description: str, *, required: bool = True, kind: str = "string", enum: list[str] | None = None):
    return {"name": name, "type": kind, "required": required, "description": description, "enum": enum or []}


def _order_query(args: dict, _actor: str) -> dict:
    return demo_data.find_order(args["order_no"])


def _customer_lookup(args: dict, _actor: str) -> dict:
    return demo_data.find_customer(args["phone"])


def _ticket_create(args: dict, actor: str) -> dict:
    return demo_data.create_ticket(
        args["order_no"], args["issue_type"], args["description"], args.get("contact", ""), actor
    )


SYSTEM_TOOLS: list[SystemTool] = [
    SystemTool(
        key="order_query",
        name="订单查询",
        description="按订单号查询订单的商品、金额、状态、快递和运单号。用户问订单进度、物流、发货时调用。",
        parameters=[_param("order_no", "订单号，形如 SO20261001")],
        side_effect=False,
        run=_order_query,
        summarize=lambda result: f"{result['状态']}，{result['快递']} {result['运单号']}".strip(),
    ),
    SystemTool(
        key="customer_lookup",
        name="客户查询",
        description="按手机号查询客户的姓名、会员等级、积分和最近的订单。用户没给订单号、只给了手机号时调用。",
        parameters=[_param("phone", "客户手机号，11 位数字")],
        side_effect=False,
        run=_customer_lookup,
        summarize=lambda result: f"{result['姓名']}，{result['会员等级']}，{len(result['最近订单'])} 个订单",
    ),
    SystemTool(
        key="ticket_create",
        name="创建售后工单",
        description="为某个订单创建售后工单（物流延迟、商品破损、退款申请等）。这是会写入数据的操作，调用前务必已经问清订单号和问题。",
        parameters=[
            _param("order_no", "要处理的订单号"),
            _param("issue_type", "问题类型", enum=["物流延迟", "商品破损", "退款申请", "其他"]),
            _param("description", "问题的具体描述"),
            _param("contact", "客户联系方式（手机号），可不填", required=False),
        ],
        side_effect=True,
        run=_ticket_create,
        summarize=lambda result: f"已创建工单 {result['工单号']}",
    ),
]


def get_system_tool(key: str) -> SystemTool | None:
    return next((item for item in SYSTEM_TOOLS if item.key == key), None)
