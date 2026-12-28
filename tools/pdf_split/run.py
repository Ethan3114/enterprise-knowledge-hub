"""PDF 物理拆页工具：按页数与单包体积上限切分为多份独立 PDF。"""

from __future__ import annotations

from collections import deque
from pathlib import Path

import pymupdf

from app.clean_pdf import page_slices
from app.errors import AppError


def execute(args: dict, ctx) -> dict:
    source_path, original_name = ctx.read_file(args["pdf_file"])
    if not original_name.lower().endswith(".pdf"):
        raise AppError("PDF 物理拆页仅支持 .pdf 文件")
    max_pages = int(args.get("max_pages") or 200)
    max_mb = int(args.get("max_mb") or 200)
    if not 1 <= max_mb <= 200:
        raise AppError("每片最大体积需要在 1 到 200 MB 之间")
    max_bytes = max_mb * 1024 * 1024
    stem = Path(original_name).stem or "document"
    doc = pymupdf.open(source_path)
    try:
        if doc.needs_pass:
            raise AppError("这份 PDF 有打开密码，不能拆页")
        total = doc.page_count
        queue: deque[tuple[int, int]] = deque(page_slices(total, max_pages))
        probe = ctx.work_dir / "_probe.pdf"
        parts_out: list[dict] = []
        ranges_out: list[str] = []
        while queue:
            start, end = queue.popleft()
            piece = pymupdf.open()
            piece.insert_pdf(doc, from_page=start - 1, to_page=end - 1)
            piece.save(probe, garbage=4, deflate=True)
            piece.close()
            if probe.stat().st_size > max_bytes:
                probe.unlink(missing_ok=True)
                if start >= end:
                    raise AppError(f"第 {start} 页单页超过 {max_mb}MB，无法继续拆分")
                mid = (start + end) // 2
                queue.appendleft((mid + 1, end))
                queue.appendleft((start, mid))
                continue
            idx = len(parts_out) + 1
            part_name = f"{stem}_p{idx}_{start}-{end}.pdf"
            saved = ctx.save_file(part_name, probe)
            saved["partId"] = f"p{idx}"
            saved["pageRange"] = f"{start}-{end}"
            parts_out.append(saved)
            ranges_out.append(f"{start}-{end}")
            probe.unlink(missing_ok=True)
    finally:
        doc.close()
    ranges_text = "，".join(ranges_out)
    return {
        "parts": parts_out,
        "part_count": len(parts_out),
        "page_count": total,
        "ranges": ranges_text,
        "summary": f"共 {total} 页，已拆成 {len(parts_out)} 片（{ranges_text}）。",
    }
