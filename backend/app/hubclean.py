"""代码节点里可以写的清洗步骤。

去水印、按 200 页切开、提交 MinerU、取回合并，都从这里调用。
脚本里写 `import hubclean` 就能看见这些步骤，不必再做一种专用节点。
密钥留在服务器上，脚本里不写密钥。
"""

from __future__ import annotations

import json
import shutil
import threading
from pathlib import Path

import pymupdf

from . import mineru_api
from .agent_store import get_uploads
from .clean_job import chat_upload_file, job_dir, latest_job, load_job, remember_latest, save_job
from .clean_pdf import extract_zip, merge_results, part_ready, prepare_parts
from .errors import AppError
from .store import new_id, now

# 测试可以把这一页上限改小，用来确认超页会切开。正式运行是 200。
PART_PAGES = 200

# 代码节点在单独的线程里跑。登录信息由那条线程自己记下，不靠会随线程切换失效的上下文变量。
_LOCAL = threading.local()


def activate(user_id: str, upload_ids: list[str]) -> None:
    """这次代码运行是谁、带了哪些上传。只在执行代码的那条线程里调用。"""
    _LOCAL.user_id = user_id
    _LOCAL.upload_ids = list(upload_ids)


def clear() -> None:
    _LOCAL.user_id = ""
    _LOCAL.upload_ids = []


def _run() -> dict:
    user_id = getattr(_LOCAL, "user_id", "")
    if not user_id:
        raise AppError("请先登录后再清洗")
    return {"userId": user_id, "uploadIds": list(getattr(_LOCAL, "upload_ids", []))}


def split_current() -> dict:
    """把当前对话里的那一份 PDF 去水印并按页切开，记到这个人的任务单上。"""
    current = _run()
    rows = _pdf_rows(current["userId"], current["uploadIds"])
    if len(rows) != 1:
        raise AppError("一次请上传一份 PDF")
    row = rows[0]
    source_file = chat_upload_file(row["id"])
    if not source_file.is_file():
        raise AppError("上传的 PDF 已经过期，请重新上传")
    job_id = new_id()
    folder = job_dir(job_id)
    folder.mkdir(parents=True, exist_ok=True)
    source = folder / "source.pdf"
    shutil.copyfile(source_file, source)
    _reject_locked(source)
    prepared = prepare_parts(source, folder, max_pages=PART_PAGES)
    payload = {
        "id": job_id,
        "userId": current["userId"],
        "sourceName": row["name"],
        "createdAt": now(),
        "pageCount": prepared["pageCount"],
        "partCount": prepared["partCount"],
        "note": prepared["note"],
        "parts": prepared["parts"],
    }
    save_job(payload)
    remember_latest(current["userId"], job_id)
    return {
        "ids": "[" + ",".join(f'"{item["id"]}"' for item in prepared["parts"]) + "]",
        "pages": str(prepared["pageCount"]),
        "count": str(prepared["partCount"]),
        "note": prepared["note"],
    }


def submit_part(part_id: str, model: str = "vlm") -> str:
    """把任务单里的一片提交给 MinerU。不等解析结束。"""
    current = _run()
    job = latest_job(current["userId"])
    part = next((item for item in job["parts"] if item["id"] == part_id), None)
    if part is None:
        raise AppError(f"找不到分片 {part_id}")
    if part.get("batchId"):
        return f"第 {part['start']}-{part['end']} 页已经提交"
    path = job_dir(job["id"]) / part["file"]
    batch_id = mineru_api.submit_pdf(path, model_version=model, data_id=part_id)
    part["batchId"] = batch_id
    save_job(job)
    return f"第 {part['start']}-{part['end']} 页已提交"


def fetch() -> dict:
    """按这个人最近一张任务单取回各片。没好齐就说明还要等。"""
    current = _run()
    job = latest_job(current["userId"])
    folder = job_dir(job["id"])
    ready = folder / "retrieval.md"
    if ready.is_file():
        preview = ready.read_text(encoding="utf-8")[:800]
        return {"note": "合并后的 Markdown 已经准备好。", "preview": preview, "download": _download_lines(job["id"], (folder / "images.zip").is_file())}
    pending: list[str] = []
    for part in job["parts"]:
        if part_ready(folder / "raw" / part["id"]):
            continue
        batch_id = part.get("batchId") or ""
        if not batch_id:
            raise AppError("还有分片没有提交成功，请重新上传这份 PDF")
        status = mineru_api.poll_pdf(batch_id, part["id"])
        state = status["state"]
        if state == "failed":
            raise AppError(status["err"] or f"第 {part['start']}-{part['end']} 页解析失败")
        if state != "done":
            progress = f"，已完成 {status['extracted']}/{status['total']} 页" if status["total"] else ""
            pending.append(f"第 {part['start']}-{part['end']} 页还在解析{progress}")
            continue
        if not status["zipUrl"]:
            pending.append(f"第 {part['start']}-{part['end']} 页已完成，但结果还没给出下载地址")
            continue
        zip_path = folder / "raw" / f"{part['id']}.zip"
        mineru_api.download_zip(status["zipUrl"], zip_path)
        extract_zip(zip_path, folder / "raw" / part["id"])
        zip_path.unlink(missing_ok=True)
    if pending:
        note = "还没全部解析完。" + " ".join(pending) + "。请稍后再发送：查看结果"
        return {"note": note, "preview": "", "download": ""}
    merged = merge_results(folder, job["parts"], job.get("sourceName") or "文档.pdf")
    (folder / "meta.json").write_text(
        json.dumps({"userId": current["userId"], "sourceName": job.get("sourceName") or ""}, ensure_ascii=False),
        encoding="utf-8",
    )
    _cleanup_parts(folder)
    return {
        "note": merged["note"],
        "preview": merged["preview"],
        "download": _download_lines(job["id"], merged["hasImages"]),
    }


def _pdf_rows(user_id: str, upload_ids: list[str]) -> list[dict]:
    if not upload_ids:
        raise AppError("请先上传一份 PDF")
    rows = get_uploads(upload_ids, user_id)
    pdfs = [row for row in rows if str(row["name"]).lower().endswith(".pdf")]
    if not pdfs:
        raise AppError("请上传 PDF。Word 和图片这一版先不收")
    return pdfs


def _reject_locked(path: Path) -> None:
    try:
        document = pymupdf.open(path)
    except Exception as error:
        raise AppError("这份 PDF 打不开") from error
    try:
        if document.needs_pass:
            raise AppError("这份 PDF 有打开密码，不能清洗")
    finally:
        document.close()


def _download_lines(job_id: str, has_images: bool) -> str:
    lines = ["合并 Markdown：", f"/api/clean-results/{job_id}/retrieval.md"]
    if has_images:
        lines.extend(["图片：", f"/api/clean-results/{job_id}/images.zip"])
    return "\n".join(lines)


def _cleanup_parts(folder: Path) -> None:
    for name in ("source.pdf", "cleaned.pdf"):
        path = folder / name
        if path.is_file():
            path.unlink()
    parts = folder / "parts"
    if parts.is_dir():
        shutil.rmtree(parts, ignore_errors=True)
