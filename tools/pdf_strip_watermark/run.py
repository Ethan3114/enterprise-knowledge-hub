"""PDF 去水印工具：按画面特征移除可分离水印对象，返回新的 PDF 文件对象。"""

from __future__ import annotations

from pathlib import Path

from app.cleaning.strip_slanted_text import strip_watermarks
from app.errors import AppError


def execute(args: dict, ctx) -> dict:
    source_path, original_name = ctx.read_file(args["pdf_file"])
    if not original_name.lower().endswith(".pdf"):
        raise AppError("PDF 去水印仅支持 .pdf 文件")
    stem = Path(original_name).stem or "document"
    out_path = ctx.work_dir / f"{stem}_clean.pdf"
    stats = strip_watermarks(source_path, out_path)
    saved = ctx.save_file(f"{stem}_clean.pdf", out_path)
    summary = (
        f"共 {stats['pageCount']} 页，去掉斜向水印 {stats['slantedBlocks']} 处、"
        f"重复浅色文字 {stats['paleBlocks']} 处、水印图层 {stats['layers']} 处、"
        f"水印注释 {stats['annotations']} 个、半透明小图 {stats['images']} 处。"
    )
    return {
        "clean_pdf": saved,
        "page_count": int(stats["pageCount"]),
        "removed_slanted": int(stats["slantedBlocks"]),
        "removed_pale": int(stats["paleBlocks"]),
        "removed_layers": int(stats["layers"]),
        "removed_annotations": int(stats["annotations"]),
        "removed_images": int(stats["images"]),
        "summary": summary,
    }
