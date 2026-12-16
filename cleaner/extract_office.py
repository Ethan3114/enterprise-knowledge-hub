"""读 Word、Excel、幻灯片和单张图片。

表直接拿格子，不先变成竖线句子。
Word 和幻灯片里的插图从压缩包里拷出来，挂到对应的段落或那一页。
"""

from __future__ import annotations

import csv
import re
import zipfile
from html import unescape
from pathlib import Path
from xml.etree import ElementTree

from normalize import ImageRef, SourcePage

_SLIDE = re.compile(r"^ppt/slides/slide(\d+)\.xml$")
_A_T = "{http://schemas.openxmlformats.org/drawingml/2006/main}t"
_REL_ID = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed"


class OfficeRejected(Exception):
    pass


def read_docx(path: Path, image_dir: Path) -> tuple[str, list[list[list[str]]], list[ImageRef]]:
    from docx import Document
    from docx.oxml.table import CT_Tbl
    from docx.oxml.text.paragraph import CT_P
    from docx.table import Table
    from docx.text.paragraph import Paragraph

    document = Document(str(path))
    media = _zip_media(path, image_dir, "word/media/")
    lines: list[str] = []
    tables: list[list[list[str]]] = []
    images: list[ImageRef] = []
    for child in document.element.body.iterchildren():
        if isinstance(child, CT_P):
            paragraph = Paragraph(child, document)
            text = paragraph.text.strip()
            if text:
                lines.append(text)
            images.extend(_paragraph_images(paragraph, document, media, image_dir))
        elif isinstance(child, CT_Tbl):
            table = Table(child, document)
            rows = [[cell.text.strip() for cell in row.cells] for row in table.rows]
            if rows:
                tables.append(rows)
    # 没能对上段落的插图仍然留下，挂在文末，避免图丢了。
    used = {image.path for image in images}
    for name in media:
        relative = f"images/{name}"
        if relative not in used and (image_dir / name).is_file():
            images.append(ImageRef(path=relative, caption=Path(name).stem))
    return "\n".join(lines), tables, images


def _paragraph_images(paragraph, document, media: dict[str, str], image_dir: Path) -> list[ImageRef]:
    del document, image_dir
    refs: list[ImageRef] = []
    try:
        embeds = paragraph._p.xpath(".//a:blip/@r:embed")
    except Exception:
        return refs
    for rel_id in embeds:
        name = media.get(str(rel_id))
        if not name or not (image_dir / name).is_file():
            continue
        refs.append(ImageRef(path=f"images/{name}", caption=paragraph.text.strip()[:80]))
    return refs


def read_xlsx(path: Path) -> list[list[list[str]]]:
    from openpyxl import load_workbook

    workbook = load_workbook(path, read_only=True, data_only=True)
    tables: list[list[list[str]]] = []
    try:
        for sheet in workbook.worksheets:
            rows = [["" if cell is None else str(cell) for cell in row] for row in sheet.iter_rows(values_only=True)]
            usable = [row for row in rows if any(cell.strip() for cell in row)]
            if usable:
                tables.append(usable)
    finally:
        workbook.close()
    return tables


def read_csv(path: Path) -> list[list[list[str]]]:
    raw = path.read_bytes()
    text = ""
    for encoding in ("utf-8-sig", "utf-8", "gb18030"):
        try:
            text = raw.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    if not text:
        raise OfficeRejected("这个表格的编码认不出，请另存为 UTF-8。")
    rows = [[str(cell) for cell in row] for row in csv.reader(text.splitlines())]
    usable = [row for row in rows if any(cell.strip() for cell in row)]
    return [usable] if usable else []


def read_pptx(path: Path, image_dir: Path) -> list[SourcePage]:
    pages: list[SourcePage] = []
    with zipfile.ZipFile(path) as package:
        slides = sorted(
            (name for name in package.namelist() if _SLIDE.match(name)),
            key=lambda name: int(_SLIDE.match(name).group(1)),
        )
        for name in slides:
            number = int(_SLIDE.match(name).group(1))
            root = ElementTree.fromstring(package.read(name))
            texts = [unescape("".join(node.itertext())).strip() for node in root.iter(_A_T)]
            prose = "\n".join(line for line in texts if line)
            images = _slide_images(package, name, number, image_dir)
            pages.append(SourcePage(number=number, prose=prose, images=images))
    return pages


def _slide_images(package: zipfile.ZipFile, slide_name: str, number: int, image_dir: Path) -> list[ImageRef]:
    rels_name = slide_name.replace("ppt/slides/", "ppt/slides/_rels/") + ".rels"
    if rels_name not in package.namelist():
        return []
    root = ElementTree.fromstring(package.read(rels_name))
    targets: dict[str, str] = {}
    for node in root:
        rel_id = node.attrib.get("Id", "")
        target = node.attrib.get("Target", "")
        if rel_id and target and "media/" in target:
            targets[rel_id] = target
    slide = ElementTree.fromstring(package.read(slide_name))
    images: list[ImageRef] = []
    for node in slide.iter():
        rel_id = node.attrib.get(_REL_ID)
        if not rel_id or rel_id not in targets:
            continue
        member = "ppt/" + targets[rel_id].removeprefix("../")
        if member not in package.namelist():
            continue
        suffix = Path(member).suffix.lower() or ".bin"
        filename = f"slide-{number}-{len(images) + 1}{suffix}"
        image_dir.mkdir(parents=True, exist_ok=True)
        (image_dir / filename).write_bytes(package.read(member))
        images.append(ImageRef(path=f"images/{filename}", caption="", page=number))
    return images


def read_image_file(path: Path, image_dir: Path) -> list[ImageRef]:
    """单张图片只保存，不识别图里的字。"""
    image_dir.mkdir(parents=True, exist_ok=True)
    target = image_dir / path.name
    if target.resolve() != path.resolve():
        target.write_bytes(path.read_bytes())
    return [ImageRef(path=f"images/{target.name}", caption=path.stem)]


def _zip_media(path: Path, image_dir: Path, prefix: str) -> dict[str, str]:
    """返回 关系 id → 保存后的文件名。Word 的插图按关系 id 挂回段落。"""
    saved: dict[str, str] = {}
    with zipfile.ZipFile(path) as package:
        rels_name = "word/_rels/document.xml.rels"
        names = {name: Path(name).name for name in package.namelist() if name.startswith(prefix)}
        for source, filename in names.items():
            image_dir.mkdir(parents=True, exist_ok=True)
            (image_dir / filename).write_bytes(package.read(source))
        if rels_name not in package.namelist():
            return saved
        root = ElementTree.fromstring(package.read(rels_name))
        for node in root:
            rel_id = node.attrib.get("Id", "")
            target = node.attrib.get("Target", "")
            filename = Path(target).name
            if rel_id and filename in {Path(name).name for name in names}:
                saved[rel_id] = filename
    return saved
