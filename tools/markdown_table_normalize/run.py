"""检索稿与表格规范化工具：按知识库 RAG 检索规则处理表格与章节片段。"""

from __future__ import annotations

from pathlib import Path

from app.cleaning.normalize import assemble_markdown
from app.errors import AppError


def _format_chunks(chunks) -> str:
    blocks: list[str] = []
    for chunk in chunks:
        head = " · ".join(bit for bit in (chunk.title_path, chunk.location) if bit)
        body = (chunk.content or "").strip()
        if chunk.images:
            pics = "\n".join(f"图：{img.caption or Path(img.path).name}" for img in chunk.images)
            body = f"{body}\n{pics}".strip()
        if head or body:
            blocks.append(f"{head}\n{body}".strip())
    return "\n\n".join(blocks).strip()


def execute(args: dict, ctx) -> dict:
    raw = args.get("markdown")
    if isinstance(raw, dict) and raw.get("id"):
        md_path, _ = ctx.read_file(raw)
        markdown = md_path.read_text(encoding="utf-8", errors="ignore")
    else:
        text = str(raw or "").strip()
        if text.startswith("{") and '"id"' in text:
            try:
                md_path, _ = ctx.read_file(text)
                markdown = md_path.read_text(encoding="utf-8", errors="ignore")
            except Exception:
                markdown = text
        else:
            markdown = text
    if not markdown.strip():
        raise AppError("markdown 内容不能为空")

    stem = str(args.get("filename") or "retrieval").strip().replace("/", "_") or "retrieval"
    img_dir = ctx.work_dir / "images"
    img_dir.mkdir(parents=True, exist_ok=True)
    chunks, warnings = assemble_markdown(markdown, ctx.work_dir, img_dir)
    out_text = _format_chunks(chunks)
    if not out_text:
        raise AppError("规范化后没有产出文字或表格")

    out_path = ctx.work_dir / f"{stem}.md"
    out_path.write_text(out_text, encoding="utf-8")
    saved = ctx.save_file(f"{stem}.md", out_path)
    table_rows = sum(1 for c in chunks if c.kind == "table_row")
    warn_text = "；".join(warnings)
    return {
        "retrieval_markdown": out_text,
        "retrieval_file": saved,
        "chunk_count": len(chunks),
        "table_rows": table_rows,
        "warnings": warn_text,
        "summary": f"生成 {len(chunks)} 个检索片段（含表格 {table_rows} 行），共 {len(out_text)} 字。",
    }
