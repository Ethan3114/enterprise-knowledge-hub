"""TXT、HTML、PPTX 三种格式的解析。只用 Python 自带的库，不需要安装新东西。"""

import re
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree

from .blocks import ParseError, TextBlock, read_text

_HEADING = re.compile(r"(?m)^(#{1,6}) (.+)$")


def markdown_to_blocks(text: str) -> list[TextBlock]:
    """按 Markdown 标题切成「一个标题一块」，并记下每块的标题层级和「一级 > 二级」路径。"""
    text = text.strip()
    if not text:
        return []
    matches = list(_HEADING.finditer(text))
    if not matches:
        return [TextBlock(text, "全文")]
    blocks: list[TextBlock] = []
    preamble = text[: matches[0].start()].strip()
    if preamble:
        blocks.append(TextBlock(preamble, "全文"))
    stack: list[tuple[int, str]] = []
    for index, match in enumerate(matches):
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        body = text[match.start() : end].strip()
        level = len(match.group(1))
        title = match.group(2).strip() or "全文"
        while stack and stack[-1][0] >= level:
            stack.pop()
        stack.append((level, title))
        if body:
            blocks.append(
                TextBlock(body, title, kind="section", level=level, title_path=" > ".join(name for _l, name in stack))
            )
    return blocks


def parse_txt(path: Path) -> list[TextBlock]:
    """纯文本：整篇作为一块，后面再按所选方式切开。"""
    text = read_text(path).strip()
    return [TextBlock(text, "全文")] if text else []


# ---------- HTML ----------

_SKIP_TAGS = {"script", "style", "noscript", "template", "svg", "head"}
_BREAK_TAGS = {"p", "div", "br", "section", "article", "blockquote", "pre", "tr", "ul", "ol", "table", "header", "footer"}


class _HtmlToMarkdown(HTMLParser):
    """把网页转成带 # 标题的文字：标题标签变成 Markdown 标题，其余只留文字。"""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._skip = 0

    def handle_starttag(self, tag: str, attrs) -> None:
        if tag in _SKIP_TAGS:
            self._skip += 1
        elif self._skip:
            return
        elif len(tag) == 2 and tag[0] == "h" and tag[1] in "123456":
            self.parts.append("\n\n" + "#" * int(tag[1]) + " ")
        elif tag == "li":
            self.parts.append("\n- ")
        elif tag in {"td", "th"}:
            self.parts.append(" | ")
        elif tag in _BREAK_TAGS:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in _SKIP_TAGS:
            self._skip = max(0, self._skip - 1)
        elif self._skip:
            return
        elif len(tag) == 2 and tag[0] == "h" and tag[1] in "123456":
            self.parts.append("\n\n")
        elif tag in _BREAK_TAGS or tag == "li":
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if not self._skip:
            self.parts.append(data)


def html_to_text(source: str) -> str:
    parser = _HtmlToMarkdown()
    parser.feed(source)
    parser.close()
    text = "".join(parser.parts)
    lines = [re.sub(r"[ \t\u3000]+", " ", line).strip() for line in text.splitlines()]
    # 表格行开头会多出一个分隔符，去掉；连续空行压成一个。
    lines = [line.removeprefix("| ").strip() if line.startswith("| ") else line for line in lines]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def parse_html(path: Path) -> list[TextBlock]:
    text = html_to_text(read_text(path))
    return markdown_to_blocks(text)


# ---------- PPTX ----------

_A_NS = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
_SLIDE = re.compile(r"^ppt/slides/slide(\d+)\.xml$")
_MAX_SLIDES = 500
_MAX_SLIDE_XML = 20 * 1024 * 1024


def _slide_paragraphs(xml: bytes) -> list[str]:
    root = ElementTree.fromstring(xml)
    paragraphs: list[str] = []
    for paragraph in root.iter(f"{_A_NS}p"):
        text = "".join(node.text or "" for node in paragraph.iter(f"{_A_NS}t")).strip()
        if text:
            paragraphs.append(text)
    return paragraphs


def parse_pptx(path: Path) -> list[TextBlock]:
    """PPTX 本质是一个压缩包，里面每页一个 XML。这里按页取出文字，每页一块。"""
    try:
        archive = zipfile.ZipFile(path)
    except zipfile.BadZipFile as error:
        raise ParseError("PPTX 文件已损坏或不是有效的 pptx") from error
    blocks: list[TextBlock] = []
    with archive:
        slides = sorted(
            ((int(match.group(1)), name) for name in archive.namelist() if (match := _SLIDE.match(name))),
        )
        if len(slides) > _MAX_SLIDES:
            raise ParseError(f"PPT 超过 {_MAX_SLIDES} 页")
        for number, name in slides:
            if archive.getinfo(name).file_size > _MAX_SLIDE_XML:
                raise ParseError(f"第{number}页内容过大，无法解析")
            try:
                paragraphs = _slide_paragraphs(archive.read(name))
            except ElementTree.ParseError as error:
                raise ParseError(f"第{number}页无法解析") from error
            if not paragraphs:
                continue
            blocks.append(
                TextBlock("\n".join(paragraphs), f"第{number}页", kind="page", title_path=paragraphs[0][:60])
            )
    if not blocks:
        raise ParseError("没有提取到文字。图片型的 PPT 暂不支持，请先导出为 PDF 再上传")
    return blocks
