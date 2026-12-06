"""限流：滑动窗口计数，存在内存里（本机单进程部署够用）。

「窗口」里最多允许 limit 次；超了就拒绝，并告诉对方还要等几秒（Retry-After）。
用途：对外 API 每个密钥每分钟最多几次；API 认证失败（猜密钥）、分享链接每个访问者每分钟最多几次。
"""

import threading
import time
from collections import deque

_LOCK = threading.Lock()
_BUCKETS: dict[str, deque] = {}
MAX_BUCKETS = 20000


def hit(key: str, limit: int, window: float = 60.0) -> tuple[bool, int]:
    """记一次访问。返回 (是否放行, 被拒绝时还要等几秒)。放行才计数。"""
    moment = time.monotonic()
    with _LOCK:
        bucket = _BUCKETS.setdefault(key, deque())
        while bucket and moment - bucket[0] >= window:
            bucket.popleft()
        if len(bucket) >= limit:
            return False, max(1, int(window - (moment - bucket[0])) + 1)
        bucket.append(moment)
        if len(_BUCKETS) > MAX_BUCKETS:
            _prune(moment, window)
        return True, 0


def peek(key: str, limit: int, window: float = 60.0) -> bool:
    """只看是否已经超限，不计数（用来判断「认证失败太多」）。"""
    moment = time.monotonic()
    with _LOCK:
        bucket = _BUCKETS.get(key)
        if not bucket:
            return False
        while bucket and moment - bucket[0] >= window:
            bucket.popleft()
        return len(bucket) >= limit


def _prune(moment: float, window: float) -> None:
    for name in [name for name, bucket in _BUCKETS.items() if not bucket or moment - bucket[-1] >= window]:
        del _BUCKETS[name]


def reset() -> None:
    with _LOCK:
        _BUCKETS.clear()
