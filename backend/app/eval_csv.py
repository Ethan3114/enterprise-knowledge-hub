"""评测题的 CSV 导入：把一段 CSV 文字解析成用例。

表头认中文也认英文，列的顺序随意，只有「问题」是必须的：
  名称 / name          用例名（不写就用问题的前 30 个字）
  问题 / question      要问应用的话
  期望要点 / expected   给模型裁判看的参考答案要点
  必须包含 / contains   回答里必须出现的关键词，多个用 | 或 ； 隔开
  不得包含 / not_contains
  期望来源 / source     期望引用的文档名（包含即可）
  必须有引用 / has_citation   是 / 否
  调用工具 / tool       期望调用的工具名
  转人工 / handoff      是（应该转人工）/ 否（不应该转人工）/ 留空（不检查）
"""

import csv
import io
import re

from .errors import AppError
from .eval_store import clean_case

MAX_ROWS = 200

HEADERS = {
    "name": {"名称", "用例名", "name"},
    "input": {"问题", "输入", "question", "input"},
    "expected": {"期望要点", "期望回答", "期望", "expected"},
    "contains": {"必须包含", "包含", "关键词", "contains"},
    "not_contains": {"不得包含", "不能包含", "not_contains"},
    "source": {"期望来源", "来源", "source"},
    "has_citation": {"必须有引用", "有引用", "has_citation", "citation"},
    "tool": {"调用工具", "工具", "tool"},
    "handoff": {"转人工", "handoff"},
}
YES = {"是", "y", "yes", "true", "1", "需要", "应该"}
NO = {"否", "n", "no", "false", "0", "不需要", "不应该"}
SPLIT = re.compile(r"[|；;]")


def _canonical(header: str) -> str | None:
    text = header.strip().lstrip("\ufeff").lower()
    for key, names in HEADERS.items():
        if text in {name.lower() for name in names}:
            return key
    return None


def _split(value: str) -> list[str]:
    return [item.strip() for item in SPLIT.split(value) if item.strip()]


def parse_csv(text: str) -> tuple[list[dict], list[str]]:
    """返回 (整理好的用例列表, 出错的行说明)。整份文件格式不对时直接抛错。"""
    text = text.lstrip("\ufeff")
    if not text.strip():
        raise AppError("CSV 内容是空的")
    first_line = text.splitlines()[0]
    delimiter = "\t" if first_line.count("\t") > first_line.count(",") else ","
    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    try:
        header_row = next(reader)
    except StopIteration as error:
        raise AppError("CSV 内容是空的") from error
    columns = {index: _canonical(name) for index, name in enumerate(header_row)}
    if "input" not in columns.values():
        raise AppError("CSV 第一行必须是表头，并且要有「问题」这一列")
    cases: list[dict] = []
    errors: list[str] = []
    for number, row in enumerate(reader, start=2):
        if not any(cell.strip() for cell in row):
            continue
        if len(cases) + len(errors) >= MAX_ROWS:
            errors.append(f"最多一次导入 {MAX_ROWS} 行，后面的行已忽略")
            break
        cells = {columns[index]: cell.strip() for index, cell in enumerate(row) if columns.get(index)}
        assertions = [{"type": "contains", "value": item} for item in _split(cells.get("contains", ""))]
        assertions += [{"type": "not_contains", "value": item} for item in _split(cells.get("not_contains", ""))]
        for item in _split(cells.get("source", "")):
            assertions.append({"type": "source_hit", "value": item})
        if cells.get("has_citation", "").lower() in YES:
            assertions.append({"type": "has_citation", "value": ""})
        for item in _split(cells.get("tool", "")):
            assertions.append({"type": "tool_called", "value": item})
        handoff = cells.get("handoff", "").lower()
        if handoff in YES:
            assertions.append({"type": "handoff", "value": ""})
        elif handoff in NO:
            assertions.append({"type": "no_handoff", "value": ""})
        try:
            cases.append(
                clean_case(
                    {
                        "name": cells.get("name", ""),
                        "input": cells.get("input", ""),
                        "expected": cells.get("expected", ""),
                        "assertions": assertions,
                    }
                )
            )
        except AppError as error:
            errors.append(f"第 {number} 行：{error.message}")
    return cases, errors
