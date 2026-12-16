"""把已经抽出的文字、表和图，收成能检索、也能交给模型的片段。

知枢现在的文章切分会按句号剪开 Markdown 表和 HTML 表，列名就丢了。
这里不走那条路。每一行表都写成「列名：格子」，和图分开保存。

几条已经定下的规则：
- 空格子写成 /。完全留空容易看成漏格。
- 格子里已有的字原样留下。「r~」后面是图，就不要补后半句。来源里写着「未定」也不改成 /。
- 「并入左格」「并入上格」是上一轮清洗留下的合并标记，这里还原成旁边那一格的原文，不新写一句。
- 列名不同的两张表永远不并成一张。列名相同，才当成跨页的同一张表接上。
- 图保存成文件。检索命中旁边的文字或这一行时，把图一起带上。
"""

from __future__ import annotations

import re
import shutil
from dataclasses import dataclass, field
from html.parser import HTMLParser
from pathlib import Path


_FRONT_TITLE = re.compile(r"^(封面|目录|目次|前言|序言|引言|公告|编制说明|出版说明)$")
_CHAPTER = re.compile(
    r"^(第\s*[0-9０-９一二三四五六七八九十百零〇]+\s*章)|^(1\s*[\.．、]\s*\S)|^(1[\s\u3000]+\S)"
)
_PAGE_NO = re.compile(r"^[-—–]?\s*\d{1,4}\s*[-—–]?$")
_GFM_SEP = re.compile(r"^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$")
_HTML_TABLE = re.compile(r"<table\b.*?</table>", re.I | re.S)
_IMAGE = re.compile(
    r"!\[([^\]]*)\]\(([^)\s]+)\)|<img\b[^>]*?\bsrc\s*=\s*[\"']([^\"']+)[\"'][^>]*>",
    re.I,
)


@dataclass
class ImageRef:
    """一张留下的图。path 是清洗结果里的相对路径。"""

    path: str
    caption: str = ""
    page: int | None = None

    def as_dict(self) -> dict:
        return {"path": self.path, "caption": self.caption, "page": self.page}


@dataclass
class Chunk:
    """一个可检索片段。content 用来召回，context 是命中后交给模型的正文。"""

    kind: str
    content: str
    location: str
    title_path: str = ""
    context: str = ""
    images: list[ImageRef] = field(default_factory=list)
    table_id: str = ""

    def as_dict(self) -> dict:
        return {
            "kind": self.kind,
            "content": self.content,
            "location": self.location,
            "titlePath": self.title_path,
            "context": self.context or self.content,
            "images": [image.as_dict() for image in self.images],
            "tableId": self.table_id,
        }


@dataclass
class SourcePage:
    number: int
    prose: str
    tables: list[list[list[str]]] = field(default_factory=list)
    images: list[ImageRef] = field(default_factory=list)


def clean_cell(value: object) -> str:
    """空格子写成 /。已有文字只去掉首尾空白，不改写，不补字。"""
    if value is None:
        return "/"
    text = str(value).replace("\u00a0", " ").replace("\u3000", " ")
    text = re.sub(r"[ \t]+", " ", text).strip()
    return text or "/"


def resolve_merge_marks(rows: list[list[str]]) -> list[list[str]]:
    """把「并入左格 / 并入上格」还原成所并那一格的原文。没有那一格就保持原样。"""
    resolved: list[list[str]] = []
    for row_index, row in enumerate(rows):
        current: list[str] = []
        for column, raw in enumerate(row):
            text = "" if raw is None else str(raw).strip()
            if text == "并入左格" and column > 0 and current[column - 1] not in {"", "并入左格", "并入上格"}:
                current.append(current[column - 1])
            elif text == "并入上格" and row_index > 0 and column < len(resolved[row_index - 1]):
                above = resolved[row_index - 1][column]
                current.append(above if above not in {"", "并入左格", "并入上格"} else text)
            else:
                current.append(text)
        resolved.append(current)
    return resolved


def unique_headers(cells: list[str]) -> list[str]:
    """第一行当列名。空列名写成「列1」。重名的列加上序号，避免两列糊成一列。"""
    seen: dict[str, int] = {}
    headers: list[str] = []
    for index, cell in enumerate(cells):
        name = clean_cell(cell)
        if name == "/":
            name = f"列{index + 1}"
        count = seen.get(name, 0) + 1
        seen[name] = count
        headers.append(name if count == 1 else f"{name}（{count}）")
    return headers


def row_line(headers: list[str], cells: list[str]) -> str:
    """一行写成「列名：格子」，列与列之间用中文分号。空格子保留为 /，不跳过。"""
    width = max(len(headers), len(cells))
    pairs: list[str] = []
    for index in range(width):
        key = headers[index] if index < len(headers) else f"列{index + 1}"
        value = clean_cell(cells[index] if index < len(cells) else "/")
        pairs.append(f"{key}：{value}")
    return "；".join(pairs)


def _blank_row(cells: list[str]) -> bool:
    return all(clean_cell(cell) == "/" for cell in cells)


def same_header(left: list[str], right: list[str]) -> bool:
    return [clean_cell(cell) for cell in left] == [clean_cell(cell) for cell in right]


def join_continued_tables(tables: list[list[list[str]]]) -> list[list[list[str]]]:
    """只有列名完全相同，才把下一张接上来，并去掉重复的表头。列数或列名不同就保持两张。"""
    joined: list[list[list[str]]] = []
    for table in tables:
        usable = [row for row in table if any(str(cell or "").strip() for cell in row)]
        if not usable:
            continue
        if joined and same_header(joined[-1][0], usable[0]):
            joined[-1].extend(usable[1:] or [])
        else:
            joined.append([list(row) for row in usable])
    return joined


def table_chunks(
    table: list[list[str]],
    *,
    location: str,
    title_path: str,
    table_id: str,
    images: list[ImageRef] | None = None,
) -> list[Chunk]:
    """一张表：每一行单独召回，交给模型的上下文带上表题和这一行的列名。"""
    rows = resolve_merge_marks(table)
    if len(rows) < 2:
        return []
    headers = unique_headers(rows[0])
    body = [row for row in rows[1:] if not _blank_row(row)]
    if not body:
        return []
    pictures = list(images or [])
    lines = [row_line(headers, row) for row in body]
    title = title_path or location
    whole = title + "\n" + "\n".join(lines)
    # 整张表太长时，模型仍能看到命中的那一行和列名，而不是被整表撑爆。
    use_whole = len(whole) <= 4000
    chunks: list[Chunk] = []
    for offset, line in enumerate(lines, start=1):
        chunks.append(
            Chunk(
                kind="table_row",
                content=line,
                location=f"{location} · 第{offset}行",
                title_path=title_path,
                context=whole if use_whole else f"{title}\n{line}",
                images=pictures,
                table_id=table_id,
            )
        )
    return chunks


def _is_formal_line(line: str) -> bool:
    """目录里「1 总则 ...... 3」这种带点引导和页码的行，不算正式章节。"""
    stripped = line.strip().lstrip("#").strip()
    if not stripped or re.search(r"[\.·…]{2,}\s*\d+\s*$", stripped):
        return False
    return bool(_CHAPTER.match(stripped))


def _is_formal(text: str) -> bool:
    return any(_is_formal_line(line) for line in text.splitlines())


def _is_toc(text: str) -> bool:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    if len(lines) < 6:
        return False
    dotted = 0
    for line in lines:
        if re.search(r"[\.·…]{2,}\s*\d+$", line) or re.search(r"\s\d{1,3}$", line):
            dotted += 1
    return dotted >= 6 and dotted / len(lines) >= 0.5


def _is_cover_or_front(text: str) -> bool:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    if not lines:
        return True
    if _FRONT_TITLE.match(lines[0]):
        return True
    compact = "".join(lines)
    return len(compact) <= 80 and "封面" in compact


def drop_front_pages(pages: list[SourcePage]) -> tuple[list[SourcePage], list[str]]:
    """从正式章节起保留。找不到章节标记时整本留下，并写明没有删前置页。"""
    for index, page in enumerate(pages):
        if _is_formal(page.prose):
            if index == 0:
                return pages, []
            return pages[index:], [f"已跳过前 {index} 页（封面、目录或前言）。"]
        if _is_cover_or_front(page.prose) or _is_toc(page.prose):
            continue
        if len(page.prose.strip()) > 40:
            if index == 0:
                return pages, []
            return pages[index:], [f"已跳过前 {index} 页（封面、目录或前言）。"]
    return pages, ["没有找到正式章节开头，前置页没有删。"]


def strip_running_edges(pages: list[SourcePage]) -> list[SourcePage]:
    """页眉页脚多半在每页开头或结尾重复。只删这种短行，不删表格里的字。"""
    if len(pages) < 3:
        return pages
    counter: dict[str, int] = {}
    for page in pages:
        lines = [line.strip() for line in page.prose.splitlines() if line.strip()]
        edges = lines[:2] + lines[-2:]
        for line in set(edges):
            counter[line] = counter.get(line, 0) + 1
    banned: set[str] = set()
    total = len(pages)
    for line, count in counter.items():
        if _PAGE_NO.match(line) or (count >= 3 and count / total >= 0.4 and len(line) <= 30):
            banned.add(line)
    if not banned:
        return pages
    cleaned: list[SourcePage] = []
    for page in pages:
        kept = [line for line in page.prose.splitlines() if line.strip() not in banned]
        cleaned.append(
            SourcePage(number=page.number, prose="\n".join(kept).strip(), tables=page.tables, images=page.images)
        )
    return cleaned


def assemble_pages(pages: list[SourcePage]) -> tuple[list[Chunk], list[str]]:
    """PDF 抽完之后收成片段：正文按页，表按行，图挂在同一页的正文或那张表上。"""
    warnings: list[str] = []
    pages = strip_running_edges(pages)
    pages, front_notes = drop_front_pages(pages)
    warnings.extend(front_notes)
    chunks: list[Chunk] = []
    title = ""
    table_no = 0
    for page in pages:
        for line in page.prose.splitlines():
            stripped = line.strip()
            if _is_formal_line(stripped) or stripped.startswith("#"):
                title = stripped.lstrip("#").strip()
        prose_images = [image for image in page.images if image.caption or True]
        table_image_ids = set()
        for table in join_continued_tables(page.tables):
            table_no += 1
            # 这一页的图先挂到表上。没有表时再挂到正文。
            pictures = page.images
            table_image_ids.update(id(image) for image in pictures)
            chunks.extend(
                table_chunks(
                    table,
                    location=f"第{page.number}页 · 表{table_no}",
                    title_path=title,
                    table_id=f"p{page.number}-t{table_no}",
                    images=pictures,
                )
            )
        body = page.prose.strip()
        caption_lines = [f"图：{image.caption}" for image in page.images if image.caption]
        if caption_lines:
            body = (body + "\n" + "\n".join(caption_lines)).strip()
        if body:
            chunks.append(
                Chunk(
                    kind="prose",
                    content=body,
                    location=f"第{page.number}页",
                    title_path=title,
                    context=body,
                    images=prose_images,
                )
            )
        elif page.images and not page.tables:
            chunks.append(
                Chunk(
                    kind="prose",
                    content="这一页几乎没有文字。原页的图已留下，没有补写图里的字。",
                    location=f"第{page.number}页",
                    title_path=title,
                    images=page.images,
                )
            )
    if not chunks:
        warnings.append("没有抽出可检索的文字或表。")
    return chunks, warnings


class _HtmlTables(HTMLParser):
    """只抽取 table，保留 colspan / rowspan 盖住的那些格子。"""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tables: list[list[list[str]]] = []
        self._depth = 0
        self._rows: list[list[tuple[str, int, int]]] = []
        self._row: list[tuple[str, int, int]] | None = None
        self._cell: list[str] | None = None
        self._span = (1, 1)

    def handle_starttag(self, tag: str, attrs) -> None:
        attr = {key.lower(): value for key, value in attrs}
        if tag == "table":
            if self._depth == 0:
                self._rows = []
            self._depth += 1
        elif self._depth != 1:
            return
        elif tag == "tr":
            self._row = []
        elif tag in {"td", "th"} and self._row is not None:
            colspan = _span_attr(attr.get("colspan"))
            rowspan = _span_attr(attr.get("rowspan"))
            self._span = (colspan, rowspan)
            self._cell = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "table" and self._depth:
            self._depth -= 1
            if self._depth == 0:
                expanded = _expand_spans(self._rows)
                if expanded:
                    self.tables.append(expanded)
                self._rows = []
        elif self._depth != 1:
            return
        elif tag == "tr" and self._row is not None:
            self._rows.append(self._row)
            self._row = None
        elif tag in {"td", "th"} and self._cell is not None and self._row is not None:
            text = re.sub(r"\s+", " ", "".join(self._cell)).strip()
            self._row.append((text, self._span[0], self._span[1]))
            self._cell = None

    def handle_data(self, data: str) -> None:
        if self._cell is not None:
            self._cell.append(data)


def _span_attr(value: str | None) -> int:
    try:
        number = int(value or "1")
    except ValueError:
        return 1
    return number if number > 0 else 1


def _expand_spans(rows: list[list[tuple[str, int, int]]]) -> list[list[str]]:
    """合并单元格的原文铺到它盖住的每一格。这是格子里本来就有的字，不是新补的。"""
    grid: list[list[str]] = []
    pending: dict[tuple[int, int], str] = {}
    for row_index, row in enumerate(rows):
        line: list[str] = []
        column = 0
        cells = list(row)
        cell_index = 0
        while cell_index < len(cells) or (row_index, column) in pending:
            if (row_index, column) in pending:
                line.append(pending.pop((row_index, column)))
                column += 1
                continue
            text, colspan, rowspan = cells[cell_index]
            cell_index += 1
            for _ in range(colspan):
                line.append(text)
                for extra in range(1, rowspan):
                    pending[(row_index + extra, column)] = text
                column += 1
        if any(cell.strip() for cell in line):
            grid.append(line)
    return grid


def html_tables(source: str) -> list[list[list[str]]]:
    parser = _HtmlTables()
    parser.feed(source)
    parser.close()
    return parser.tables


def _split_pipe_row(line: str) -> list[str]:
    text = line.strip()
    if text.startswith("|"):
        text = text[1:]
    if text.endswith("|"):
        text = text[:-1]
    return [cell.strip() for cell in text.split("|")]


def gfm_tables(source: str) -> tuple[str, list[list[list[str]]]]:
    """抽出 Markdown 竖线表，正文里改成占位，避免之后再按句号剪开。"""
    return extract_ordered_tables(source)


def extract_ordered_tables(source: str) -> tuple[str, list[list[list[str]]]]:
    """按原文出现的先后抽出 HTML 表和竖线表。两种表混在一篇里时，不能先把 HTML 全部提前。"""
    lines = source.splitlines(keepends=True)
    offsets: list[int] = []
    cursor = 0
    for line in lines:
        offsets.append(cursor)
        cursor += len(line)

    spans: list[tuple[int, int, str]] = []
    for match in _HTML_TABLE.finditer(source):
        spans.append((match.start(), match.end(), "html"))
    index = 0
    while index < len(lines):
        nxt = lines[index + 1] if index + 1 < len(lines) else ""
        if "|" in lines[index] and _GFM_SEP.match(nxt):
            start = offsets[index]
            end_index = index + 2
            while end_index < len(lines) and "|" in lines[end_index] and lines[end_index].strip():
                end_index += 1
            end = offsets[end_index] if end_index < len(lines) else cursor
            spans.append((start, end, "gfm"))
            index = end_index
            continue
        index += 1
    spans.sort(key=lambda item: (item[0], 0 if item[2] == "html" else 1))

    tables: list[list[list[str]]] = []
    pieces: list[str] = []
    position = 0
    occupied = -1
    for start, end, kind in spans:
        if start < occupied:
            continue
        pieces.append(source[position:start])
        raw = source[start:end]
        parsed = html_tables(raw) if kind == "html" else [_gfm_rows(raw)]
        for table in parsed:
            if not table:
                continue
            pieces.append(f"\n@@TABLE{len(tables)}@@\n")
            tables.append(table)
        position = end
        occupied = end
    pieces.append(source[position:])
    return "".join(pieces), tables


def _gfm_rows(raw: str) -> list[list[str]]:
    rows = [line for line in raw.splitlines() if line.strip()]
    if len(rows) < 2:
        return []
    return [_split_pipe_row(rows[0])] + [_split_pipe_row(line) for line in rows[2:]]


def _copy_image(raw: str, base: Path | None, dest_dir: Path) -> str | None:
    if not raw or raw.startswith(("http://", "https://", "data:")):
        return None
    source = Path(raw)
    if not source.is_absolute():
        source = (base or Path(".")) / source
    if not source.is_file():
        return None
    dest_dir.mkdir(parents=True, exist_ok=True)
    target = dest_dir / source.name
    if target.resolve() != source.resolve():
        shutil.copyfile(source, target)
    return target.name


def take_markdown_images(text: str, base: Path | None, dest_dir: Path) -> tuple[str, list[ImageRef]]:
    """把图片复制出来，并在原文位置留下 @@IMG序号@@，方便挂回它所在的那一节。"""
    images: list[ImageRef] = []

    def replace(match: re.Match) -> str:
        alt = (match.group(1) or "").strip()
        raw = (match.group(2) or match.group(3) or "").strip()
        name = _copy_image(raw, base, dest_dir)
        caption = alt or Path(raw).name
        marker = f"@@IMG{len(images)}@@"
        if name:
            images.append(ImageRef(path=f"images/{name}", caption=caption))
        else:
            images.append(ImageRef(path="", caption=caption))
        return f"{marker}\n图：{caption}" if caption else marker

    return _IMAGE.sub(replace, text), images


def _images_in_text(text: str, images: list[ImageRef]) -> tuple[str, list[ImageRef]]:
    found: list[ImageRef] = []

    def replace(match: re.Match) -> str:
        image = images[int(match.group(1))]
        if image.path:
            found.append(image)
        return ""

    cleaned = re.sub(r"@@IMG(\d+)@@", replace, text)
    cleaned = re.sub(r"@@TABLE\d+@@", "", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    return cleaned, found


def assemble_markdown(text: str, base: Path | None, dest_images: Path) -> tuple[list[Chunk], list[str]]:
    """Markdown / HTML / MinerU 的输出都走这里：表先抽走，图复制出来，再按标题留正文。"""
    warnings: list[str] = []
    marked, found = extract_ordered_tables(text)
    body, images = take_markdown_images(marked, base, dest_images)
    chunks: list[Chunk] = []
    has_chapter = _document_has_chapter(body)
    started = not has_chapter
    section: list[str] = []
    section_title = ""
    table_serial = 0
    pending: list[list[str]] | None = None
    pending_title = ""
    adjacent = False

    def flush_prose() -> None:
        nonlocal section
        prose, pictures = _images_in_text("\n".join(section), images)
        section = []
        if not prose or not started:
            return
        chunks.append(
            Chunk(
                kind="prose",
                content=prose,
                location=section_title or "正文",
                title_path=section_title,
                context=prose,
                images=[picture for picture in pictures if picture.path],
            )
        )

    def flush_table() -> None:
        nonlocal pending, table_serial
        if not pending:
            return
        table_serial += 1
        chunks.extend(
            table_chunks(
                pending,
                location=f"{pending_title or '表'} · 表{table_serial}",
                title_path=pending_title,
                table_id=f"md-t{table_serial}",
            )
        )
        pending = None

    def take_table(table_index: int) -> None:
        nonlocal pending, pending_title, adjacent
        table = found[table_index]
        if pending is not None and adjacent and same_header(pending[0], table[0]):
            pending.extend(table[1:] or [])
        else:
            flush_table()
            pending = [list(row) for row in table]
            pending_title = section_title
        adjacent = True

    for line in body.splitlines():
        marker = re.fullmatch(r"@@TABLE(\d+)@@", line.strip())
        if marker:
            if started:
                flush_prose()
                take_table(int(marker.group(1)))
            continue
        if line.strip():
            flush_table()
            adjacent = False
        heading = re.match(r"^(#{1,6})\s+(.+)$", line.strip())
        plain = line.strip().lstrip("#").strip()
        formal = _is_formal_line(line)
        front = bool((heading and _FRONT_TITLE.match(heading.group(2).strip())) or (not heading and _FRONT_TITLE.match(plain)))
        if heading or formal:
            flush_prose()
            name = heading.group(2).strip() if heading else plain
            # 书名、前言、目录都在「1 总则 / 第1章」之前，不能因为书名是标题就把它们留下。
            if not started:
                if formal and not front:
                    started = True
                    section_title = name
                continue
            section_title = name
            continue
        if not started or (front and not section):
            continue
        section.append(line)
    flush_prose()
    flush_table()
    if has_chapter and not any(chunk.kind == "prose" for chunk in chunks):
        warnings.append("正式章节里没有留下正文。")
    if not has_chapter:
        warnings.append("没有找到正式章节开头，正文按整篇留下。")
    if not chunks:
        warnings.append("没有抽出可检索的文字或表。")
    return chunks, warnings


def _document_has_chapter(text: str) -> bool:
    return any(_is_formal_line(line) for line in text.splitlines())


def recall(chunks: list[Chunk], query: str, limit: int = 5) -> list[Chunk]:
    """按问句在片段里找。整句能对上最好；对不上就用连续两个字找。表行和正文同一套。"""
    question = query.strip()
    if not question:
        return []
    grams = [question[index : index + 2] for index in range(max(len(question) - 1, 0))] or [question]
    scored: list[tuple[int, int, Chunk]] = []
    for index, chunk in enumerate(chunks):
        # 只在这一行的文字里找。整张表放在 context 里给模型看，不能让相邻行互相命中。
        haystack = "\n".join([chunk.content, chunk.title_path, chunk.location])
        if question in haystack:
            score = 100 + len(question)
        else:
            score = sum(1 for gram in grams if gram and gram in haystack)
        if score <= 0:
            continue
        # 同样命中时，表行靠前：格子里的词通常就是人要查的要求。
        kind_bias = 0 if chunk.kind == "table_row" else 1
        scored.append((score, kind_bias, chunk))
    scored.sort(key=lambda item: (-item[0], item[1]))
    return [chunk for _score, _bias, chunk in scored[:limit]]


def model_context(chunks: list[Chunk], source_name: str) -> str:
    """交给模型的资料。用的就是召回到的那几段，表行里带着列名，有图就写明配图。"""
    parts: list[str] = []
    for index, chunk in enumerate(chunks, start=1):
        header = f"[{index}] {source_name} | {chunk.location}"
        if chunk.title_path and chunk.title_path not in chunk.location:
            header += f" | {chunk.title_path}"
        body = chunk.context or chunk.content
        if chunk.images:
            notes = []
            seen: set[str] = set()
            for image in chunk.images:
                if image.path in seen:
                    continue
                seen.add(image.path)
                notes.append(f"配图：{image.caption or image.path}（{image.path}）")
            body = body.rstrip() + "\n" + "\n".join(notes)
        parts.append(f"{header}\n{body}")
    return "\n\n".join(parts)
