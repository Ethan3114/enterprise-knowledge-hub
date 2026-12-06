"""逐文件的切块设置。

知识库有一套「默认」切块设置；每个文件可以只改其中几项（比如这个 PDF 按页切、那个表格 5 行一块），
没改的项沿用知识库默认。文件上只保存「改过的那几项」，知识库默认以后变了，没改过的文件会跟着变。
"""

import json

from .chunking import CHUNK_METHODS
from .errors import AppError

# 允许出现在切块设置里的键（驼峰，和页面一致）。
KEYS = ("method", "chunkSize", "chunkOverlap", "childChunkSize", "rowsPerChunk", "headerAsContext")

METHOD_LABELS = {
    "recursive": "递归切分",
    "fixed": "固定长度",
    "parent_child": "父子切分",
    "semantic": "语义切分",
    "heading": "按标题",
    "page": "按页",
    "table_row": "表格按行",
}


def knowledge_base_defaults(row) -> dict:
    """知识库的默认切块设置。"""
    return {
        "method": row["chunk_method"],
        "chunkSize": int(row["chunk_size"]),
        "chunkOverlap": int(row["chunk_overlap"]),
        "childChunkSize": int(row["child_chunk_size"]),
        "rowsPerChunk": int(row["rows_per_chunk"]),
        "headerAsContext": bool(row["header_as_context"]),
    }


def stored_override(raw: str) -> dict:
    """读出文件上保存的「改过的几项」，没有就是空字典。"""
    if not raw:
        return {}
    try:
        value = json.loads(raw)
    except json.JSONDecodeError:
        return {}
    return {key: value[key] for key in KEYS if isinstance(value, dict) and key in value}


def resolve(knowledge_base_row, override: dict | None) -> dict:
    """默认设置 + 文件上改过的几项 = 这个文件实际使用的完整设置。"""
    merged = knowledge_base_defaults(knowledge_base_row)
    for key, value in (override or {}).items():
        if key in KEYS and value is not None:
            merged[key] = value
    return merged


def _int(value: object, label: str, low: int, high: int) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise AppError(f"{label}需要是整数")
    if not low <= value <= high:
        raise AppError(f"{label}需要在 {low} 到 {high} 之间")
    return value


def validate_override(knowledge_base_row, raw: object) -> dict:
    """检查页面传来的切块设置，返回清理后的「改过的几项」。不合法时抛出中文错误。"""
    if raw is None:
        return {}
    if not isinstance(raw, dict):
        raise AppError("切块设置格式不对")
    unknown = set(raw) - set(KEYS)
    if unknown:
        raise AppError(f"不认识的切块设置：{'、'.join(sorted(unknown))}")
    cleaned: dict = {}
    if raw.get("method") is not None:
        if raw["method"] not in CHUNK_METHODS:
            raise AppError("请选择切分方式")
        cleaned["method"] = raw["method"]
    if raw.get("chunkSize") is not None:
        cleaned["chunkSize"] = _int(raw["chunkSize"], "分块大小", 100, 4000)
    if raw.get("chunkOverlap") is not None:
        cleaned["chunkOverlap"] = _int(raw["chunkOverlap"], "重叠长度", 0, 1000)
    if raw.get("childChunkSize") is not None:
        cleaned["childChunkSize"] = _int(raw["childChunkSize"], "子块大小", 50, 2000)
    if raw.get("rowsPerChunk") is not None:
        cleaned["rowsPerChunk"] = _int(raw["rowsPerChunk"], "每块行数", 1, 50)
    if raw.get("headerAsContext") is not None:
        if not isinstance(raw["headerAsContext"], bool):
            raise AppError("「带列名」只能是开或关")
        cleaned["headerAsContext"] = raw["headerAsContext"]
    # 几项合起来才有意义的关系，要用合并后的完整设置来检查。
    full = resolve(knowledge_base_row, cleaned)
    if full["chunkOverlap"] >= full["chunkSize"]:
        raise AppError("分块重叠长度必须小于分块大小")
    if full["method"] == "parent_child" and not 50 <= full["childChunkSize"] < full["chunkSize"]:
        raise AppError("子块大小要小于分块大小，并且至少 50")
    return cleaned
