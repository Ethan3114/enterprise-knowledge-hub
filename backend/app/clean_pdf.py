"""把一份 PDF 去水印、按页拆开，再把各片的解析结果收成检索稿。

官方接口一次最多 200 页、200MB。这里按页真正切开文件，不是只传一个页码范围。
表格走 cleaner 里同一套规则：空格子写成 /，一行写成「列名：内容」。
"""

from __future__ import annotations

import json
import shutil
import zipfile
from pathlib import Path

import pymupdf

from .cleaning.normalize import _IMAGE, assemble_markdown
from .cleaning.strip_slanted_text import strip_watermarks
from .errors import AppError
from .mineru_api import MAX_PART_BYTES, MAX_PART_PAGES

PREVIEW_CHARS = 800


def page_slices(page_count: int, limit: int) -> list[tuple[int, int]]:
    """按页切开，返回从 1 开始、含首尾的页码区间。"""
    if page_count < 1:
        raise AppError("这份 PDF 没有页面")
    if limit < 1 or limit > MAX_PART_PAGES:
        raise AppError(f"每一片只能是 1 到 {MAX_PART_PAGES} 页")
    slices: list[tuple[int, int]] = []
    start = 1
    while start <= page_count:
        end = min(start + limit - 1, page_count)
        slices.append((start, end))
        start = end + 1
    return slices


def prepare_parts(source: Path, job_dir: Path, *, max_pages: int) -> dict:
    """去水印后按页写入 parts/p1.pdf …。返回给流程节点用的说明。"""
    job_dir.mkdir(parents=True, exist_ok=True)
    cleaned = job_dir / "cleaned.pdf"
    try:
        removed = strip_watermarks(source, cleaned)
    except Exception as error:
        raise AppError(f"去水印失败：{error}") from error
    document = pymupdf.open(cleaned)
    try:
        if document.needs_pass:
            raise AppError("这份 PDF 有打开密码，不能清洗")
        total = document.page_count
        slices = page_slices(total, max_pages)
        part_dir = job_dir / "parts"
        part_dir.mkdir(parents=True, exist_ok=True)
        parts = []
        for index, (start, end) in enumerate(slices, start=1):
            part_id = f"p{index}"
            path = part_dir / f"{part_id}.pdf"
            piece = pymupdf.open()
            piece.insert_pdf(document, from_page=start - 1, to_page=end - 1)
            piece.save(path, garbage=4, deflate=True)
            piece.close()
            if path.stat().st_size > MAX_PART_BYTES:
                raise AppError(f"第 {start}-{end} 页超过 200MB，请把每片页数再调小")
            parts.append({"id": part_id, "start": start, "end": end, "file": f"parts/{part_id}.pdf", "batchId": ""})
    finally:
        document.close()
    ranges = "，".join(f"{item['start']}-{item['end']}" for item in parts)
    note = (
        f"共 {total} 页，去掉斜向水印 {removed.get('slantedBlocks', 0)} 处、"
        f"重复浅色文字 {removed.get('paleBlocks', 0)} 处，"
        f"按每片不超过 {max_pages} 页拆成 {len(parts)} 片（{ranges}）。"
    )
    return {"pageCount": total, "partCount": len(parts), "parts": parts, "note": note}


def merge_results(job_dir: Path, parts: list[dict], source_name: str) -> dict:
    """按片序拼 Markdown，整理成检索稿，并打包图片。"""
    image_dir = job_dir / "images"
    image_dir.mkdir(parents=True, exist_ok=True)
    pieces: list[str] = []
    for part in parts:
        markdown = _part_markdown(job_dir, part)
        pieces.append(_rewrite_images(markdown, job_dir / "raw" / part["id"], image_dir, part["id"]))
    combined = "\n\n".join(piece for piece in pieces if piece.strip())
    (job_dir / "combined.md").write_text(combined, encoding="utf-8")
    chunks, warnings = assemble_markdown(combined, job_dir, image_dir)
    text = _retrieval_text(chunks)
    if not text:
        raise AppError("解析结果里没有整理出文字或表格")
    retrieval = job_dir / "retrieval.md"
    retrieval.write_text(text, encoding="utf-8")
    image_files = [path for path in image_dir.iterdir() if path.is_file()]
    if image_files:
        with zipfile.ZipFile(job_dir / "images.zip", "w", compression=zipfile.ZIP_DEFLATED) as package:
            for path in image_files:
                package.write(path, arcname=f"images/{path.name}")
    rows = sum(1 for chunk in chunks if chunk.kind == "table_row")
    preview = text[:PREVIEW_CHARS]
    if len(text) > PREVIEW_CHARS:
        preview += "\n…（后面的内容在下载的检索稿里）"
    note = f"已合并 {len(parts)} 片。检索稿 {len(text)} 字，表格 {rows} 行。"
    if warnings:
        note += " " + " ".join(warnings[:2])
    return {"note": note, "preview": preview, "sourceName": source_name, "hasImages": bool(image_files)}


def part_ready(folder: Path) -> bool:
    return _find_markdown(folder) is not None


def extract_zip(zip_path: Path, dest: Path) -> Path:
    """解压解析结果，拒绝带有目录穿越的条目。返回 Markdown 文件。"""
    dest.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path) as package:
        for info in package.infolist():
            parts = Path(info.filename).parts
            if info.filename.startswith("/") or ".." in parts:
                raise AppError("解析结果的压缩包不正常")
        package.extractall(dest)
    found = _find_markdown(dest)
    if found is None:
        raise AppError("解析结果里没有 Markdown")
    return found


def _part_markdown(job_dir: Path, part: dict) -> str:
    raw = job_dir / "raw" / part["id"]
    found = _find_markdown(raw)
    if found is None:
        raise AppError(f"第 {part['start']}-{part['end']} 页还没有解析结果")
    return found.read_text(encoding="utf-8")


def _find_markdown(folder: Path) -> Path | None:
    if not folder.is_dir():
        return None
    for name in ("full.md", "markdown.md"):
        hits = list(folder.rglob(name))
        if hits:
            return hits[0]
    return None


def _rewrite_images(markdown: str, root: Path, dest_images: Path, prefix: str) -> str:
    """各片都有 images/page_0.jpg 这种重名，复制时加上片号。"""
    images = root / "images"
    if not images.is_dir():
        images = next(root.rglob("images"), None) if root.is_dir() else None
    copied: set[str] = set()
    if images is not None and images.is_dir():
        for file in images.iterdir():
            if file.is_file():
                target_name = f"{prefix}_{file.name}"
                shutil.copyfile(file, dest_images / target_name)
                copied.add(file.name)

    def replace(match) -> str:
        alt = match.group(1) or ""
        url = match.group(2) or match.group(3) or ""
        name = Path(url.split("?")[0]).name
        if name and name in copied:
            return f"![{alt}](images/{prefix}_{name})"
        return match.group(0)

    return _IMAGE.sub(replace, markdown)


def _retrieval_text(chunks) -> str:
    blocks: list[str] = []
    for chunk in chunks:
        head = " · ".join(bit for bit in (chunk.title_path, chunk.location) if bit)
        body = (chunk.content or "").strip()
        if chunk.images:
            pictures = "\n".join(f"图：{image.caption or Path(image.path).name}" for image in chunk.images)
            body = f"{body}\n{pictures}".strip()
        if head or body:
            blocks.append(f"{head}\n{body}".strip())
    return "\n\n".join(blocks).strip()


def write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
