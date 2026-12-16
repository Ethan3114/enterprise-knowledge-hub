"""把一份文件洗成一个文件夹。

原件只读。结果写到 cleaner-output，不改已经洗过的副本，也不上传。
PDF 如果本机有 MinerU，就用它读版面；没有就用 PyMuPDF。
无论哪一种读法，表最后都收成「列名：格子」，图都落成文件。
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path

from normalize import Chunk, assemble_markdown, assemble_pages, model_context, table_chunks

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "cleaner-output"

_MARKDOWN = {".md", ".markdown", ".html", ".htm", ".txt"}
_IMAGE = {".png", ".jpg", ".jpeg", ".webp", ".tif", ".tiff"}


class CleanError(Exception):
    pass


def engine_status() -> dict:
    from shutil import which

    mineru = which("mineru")
    markitdown = False
    try:
        import markitdown  # noqa: F401

        markitdown = True
    except Exception:
        markitdown = False
    return {
        "mineru": bool(mineru),
        "markitdown": markitdown,
        "localPdf": True,
    }


def clean_file(source: Path, job_id: str) -> dict:
    if not source.is_file():
        raise CleanError("找不到这份文件。")
    job_dir = OUTPUT / job_id
    if job_dir.exists():
        shutil.rmtree(job_dir)
    image_dir = job_dir / "images"
    image_dir.mkdir(parents=True)
    extension = source.suffix.lower()
    warnings: list[str] = []
    engine = "本机"
    if extension == ".doc":
        raise CleanError("老的 Word（.doc）不洗。请另存为 .docx。")
    if extension in {".ppt", ".xls"}:
        raise CleanError("老的 PowerPoint / Excel 不洗。请另存为 pptx 或 xlsx。")
    if source.stat().st_size > 100 * 1024 * 1024:
        warnings.append("这份文件超过 100MB。清洗可以继续，但知枢上传时仍会拒绝超过 100MB 的文件。")

    if extension == ".pdf":
        chunks, warnings, engine = _clean_pdf(source, job_dir, image_dir, warnings)
    elif extension == ".docx":
        chunks, extra = _clean_docx(source, image_dir)
        warnings.extend(extra)
        engine = "Word"
    elif extension == ".xlsx":
        chunks = _clean_tables(source, "xlsx")
        engine = "Excel"
    elif extension == ".csv":
        chunks = _clean_tables(source, "csv")
        engine = "CSV"
    elif extension == ".pptx":
        chunks, extra = _clean_pptx(source, image_dir)
        warnings.extend(extra)
        engine = "幻灯片"
    elif extension in _MARKDOWN:
        text = _read_text(source)
        chunks, extra = assemble_markdown(text, source.parent, image_dir)
        warnings.extend(extra)
        engine = "Markdown" if extension in {".md", ".markdown", ".txt"} else "网页"
    elif extension in _IMAGE:
        from extract_office import read_image_file
        from normalize import Chunk

        images = read_image_file(source, image_dir)
        chunks = [
            Chunk(
                kind="prose",
                content="原图已留下。图里的字没有识别，也没有补写。",
                location="图片",
                images=images,
                context="原图已留下。图里的字没有识别，也没有补写。",
            )
        ]
        engine = "图片"
    else:
        raise CleanError(f"还不支持 {extension or '这种'} 文件。")

    if not chunks:
        raise CleanError("没有抽出可检索的内容。" + (" " + " ".join(warnings) if warnings else ""))
    return _store(job_dir, source.name, engine, chunks, warnings)


def clean_sample(job_id: str) -> dict:
    """一份虚构示例，用来看表行和图会不会一起被检索到。不是任何一本规范。"""
    job_dir = OUTPUT / job_id
    if job_dir.exists():
        shutil.rmtree(job_dir)
    image_dir = job_dir / "images"
    image_dir.mkdir(parents=True)
    _write_sample_png(image_dir / "node.png")
    sample = job_dir / "sample.md"
    sample.write_text(_SAMPLE, encoding="utf-8")
    chunks, warnings = assemble_markdown(sample.read_text(encoding="utf-8"), job_dir, image_dir)
    warnings.insert(0, "这是虚构示例，用来看清洗结果，不是规范原文。")
    return _store(job_dir, "示例：验收表和节点图.md", "示例", chunks, warnings)


def load_result(job_id: str) -> dict:
    path = OUTPUT / job_id / "result.json"
    if not path.is_file():
        raise CleanError("这次清洗结果已经不在了。")
    return json.loads(path.read_text(encoding="utf-8"))


def search_job(job_id: str, query: str) -> dict:
    from normalize import recall

    result = load_result(job_id)
    chunks = [_chunk_from(item) for item in result["chunks"]]
    hits = recall(chunks, query, limit=5)
    return {
        "query": query,
        "hits": [_public_chunk(chunk, job_id) for chunk in hits],
        "modelContext": model_context(hits, result["sourceName"]),
    }


def _clean_pdf(source: Path, job_dir: Path, image_dir: Path, warnings: list[str]):
    from extract_pdf import PdfRejected, ensure_readable, read_pdf

    try:
        # 先挡住有密码的文件，避免交给 MinerU 去撞密码。
        ensure_readable(source)
    except PdfRejected as error:
        raise CleanError(str(error)) from error
    markdown = _try_mineru(source, job_dir / "mineru")
    if markdown is not None:
        chunks, extra = assemble_markdown(markdown.read_text(encoding="utf-8"), markdown.parent, image_dir)
        warnings.extend(extra)
        warnings.append("PDF 用 MinerU 读取。页眉页脚若被 MinerU 认出，默认不会写进正文。")
        return chunks, warnings, "MinerU"
    pages, extra = read_pdf(source, image_dir)
    chunks, more = assemble_pages(pages)
    warnings.extend(extra)
    warnings.extend(more)
    warnings.append("本机没有 MinerU，PDF 用版式读取。扫描页只留整页图，不补写图里的字。")
    return chunks, warnings, "本机版式"


def mineru_kit() -> Path | None:
    """服务器和这台电脑用同一个命令：cleaner/.mineru-venv 里的 mineru-kit。"""
    candidates: list[Path] = []
    configured = os.environ.get("MINERU_KIT", "").strip()
    if configured:
        candidates.append(Path(configured))
    candidates.append(Path(__file__).resolve().parent / ".mineru-venv" / "bin" / "mineru-kit")
    found = shutil.which("mineru-kit")
    if found:
        candidates.append(Path(found))
    for path in candidates:
        if path.is_file() and os.access(path, os.X_OK):
            return path
    return None


def _try_mineru(source: Path, dest: Path) -> Path | None:
    exe = mineru_kit()
    if exe is None:
        return None
    dest.mkdir(parents=True, exist_ok=True)
    environment = os.environ.copy()
    # 香港那台轻量服务器没有独显。basic + ONNX 可以只靠 CPU，大约 2GB 内存。
    environment.setdefault("MINERU_MODEL_SOURCE", "modelscope")
    environment.setdefault("MINERU_MODEL_SMALL_BACKEND", "onnx")
    environment.setdefault("MINERU_MODEL_ONNX_DEVICE", "cpu")
    archive = dest / "mineru.zip"
    completed = subprocess.run(
        [str(exe), "parse", str(source), "-o", str(archive), "--tier", "basic", "--format", "zip"],
        cwd=dest,
        env=environment,
        capture_output=True,
        text=True,
        timeout=6 * 60 * 60,
        check=False,
    )
    (dest / "mineru.log").write_text((completed.stdout or "") + "\n" + (completed.stderr or ""), encoding="utf-8")
    if completed.returncode != 0 or not archive.is_file():
        return None
    import zipfile

    with zipfile.ZipFile(archive) as package:
        package.extractall(dest)
    markdown = dest / "markdown.md"
    return markdown if markdown.is_file() else None


def _clean_docx(source: Path, image_dir: Path) -> tuple[list[Chunk], list[str]]:
    from extract_office import read_docx

    prose, tables, images = read_docx(source, image_dir)
    text = prose
    if images:
        text += "\n" + "\n".join(f"图：{image.caption}" for image in images if image.caption)
    chunks, warnings = assemble_markdown(text, source.parent, image_dir)
    # assemble_markdown 只会复制正文里写明路径的图。Word 插图已经在 images 目录，这里直接挂上。
    if images and chunks:
        chunks[0].images = _merge_images(chunks[0].images, images)
        for chunk in chunks:
            if chunk.kind == "table_row" and chunk.table_id.endswith("t1"):
                chunk.images = _merge_images(chunk.images, images)
    for index, table in enumerate(tables, start=1):
        chunks.extend(
            table_chunks(
                table,
                location=f"表格{index}",
                title_path="",
                table_id=f"docx-t{index}",
                images=images if index == 1 else [],
            )
        )
    return chunks, warnings


def _clean_tables(source: Path, kind: str) -> list[Chunk]:
    from extract_office import read_csv, read_xlsx

    tables = read_xlsx(source) if kind == "xlsx" else read_csv(source)
    chunks: list[Chunk] = []
    for index, table in enumerate(tables, start=1):
        chunks.extend(
            table_chunks(table, location=f"表格{index}", title_path="", table_id=f"{kind}-t{index}")
        )
    return chunks


def _clean_pptx(source: Path, image_dir: Path) -> tuple[list[Chunk], list[str]]:
    from extract_office import read_pptx

    pages = read_pptx(source, image_dir)
    return assemble_pages(pages)


def _merge_images(left, right):
    seen = {image.path for image in left}
    merged = list(left)
    for image in right:
        if image.path not in seen:
            merged.append(image)
            seen.add(image.path)
    return merged


def _read_text(path: Path) -> str:
    raw = path.read_bytes()
    for encoding in ("utf-8-sig", "utf-8", "gb18030"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise CleanError("文件编码认不出，请另存为 UTF-8。")


def _store(job_dir: Path, source_name: str, engine: str, chunks: list[Chunk], warnings: list[str]) -> dict:
    public = [_public_chunk(chunk, job_dir.name) for chunk in chunks]
    result = {
        "id": job_dir.name,
        "sourceName": source_name,
        "engine": engine,
        "warnings": warnings,
        "outputDir": str(job_dir),
        "stats": {
            "chunks": len(chunks),
            "tableRows": sum(1 for chunk in chunks if chunk.kind == "table_row"),
            "images": len({image.path for chunk in chunks for image in chunk.images}),
            "prose": sum(1 for chunk in chunks if chunk.kind == "prose"),
        },
        "chunks": public,
    }
    (job_dir / "result.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    return result


def _public_chunk(chunk: Chunk, job_id: str) -> dict:
    item = chunk.as_dict()
    item["images"] = [
        {
            "url": f"/api/job/{job_id}/images/{Path(image.path).name}",
            "caption": image.caption,
            "path": image.path,
            "page": image.page,
        }
        for image in chunk.images
    ]
    return item


def _chunk_from(item: dict) -> Chunk:
    from normalize import ImageRef

    return Chunk(
        kind=item["kind"],
        content=item["content"],
        location=item["location"],
        title_path=item.get("titlePath") or "",
        context=item.get("context") or "",
        images=[
            ImageRef(path=image.get("path") or "", caption=image.get("caption") or "", page=image.get("page"))
            for image in item.get("images") or []
        ],
        table_id=item.get("tableId") or "",
    )


def _write_sample_png(path: Path) -> None:
    # 一张纯色小图，只证明检索能把文件带出来，不模仿任何规范里的节点。
    import struct
    import zlib

    width, height = 96, 64
    row = b"\x00" + bytes([30, 110, 180]) * width
    data = zlib.compress(row * height)
    def chunk(tag: bytes, payload: bytes) -> bytes:
        return struct.pack(">I", len(payload)) + tag + payload + struct.pack(">I", zlib.crc32(tag + payload) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", data)
    png += chunk(b"IEND", b"")
    path.write_bytes(png)


_SAMPLE = """封面

目录
1 总则 ...... 1

1 总则
混凝土强度应满足设计。节点见下面的图。

| 序号 | 项目 | 单位 | 允许偏差 | 检验方法 | 检查数量 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 轴线 | mm | 5 | 尺量 | 10 |  |

（3）相关规定

| 序号 | 相关内容 | 相关要求 |
| --- | --- | --- |
| 1 | 检试验 | 按方案 |
| 2 | 验收内容 |  |
| 3 | 图中只写了前半句 | r~ |

![节点大样](images/node.png)
"""
