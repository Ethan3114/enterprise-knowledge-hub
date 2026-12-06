"""解析阶段产出的「文字块」，以及解析相关的公共小工具。

文字块带一点结构信息（标题层级、页码、表格行），
后面「按标题」「按页」「表格按行」这几种切块方式要靠它们。
"""

from dataclasses import dataclass
from pathlib import Path


class ParseError(Exception):
    pass


@dataclass(frozen=True)
class TextBlock:
    text: str
    location: str
    # kind：text 普通文字 / section 一个标题下的内容 / page 一页 / row 表格的一行
    kind: str = "text"
    # section 专用：标题层级（1 最大）和「一级 > 二级」形式的标题路径
    level: int = 0
    title_path: str = ""
    # row 专用：这一行的单元格、表头、表格名前缀（多个 sheet 时用）和行号
    cells: tuple[str, ...] = ()
    header: tuple[str, ...] = ()
    prefix: str = ""
    row_no: int = 0


def read_text(path: Path) -> str:
    """读文本文件：依次尝试几种常见编码，都不行就提示用户另存为 UTF-8。"""
    data = path.read_bytes()
    for encoding in ("utf-8-sig", "utf-8", "gb18030"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise ParseError("文件编码无法识别，请另存为 UTF-8")


@dataclass(frozen=True)
class TextChunk:
    """切好的一个知识片段。context 是父子切分时的「父块」，title_path 是它所在的标题路径。"""

    content: str
    location: str
    token_count: int
    context: str = ""
    title_path: str = ""
