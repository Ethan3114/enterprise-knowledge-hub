"""检索用的内存向量缓存（P2-11）。

以前每次提问都要把知识库里所有分块（连同向量）从数据库读出来，再逐个转成数组。
现在每个知识库只读一次，转成数组存在内存里；知识库内容没变就一直复用。

什么时候作废：数据库里有「知识库版本号」（kb_epoch 表），分块、文档名、文档标签、知识库名一变，
触发器就把对应知识库的版本号加 1。每次检索只做一次很小的查询看版本号，和缓存里记的不一样就重新读。
所以不管是导入、手改分块、删文档还是改标签，都不需要在各处手动「清缓存」，也就不会漏。

内存上限：环境变量 HUB_VECTOR_CACHE_MB（默认 512）。超了就把最久没用的知识库先挤出去。
"""

import os
import threading
from collections import OrderedDict

import numpy as np

from .db import transaction

_LOCK = threading.Lock()
# 知识库编号 → (版本号, 这个知识库的所有分块行, 占用字节数)；OrderedDict 的顺序就是「最近用过」的顺序。
_CACHE: "OrderedDict[str, tuple[int, list[dict], int]]" = OrderedDict()
_STATS = {"hits": 0, "misses": 0, "loads": 0}


def _limit_bytes() -> int:
    try:
        return max(1, int(os.environ.get("HUB_VECTOR_CACHE_MB", "512"))) * 1024 * 1024
    except ValueError:
        return 512 * 1024 * 1024


def _epochs(kb_ids: list[str]) -> dict[str, int]:
    placeholders = ",".join("?" * len(kb_ids))
    with transaction() as connection:
        rows = connection.execute(
            f"SELECT kb_id, n FROM kb_epoch WHERE kb_id IN ({placeholders})", kb_ids
        ).fetchall()
    found = {row["kb_id"]: row["n"] for row in rows}
    return {kb_id: found.get(kb_id, 0) for kb_id in kb_ids}


def _load(kb_id: str) -> tuple[list[dict], int]:
    """从数据库读一个知识库的全部分块；向量转成数组放进行里（原始二进制就不留了，省一半内存）。"""
    from .store import chunk_rows_for

    rows = chunk_rows_for([kb_id])
    size = 0
    for row in rows:
        blob = row.pop("embedding", None)
        row["vector"] = np.frombuffer(blob, dtype=np.float32).copy() if blob else None
        size += (row["vector"].nbytes if row["vector"] is not None else 0) + len(row.get("content") or "") * 3
    return rows, size


def rows_for(kb_ids: list[str]) -> list[dict]:
    """几个知识库的全部分块行（带 vector 数组）。返回的行是共享的，调用方只能读，不能改。"""
    if not kb_ids:
        return []
    epochs = _epochs(kb_ids)
    result: list[dict] = []
    for kb_id in kb_ids:
        with _LOCK:
            cached = _CACHE.get(kb_id)
            if cached is not None and cached[0] == epochs[kb_id]:
                _CACHE.move_to_end(kb_id)
                _STATS["hits"] += 1
                result.extend(cached[1])
                continue
        # 先记版本号再读数据：读的过程中有人改了数据，下次版本号对不上，会自动重读。
        rows, size = _load(kb_id)
        with _LOCK:
            _STATS["misses"] += 1
            _STATS["loads"] += 1
            _CACHE[kb_id] = (epochs[kb_id], rows, size)
            _CACHE.move_to_end(kb_id)
            _evict()
        result.extend(rows)
    return result


def _evict() -> None:
    limit = _limit_bytes()
    while len(_CACHE) > 1 and sum(item[2] for item in _CACHE.values()) > limit:
        _CACHE.popitem(last=False)


def clear() -> None:
    """清空缓存（测试和排查问题用）。"""
    with _LOCK:
        _CACHE.clear()
        _STATS.update(hits=0, misses=0, loads=0)


def stats() -> dict:
    with _LOCK:
        return {
            "knowledgeBases": len(_CACHE),
            "chunks": sum(len(item[1]) for item in _CACHE.values()),
            "bytes": sum(item[2] for item in _CACHE.values()),
            **_STATS,
        }
