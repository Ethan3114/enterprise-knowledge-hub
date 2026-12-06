"""三种「看文档结构」的切块方式：按标题、按页、表格按行。

它们都用解析阶段留下的结构信息（TextBlock.kind）：
  - 按标题：一个标题下的内容一块，太长再按长度细切；
  - 按页：一页一块，太长再细切；
  - 表格按行：每 N 行合成一块，可以选择是否在每行前带上列名。
没有对应结构的内容（比如按标题切 PDF）会退回普通的递归切分，不会丢内容。
"""

from collections.abc import Callable

from .blocks import TextBlock, TextChunk
from .textutil import count_tokens

Splitter = Callable[[str], list[str]]


def _chunk(content: str, location: str, title_path: str = "") -> TextChunk | None:
    content = content.strip()
    if not content:
        return None
    return TextChunk(content, location, count_tokens(content), title_path=title_path)


def _whole_or_split(block: TextBlock, chunk_size: int, split: Splitter) -> list[TextChunk]:
    """一个结构块尽量整块保留；超过目标长度才按长度细切，细切出来的片段继承同一个标题路径。"""
    pieces = [block.text] if count_tokens(block.text) <= chunk_size else split(block.text)
    chunks = [_chunk(piece, block.location, block.title_path) for piece in pieces]
    return [chunk for chunk in chunks if chunk is not None]


def structure_chunks(
    method: str,
    blocks: list[TextBlock],
    chunk_size: int,
    split: Splitter,
    *,
    rows_per_chunk: int = 1,
    header_as_context: bool = True,
) -> list[TextChunk]:
    whole_kind = {"heading": "section", "page": "page"}.get(method)
    chunks: list[TextChunk] = []
    group: list[TextBlock] = []

    def flush_rows() -> None:
        if group:
            chunks.extend(_row_group_chunks(group, chunk_size, split, header_as_context))
            group.clear()

    for block in blocks:
        if method == "table_row" and block.kind == "row":
            if group and group[0].prefix != block.prefix:
                flush_rows()
            group.append(block)
            if len(group) >= rows_per_chunk:
                flush_rows()
            continue
        flush_rows()
        if block.kind == "section" and _only_headings(block.text):
            # 只有标题没有正文的段落（比如文档大标题）不单独成块，它的名字已经在子块的标题路径里了
            continue
        if block.kind == whole_kind:
            chunks.extend(_whole_or_split(block, chunk_size, split))
        else:
            chunks.extend(_split_only(block, split))
    flush_rows()
    return chunks


def _only_headings(text: str) -> bool:
    lines = [line for line in text.splitlines() if line.strip()]
    return bool(lines) and all(line.lstrip().startswith("#") for line in lines)


def _split_only(block: TextBlock, split: Splitter) -> list[TextChunk]:
    chunks = [_chunk(piece, block.location, block.title_path) for piece in split(block.text)]
    return [chunk for chunk in chunks if chunk is not None]


def _row_group_chunks(rows: list[TextBlock], chunk_size: int, split: Splitter, header_as_context: bool) -> list[TextChunk]:
    """把相邻的几行合成一块。位置写成「第3-7行」；合起来太长就再细切。"""
    lines = []
    for row in rows:
        if header_as_context or not row.header:
            lines.append(row.text)
        else:
            lines.append("；".join(cell for cell in row.cells if cell))
    first, last = rows[0], rows[-1]
    location = first.location if first is last else f"{first.prefix}第{first.row_no}-{last.row_no}行"
    text = "\n".join(lines)
    pieces = [text] if count_tokens(text) <= chunk_size else split(text)
    chunks = [_chunk(piece, location) for piece in pieces]
    return [chunk for chunk in chunks if chunk is not None]
