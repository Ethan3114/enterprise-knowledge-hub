"""一次清洗任务落在磁盘上的目录。流程停下来之后，下一条消息还要能找到它。"""

from __future__ import annotations

import json
import re
from pathlib import Path

from .config import files_dir
from .errors import AppError

_JOB_ID = re.compile(r"^[A-Za-z0-9-]{8,40}$")


def jobs_root() -> Path:
    directory = files_dir() / "clean-results"
    directory.mkdir(parents=True, exist_ok=True)
    return directory


def job_dir(job_id: str) -> Path:
    if not _JOB_ID.match(job_id or ""):
        raise AppError("找不到这次清洗", 404)
    return jobs_root() / job_id


def chat_upload_file(upload_id: str) -> Path:
    return files_dir() / "chat-uploads" / f"{upload_id}.bin"


def save_job(payload: dict) -> None:
    path = job_dir(payload["id"]) / "job.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def load_job(job_id: str) -> dict:
    path = job_dir(job_id) / "job.json"
    if not path.is_file():
        raise AppError("找不到这次清洗", 404)
    return json.loads(path.read_text(encoding="utf-8"))


def remember_latest(user_id: str, job_id: str) -> None:
    folder = jobs_root() / "by-user"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{user_id}.txt").write_text(job_id, encoding="utf-8")


def latest_job(user_id: str) -> dict:
    pointer = jobs_root() / "by-user" / f"{user_id}.txt"
    if not pointer.is_file():
        raise AppError("还没有提交过清洗。请先上传一份 PDF")
    job = load_job(pointer.read_text(encoding="utf-8").strip())
    if job.get("userId") != user_id:
        raise AppError("找不到这次清洗", 404)
    return job


def result_file(job_id: str, name: str, user) -> Path:
    """下载检索稿或图片包。别人的结果当作不存在。"""
    if name not in {"retrieval.md", "images.zip"}:
        raise AppError("找不到这份结果", 404)
    folder = job_dir(job_id)
    meta_path = folder / "meta.json"
    if not meta_path.is_file():
        raise AppError("找不到这份结果", 404)
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    if meta.get("userId") != user.id and not user.is_admin:
        raise AppError("找不到这份结果", 404)
    path = folder / name
    if not path.is_file():
        raise AppError("结果还没准备好", 404)
    return path
