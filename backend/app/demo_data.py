"""演示用的订单、客户和售后工单（本地假数据）。

「智能客服 Agent」的内置工具读写这几张表，所以演示不依赖任何外部系统。
数据只在表是空的时候写入一次；「清除原型数据」会把它们恢复成初始状态。
"""

from .db import transaction
from .errors import AppError
from .store import now

CUSTOMERS = [
    ("13800000001", "张三", "黄金会员", 1860),
    ("13800000002", "李四", "普通会员", 320),
    ("13800000003", "王五", "钻石会员", 9420),
]

# 订单号、手机号、商品、金额、状态、快递公司、运单号、下单时间、备注
ORDERS = [
    ("SO20261001", "13800000001", "ES-200 储能柜", 12800.0, "已发货", "顺丰速运", "SF1234567890", "2026-12-01 10:20", "预计 12 月 8 日送达"),
    ("SO20261002", "13800000001", "智能插座（2 只装）", 138.0, "已签收", "中通快递", "ZT9988776655", "2026-11-20 16:05", "11 月 24 日已签收"),
    ("SO20261003", "13800000002", "光伏逆变器 5kW", 6980.0, "待发货", "", "", "2026-12-05 09:12", "仓库备货中，预计 48 小时内发出"),
    ("SO20261004", "13800000003", "ES-200 储能柜", 12800.0, "退款中", "京东物流", "JD5566778899", "2026-11-28 14:40", "客户申请退货，等待仓库验收"),
    ("SO20261005", "13800000002", "充电线 Type-C", 29.0, "已取消", "", "", "2026-12-02 20:30", "客户取消，已原路退款"),
]


def seed_demo_data() -> None:
    """表是空的才写入，已经有数据（包括用户演示时新建的工单）不会被覆盖。"""
    with transaction() as connection:
        if connection.execute("SELECT 1 FROM demo_orders LIMIT 1").fetchone():
            return
        connection.executemany("INSERT INTO demo_customers(phone, name, level, points) VALUES (?, ?, ?, ?)", CUSTOMERS)
        connection.executemany(
            """
            INSERT INTO demo_orders(order_no, phone, product, amount, status, carrier, tracking_no, ordered_at, note)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            ORDERS,
        )


def reset_demo_data() -> None:
    """清掉全部演示数据（含新建的工单）并恢复初始状态。"""
    with transaction() as connection:
        for table in ("demo_tickets", "demo_orders", "demo_customers"):
            connection.execute(f"DELETE FROM {table}")
    seed_demo_data()


def find_order(order_no: str) -> dict:
    with transaction() as connection:
        row = connection.execute(
            """
            SELECT demo_orders.*, demo_customers.name AS customer_name
            FROM demo_orders LEFT JOIN demo_customers ON demo_customers.phone = demo_orders.phone
            WHERE demo_orders.order_no = ?
            """,
            (order_no.strip().upper(),),
        ).fetchone()
    if row is None:
        raise AppError(f"没有找到订单 {order_no}")
    return {
        "订单号": row["order_no"],
        "客户": row["customer_name"] or "",
        "商品": row["product"],
        "金额": row["amount"],
        "状态": row["status"],
        "快递": row["carrier"] or "暂无",
        "运单号": row["tracking_no"] or "暂无",
        "下单时间": row["ordered_at"],
        "备注": row["note"],
    }


def find_customer(phone: str) -> dict:
    with transaction() as connection:
        customer = connection.execute("SELECT * FROM demo_customers WHERE phone = ?", (phone.strip(),)).fetchone()
        if customer is None:
            raise AppError(f"没有找到手机号 {phone} 对应的客户")
        orders = connection.execute(
            "SELECT order_no, product, status FROM demo_orders WHERE phone = ? ORDER BY ordered_at DESC", (phone.strip(),)
        ).fetchall()
    return {
        "姓名": customer["name"],
        "会员等级": customer["level"],
        "积分": customer["points"],
        "最近订单": [f"{row['order_no']}（{row['product']}，{row['status']}）" for row in orders],
    }


def create_ticket(order_no: str, issue_type: str, description: str, contact: str, created_by: str) -> dict:
    """新建售后工单。工单号形如 TK20261206001（当天的第几张）。"""
    order = find_order(order_no)
    stamp = now()
    day = stamp[:10].replace("-", "")
    with transaction() as connection:
        count = connection.execute(
            "SELECT COUNT(*) AS total FROM demo_tickets WHERE ticket_no LIKE ?", (f"TK{day}%",)
        ).fetchone()["total"]
        ticket_no = f"TK{day}{count + 1:03d}"
        connection.execute(
            """
            INSERT INTO demo_tickets(ticket_no, order_no, issue_type, description, contact, status, created_by, created_at)
            VALUES (?, ?, ?, ?, ?, '待处理', ?, ?)
            """,
            (ticket_no, order["订单号"], issue_type, description, contact, created_by, stamp),
        )
    return {"工单号": ticket_no, "订单号": order["订单号"], "问题类型": issue_type, "状态": "待处理", "说明": "客服会在 24 小时内联系你"}


def list_tickets() -> list[dict]:
    with transaction() as connection:
        rows = connection.execute("SELECT * FROM demo_tickets ORDER BY created_at DESC, rowid DESC").fetchall()
    return [dict(row) for row in rows]
