"""导出文件节点：真实生成 Word（.docx）、PDF（.pdf）、Excel（.xlsx）文件并提供受权限控制的下载入口。

文件保存在隔离数据目录 data_dir()/flow_exports/ 下，并附带 .meta.json 归属与权限信息。
"""

from __future__ import annotations

import html
import json
import re
import uuid
from collections.abc import Iterator
from pathlib import Path

from . import access
from .app_store import get_app_row
from .auth import User
from .config import data_dir
from .errors import AppError
from .flow_exec_common import ExecContext, NodeResult
from .store import now

_SAFE_ID = re.compile(r"^[a-f0-9-]{8,40}$")
_BAD_CHARS = re.compile(r'[\\/:*?"<>|\r\n]+')

MIME_TYPES = {
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pdf": "application/pdf",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}


def _export_dir() -> Path:
    folder = data_dir() / "flow_exports"
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def _clean_stem(raw: str) -> str:
    stem = _BAD_CHARS.sub("_", (raw or "").strip()).strip(". ")
    for suffix in (".docx", ".pdf", ".xlsx", ".doc", ".xls"):
        if stem.lower().endswith(suffix):
            stem = stem[: -len(suffix)]
    return (stem or "导出文档")[:80]


def _parse_rows(content: str) -> tuple[list[str], list[list[str]]]:
    """把正文解析成表格行：支持 JSON 数组对象、竖线分隔表、冒号键值行或普通多行。"""
    stripped = content.strip()
    if stripped.startswith("["):
        try:
            data = json.loads(stripped)
            if isinstance(data, list) and data and all(isinstance(item, dict) for item in data):
                headers: list[str] = []
                for item in data:
                    for key in item:
                        if str(key) not in headers:
                            headers.append(str(key))
                rows = [[str(item.get(h, "")) for h in headers] for item in data]
                return headers, rows
        except ValueError:
            pass
    lines = [line.strip() for line in stripped.splitlines() if line.strip()]
    if lines and all("|" in line for line in lines):
        parsed = [[cell.strip() for cell in line.strip("|").split("|")] for line in lines]
        parsed = [row for row in parsed if not all(set(cell) <= {"-", ":"} for cell in row)]
        if len(parsed) >= 2:
            return parsed[0], parsed[1:]
    kv_rows: list[list[str]] = []
    for line in lines:
        sep = "：" if "：" in line else (":" if ":" in line else "")
        if sep:
            k, v = line.split(sep, 1)
            kv_rows.append([k.strip(), v.strip()])
        else:
            kv_rows.append(["内容", line])
    return ["项目", "内容"], kv_rows or [["内容", stripped]]


def _write_docx(path: Path, title: str, content: str, template: str) -> None:
    import docx

    doc = docx.Document()
    if title:
        doc.add_heading(title, level=1)
    if template == "table":
        headers, rows = _parse_rows(content)
        table = doc.add_table(rows=1 + len(rows), cols=len(headers))
        for col, text in enumerate(headers):
            table.cell(0, col).text = text
        for r_idx, row in enumerate(rows, 1):
            for col in range(len(headers)):
                table.cell(r_idx, col).text = row[col] if col < len(row) else ""
    else:
        for line in content.splitlines():
            clean = line.strip()
            if not clean:
                continue
            if template == "report" and clean.startswith("# "):
                doc.add_heading(clean[2:].strip(), level=1)
            elif template == "report" and clean.startswith("## "):
                doc.add_heading(clean[3:].strip(), level=2)
            else:
                doc.add_paragraph(clean)
    doc.save(str(path))


def _write_pdf(path: Path, title: str, content: str, template: str) -> None:
    import pymupdf

    parts: list[str] = []
    if title:
        parts.append(f"<h1 style='font-size:18px;margin:0 0 12px 0'>{html.escape(title)}</h1>")
    if template == "table":
        headers, rows = _parse_rows(content)
        th = "".join(f"<th style='border:1px solid #cbd5e1;padding:6px;background:#f1f5f9;text-align:left'>{html.escape(h)}</th>" for h in headers)
        tr_list = []
        for row in rows:
            tds = "".join(f"<td style='border:1px solid #cbd5e1;padding:6px'>{html.escape(row[i] if i < len(row) else '')}</td>" for i in range(len(headers)))
            tr_list.append(f"<tr>{tds}</tr>")
        parts.append(f"<table style='width:100%;border-collapse:collapse;font-size:11px'><thead><tr>{th}</tr></thead><tbody>{''.join(tr_list)}</tbody></table>")
    else:
        for line in content.splitlines():
            clean = line.strip()
            if not clean:
                continue
            if template == "report" and clean.startswith("## "):
                parts.append(f"<h2 style='font-size:14px;margin:10px 0 6px 0'>{html.escape(clean[3:].strip())}</h2>")
            elif template == "report" and clean.startswith("# "):
                parts.append(f"<h1 style='font-size:16px;margin:12px 0 6px 0'>{html.escape(clean[2:].strip())}</h1>")
            else:
                parts.append(f"<p style='font-size:11px;line-height:1.6;margin:4px 0'>{html.escape(clean)}</p>")

    story = pymupdf.Story(html=f"<div>{''.join(parts)}</div>")
    mediabox = pymupdf.paper_rect("a4")
    where = mediabox + (48, 48, -48, -48)
    writer = pymupdf.DocumentWriter(str(path))
    more = True
    while more:
        dev = writer.begin_page(mediabox)
        more, _ = story.place(where)
        story.draw(dev)
        writer.end_page()
    writer.close()


def _write_xlsx(path: Path, title: str, content: str, template: str) -> None:
    import openpyxl

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = (title or "导出数据")[:28]
    row_cursor = 1
    if title:
        ws.cell(row=row_cursor, column=1, value=title)
        row_cursor += 1
    if template == "plain":
        ws.cell(row=row_cursor, column=1, value="内容")
        row_cursor += 1
        for line in content.splitlines():
            if line.strip():
                ws.cell(row=row_cursor, column=1, value=line.strip())
                row_cursor += 1
    else:
        headers, rows = _parse_rows(content)
        for col, text in enumerate(headers, 1):
            ws.cell(row=row_cursor, column=col, value=text)
        row_cursor += 1
        for row in rows:
            for col in range(len(headers)):
                ws.cell(row=row_cursor, column=col + 1, value=row[col] if col < len(row) else "")
            row_cursor += 1
    wb.save(str(path))


def run_export(ctx: ExecContext, node: dict) -> Iterator[dict]:
    config = node["config"]
    fmt = config["format"]
    template = config["template"]
    title = ctx.pool.render(config.get("title", "")).strip()
    content = ctx.pool.render(config.get("content", "")).strip()
    if not content:
        raise AppError("导出内容为空，请检查引用的变量")
    stem = _clean_stem(ctx.pool.render(config.get("filename", "导出文档")))
    full_name = f"{stem}.{fmt}"
    export_id = uuid.uuid4().hex
    folder = _export_dir()
    file_path = folder / f"{export_id}.{fmt}"
    if fmt == "docx":
        _write_docx(file_path, title, content, template)
    elif fmt == "pdf":
        _write_pdf(file_path, title, content, template)
    elif fmt == "xlsx":
        _write_xlsx(file_path, title, content, template)
    else:
        raise AppError(f"不支持的文件格式：{fmt}")

    size = file_path.stat().st_size
    app_id = ctx.plan.app["id"] if ctx.plan and isinstance(ctx.plan.app, dict) else ""
    owner_id = ctx.user.id if ctx.user else ""
    meta = {
        "id": export_id,
        "appId": app_id,
        "ownerId": owner_id,
        "filename": full_name,
        "format": fmt,
        "mimeType": MIME_TYPES[fmt],
        "size": size,
        "createdAt": now(),
    }
    (folder / f"{export_id}.meta.json").write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    link = f"/api/flow-exports/{export_id}"
    return NodeResult(
        {"文件链接": link, "文件名": full_name, "文件格式": fmt, "文件编号": export_id},
        detail=f"已生成 {full_name}（{size} 字节）",
        output=link,
        inputs={"format": fmt, "template": template, "filename": full_name, "title": title},
    )
    yield


def load_export_file(export_id: str, user: User) -> tuple[Path, dict]:
    if not _SAFE_ID.match(export_id):
        raise AppError("文件不存在", 404)
    folder = _export_dir()
    meta_path = folder / f"{export_id}.meta.json"
    if not meta_path.is_file():
        raise AppError("文件不存在或已过期", 404)
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    allowed = user.is_admin or (meta.get("ownerId") and meta["ownerId"] == user.id)
    if not allowed and meta.get("appId"):
        row = get_app_row(meta["appId"])
        if row is not None and access.can_edit_app(user, row):
            allowed = True
    if not allowed:
        raise AppError("你没有权限下载这个文件", 403)
    file_path = folder / f"{export_id}.{meta['format']}"
    if not file_path.is_file():
        raise AppError("文件不存在", 404)
    return file_path, meta
