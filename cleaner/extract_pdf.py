"""用本机的 PyMuPDF 读 PDF。

图存成文件，表读成格子，不把表转成竖线再按句号剪开。
扫描页几乎没有字时，留下整页图，不补写图里的内容。
装了 MinerU 时，由 pipeline 优先用 MinerU；这里是没装时的读法。
"""

from __future__ import annotations

from collections import Counter
from pathlib import Path

import pymupdf

from normalize import ImageRef, SourcePage


class PdfRejected(Exception):
    """这份 PDF 不能洗。调用方把这句话直接告诉使用的人。"""


def ensure_readable(path: Path) -> None:
    document = pymupdf.open(path)
    try:
        if document.needs_pass:
            raise PdfRejected("这份 PDF 有密码，没有打开，也没有破解。")
        if document.page_count < 1:
            raise PdfRejected("这份 PDF 没有页面。")
    finally:
        document.close()


def read_pdf(path: Path, image_dir: Path) -> tuple[list[SourcePage], list[str]]:
    warnings: list[str] = []
    document = pymupdf.open(path)
    try:
        if document.needs_pass:
            raise PdfRejected("这份 PDF 有密码，没有打开，也没有破解。")
        if document.page_count < 1:
            raise PdfRejected("这份 PDF 没有页面。")
        banned = _running_image_digests(document)
        if banned:
            warnings.append("多页重复出现的小图（多半是页眉标志）没有收进结果。")
        pages: list[SourcePage] = []
        for index, page in enumerate(document, start=1):
            pages.append(_read_page(document, page, index, image_dir, banned))
        return pages, warnings
    finally:
        document.close()


def _running_image_digests(document) -> set[bytes]:
    """同一张图贴在大半页上，当成页眉标志，不当作要检索的插图。"""
    if document.page_count < 3:
        return set()
    counter: Counter[bytes] = Counter()
    for page in document:
        digests = set()
        for info in page.get_image_info(xrefs=True):
            digest = info.get("digest")
            if isinstance(digest, (bytes, bytearray)) and digest:
                digests.add(bytes(digest))
        counter.update(digests)
    total = document.page_count
    return {digest for digest, count in counter.items() if count >= 3 and count / total >= 0.4}


def _read_page(document, page, number: int, image_dir: Path, banned: set[bytes]) -> SourcePage:
    tables, table_boxes = _tables(page)
    images = _images(document, page, number, image_dir, banned, table_boxes)
    prose = _prose(page, table_boxes)
    if len(prose) < 8 and not tables:
        # 扫描页：整页渲染留下来。不把图里的字猜出来。
        target = image_dir / f"page-{number}.png"
        image_dir.mkdir(parents=True, exist_ok=True)
        pixmap = page.get_pixmap(matrix=pymupdf.Matrix(1.4, 1.4), alpha=False)
        pixmap.save(target)
        images.append(ImageRef(path=f"images/{target.name}", caption="", page=number))
        prose = ""
    return SourcePage(number=number, prose=prose, tables=tables, images=images)


def _tables(page) -> tuple[list[list[list[str]]], list[tuple[float, float, float, float]]]:
    try:
        found = page.find_tables().tables
    except Exception:
        return [], []
    tables: list[list[list[str]]] = []
    boxes: list[tuple[float, float, float, float]] = []
    for table in found:
        raw = table.extract() or []
        rows = [["" if cell is None else str(cell) for cell in row] for row in raw]
        if rows:
            tables.append(rows)
            box = table.bbox
            boxes.append((float(box[0]), float(box[1]), float(box[2]), float(box[3])))
    return tables, boxes


def _prose(page, table_boxes: list[tuple[float, float, float, float]]) -> str:
    blocks = []
    for block in page.get_text("blocks"):
        if len(block) < 7 or block[6] != 0:
            continue
        rect = (float(block[0]), float(block[1]), float(block[2]), float(block[3]))
        if any(_mostly_inside(rect, box) for box in table_boxes):
            continue
        text = str(block[4]).strip()
        if text:
            blocks.append((rect[1], rect[0], text))
    blocks.sort()
    return "\n".join(text for _top, _left, text in blocks).strip()


def _mostly_inside(inner: tuple[float, float, float, float], outer: tuple[float, float, float, float]) -> bool:
    ix0, iy0 = max(inner[0], outer[0]), max(inner[1], outer[1])
    ix1, iy1 = min(inner[2], outer[2]), min(inner[3], outer[3])
    if ix1 <= ix0 or iy1 <= iy0:
        return False
    area = max((inner[2] - inner[0]) * (inner[3] - inner[1]), 1)
    return (ix1 - ix0) * (iy1 - iy0) / area >= 0.5


def _images(document, page, number: int, image_dir: Path, banned: set[bytes], table_boxes) -> list[ImageRef]:
    saved: list[ImageRef] = []
    text_blocks = [block for block in page.get_text("blocks") if len(block) >= 5]
    seen: set[int] = set()
    for info in page.get_image_info(xrefs=True):
        xref = int(info.get("xref") or 0)
        if xref <= 0 or xref in seen:
            continue
        digest = info.get("digest")
        if isinstance(digest, (bytes, bytearray)) and bytes(digest) in banned:
            continue
        width = int(info.get("width") or 0)
        height = int(info.get("height") or 0)
        if width < 32 or height < 32:
            continue
        seen.add(xref)
        name = f"p{number}-{len(saved) + 1}.png"
        target = image_dir / name
        if not _save_xref(document, xref, target):
            continue
        bbox = info.get("bbox") or (0, 0, 0, 0)
        box = (float(bbox[0]), float(bbox[1]), float(bbox[2]), float(bbox[3]))
        saved.append(
            ImageRef(
                path=f"images/{name}",
                caption=_caption(box, text_blocks),
                page=number,
            )
        )
    return saved


def _save_xref(document, xref: int, target: Path) -> bool:
    try:
        pixmap = pymupdf.Pixmap(document, xref)
        if pixmap.n - pixmap.alpha > 3:
            pixmap = pymupdf.Pixmap(pymupdf.csRGB, pixmap)
        target.parent.mkdir(parents=True, exist_ok=True)
        pixmap.save(target)
    except Exception:
        return False
    return target.is_file() and target.stat().st_size > 0


def _caption(box: tuple[float, float, float, float], blocks) -> str:
    """取图上方紧挨着的一行。没有就留空，不根据画面编说明。"""
    best = ""
    best_gap = 48.0
    for block in blocks:
        gap = box[1] - float(block[3])
        if not -4 <= gap <= 36:
            continue
        if float(block[2]) < box[0] or float(block[0]) > box[2]:
            continue
        if gap < best_gap:
            best_gap = gap
            best = str(block[4]).strip().replace("\n", " ")
    if len(best) > 80:
        return ""
    return best
