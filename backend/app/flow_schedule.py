"""定时触发用的 Cron。

可视化配置（每小时、每天、每周、每月）会先换成 5 段 Cron，调度时只认这一串。
星期和 Cron 一致：0 是周日，1 是周一。日和星期都写了具体值时，满足其中一个就到点（Cron 的惯例）。
"""

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


def cron_expression_of(
    mode: str, frequency: str, minute: int, time: str, weekdays: list[int], month_days: list[int], cron_expression: str,
) -> str:
    """把节点上的配置收成 5 段 Cron。可视化配置不合法时返回空串。"""
    if mode == "cron":
        return (cron_expression or "").strip()
    hour_text, minute_text = (time or "09:00").split(":", 1)
    hour, mins = int(hour_text), int(minute_text)
    if frequency == "hourly":
        return f"{int(minute)} * * * *"
    if frequency == "weekly":
        if not weekdays:
            return ""
        days = ",".join(str(int(day)) for day in weekdays)
        return f"{mins} {hour} * * {days}"
    if frequency == "monthly":
        if not month_days:
            return ""
        days = ",".join(str(int(day)) for day in month_days)
        return f"{mins} {hour} {days} * *"
    return f"{mins} {hour} * * *"


def describe_schedule_error(
    mode: str, frequency: str, minute: int, time: str, weekdays: list[int], month_days: list[int],
    cron_expression: str, timezone: str,
) -> str:
    """配置不能执行时返回中文原因，能执行返回空串。"""
    try:
        ZoneInfo(timezone)
    except ZoneInfoNotFoundError:
        return "时区无法识别"
    if mode == "visual" and frequency == "weekly" and not weekdays:
        return "每周至少选一天"
    if mode == "visual" and frequency == "monthly" and not month_days:
        return "每月至少选一天"
    expression = cron_expression_of(mode, frequency, minute, time, weekdays, month_days, cron_expression)
    if not expression:
        return "请填写 Cron，5 段，例如 0 9 * * 1"
    if not cron_is_valid(expression):
        return "Cron 不对，需要 5 段，例如 0 9 * * 1"
    if next_fire(expression, timezone) is None:
        return "这个时间在未来一年里不会执行"
    return ""


def effective_cron(config: dict) -> str:
    """已保存的节点配置（驼峰键）对应的 Cron。"""
    return cron_expression_of(
        str(config.get("mode") or "visual"),
        str(config.get("frequency") or "daily"),
        int(config.get("minute") or 0),
        str(config.get("time") or "09:00"),
        [int(day) for day in (config.get("weekdays") or [])],
        [int(day) for day in (config.get("monthDays") or [])],
        str(config.get("cronExpression") or ""),
    )


def cron_is_valid(expression: str) -> bool:
    parts = expression.split()
    if len(parts) != 5:
        return False
    limits = ((0, 59), (0, 23), (1, 31), (1, 12), (0, 7))
    return all(_field_ok(part, low, high) for part, (low, high) in zip(parts, limits))


def cron_matches(expression: str, moment: datetime) -> bool:
    """moment 已经在目标时区里。只比较到分钟。"""
    parts = expression.split()
    if len(parts) != 5:
        return False
    cron_dow = (moment.weekday() + 1) % 7
    if not _field_matches(parts[0], moment.minute, 0, 59):
        return False
    if not _field_matches(parts[1], moment.hour, 0, 23):
        return False
    if not _field_matches(parts[3], moment.month, 1, 12):
        return False
    dom_any, dow_any = parts[2] == "*", parts[4] == "*"
    dom_ok = _field_matches(parts[2], moment.day, 1, 31)
    dow_ok = _field_matches(parts[4], cron_dow, 0, 7)
    if dom_any and dow_any:
        return True
    if dom_any:
        return dow_ok
    if dow_any:
        return dom_ok
    return dom_ok or dow_ok


def next_fire(expression: str, timezone: str, start: datetime | None = None) -> datetime | None:
    """从 start 的下一分钟起，找未来一年里第一次到点的时间。"""
    if not cron_is_valid(expression):
        return None
    zone = ZoneInfo(timezone)
    moment = (start or datetime.now().astimezone()).astimezone(zone).replace(second=0, microsecond=0)
    moment += timedelta(minutes=1)
    limit = moment + timedelta(days=366)
    while moment < limit:
        if cron_matches(expression, moment):
            return moment
        moment += timedelta(minutes=1)
    return None


def _field_ok(part: str, low: int, high: int) -> bool:
    if not part:
        return False
    try:
        for piece in part.split(","):
            _piece_bounds(piece, low, high)
        return True
    except ValueError:
        return False


def _piece_bounds(piece: str, low: int, high: int) -> None:
    step = 1
    body = piece
    if "/" in piece:
        body, step_text = piece.split("/", 1)
        step = int(step_text)
        if step <= 0:
            raise ValueError
    if body == "*":
        return
    if "-" in body:
        left, right = body.split("-", 1)
        start, stop = int(left), int(right)
    else:
        start = stop = int(body)
    if start < low or stop > high or start > stop:
        raise ValueError


def _field_matches(part: str, value: int, low: int, high: int) -> bool:
    if part == "*":
        return True
    for piece in part.split(","):
        if _piece_matches(piece, value, low, high):
            return True
    # Cron 里 7 也表示周日。
    if high == 7 and value == 0:
        return _field_matches(part, 7, low, high)
    return False


def _piece_matches(piece: str, value: int, low: int, high: int) -> bool:
    step = 1
    body = piece
    if "/" in piece:
        body, step_text = piece.split("/", 1)
        step = int(step_text)
        if step <= 0:
            return False
    if body == "*":
        start = low
        return (value - start) % step == 0 and low <= value <= high
    if "-" in body:
        left, right = body.split("-", 1)
        start, stop = int(left), int(right)
    else:
        start = stop = int(body)
    if value < start or value > stop:
        return False
    return (value - start) % step == 0
