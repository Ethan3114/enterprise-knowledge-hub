"""MinerU 精准解析接口。

单次上传不能超过 200 页、200MB。超限的文件要先在本机拆开再传，
只在参数里写页码范围，服务端仍按整份文件计算。

密钥只从环境变量 MINERU_API_TOKEN 或数据目录里的 mineru.token 读取，不写进代码。
"""

from __future__ import annotations

import os
from pathlib import Path

import httpx

from .config import data_dir
from .errors import AppError

API = "https://mineru.net/api/v4"
MAX_PART_PAGES = 200
MAX_PART_BYTES = 200 * 1024 * 1024


def api_token() -> str:
    """读取密钥。没有配置时用中文说明，不把密钥内容写进错误。"""
    value = os.environ.get("MINERU_API_TOKEN", "").strip()
    if not value:
        path = data_dir() / "mineru.token"
        if path.is_file():
            value = path.read_text(encoding="utf-8").strip()
    if not value:
        raise AppError("服务器还没有配置 MinerU 密钥，暂时不能解析")
    return value


def submit_pdf(path: Path, *, model_version: str, data_id: str, filename: str | None = None) -> str:
    """申请上传地址、把这一片传上去，返回 batch_id。上传完成后由对方自动开始解析。"""
    if path.stat().st_size > MAX_PART_BYTES:
        raise AppError("这一片超过 200MB，请再拆小一点")
    token = api_token()
    upload_name = Path(filename or path.name).name or f"{data_id}.pdf"
    if not upload_name.lower().endswith(".pdf"):
        upload_name = f"{Path(upload_name).stem or data_id}.pdf"
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json", "Accept": "*/*"}
    payload = {
        "files": [{"name": upload_name, "data_id": data_id, "is_ocr": False}],
        "model_version": model_version,
        "enable_table": True,
        "enable_formula": True,
        "language": "ch",
    }
    try:
        with httpx.Client(timeout=60) as client:
            response = client.post(f"{API}/file-urls/batch", headers=headers, json=payload)
            body = _body(response)
            _raise_api(body)
            batch_id = str(body["data"]["batch_id"])
            upload_url = body["data"]["file_urls"][0]
            with path.open("rb") as handle:
                uploaded = client.put(upload_url, content=handle, timeout=300)
            if uploaded.status_code != 200:
                raise AppError("这一片没有传到解析服务，请稍后重试")
    except AppError:
        raise
    except httpx.HTTPError as error:
        raise AppError("连接解析服务失败，请稍后重试") from error
    return batch_id


def poll_pdf(batch_id: str, data_id: str) -> dict:
    """查一次进度，不等待。state 为 done / failed / running 等。"""
    token = api_token()
    headers = {"Authorization": f"Bearer {token}", "Accept": "*/*"}
    try:
        with httpx.Client(timeout=60) as client:
            response = client.get(f"{API}/extract-results/batch/{batch_id}", headers=headers)
            body = _body(response)
            _raise_api(body)
    except AppError:
        raise
    except httpx.HTTPError as error:
        raise AppError("查询解析进度失败，请稍后重试") from error
    items = body["data"].get("extract_result") or []
    if isinstance(items, dict):
        items = [items]
    chosen = next((item for item in items if str(item.get("data_id") or "") == data_id), None)
    if chosen is None and len(items) == 1:
        chosen = items[0]
    if chosen is None:
        return {"state": "pending", "zipUrl": "", "extracted": 0, "total": 0, "err": ""}
    progress = chosen.get("extract_progress") or {}
    return {
        "state": str(chosen.get("state") or "pending"),
        "zipUrl": str(chosen.get("full_zip_url") or ""),
        "extracted": int(progress.get("extracted_pages") or 0),
        "total": int(progress.get("total_pages") or 0),
        "err": str(chosen.get("err_msg") or ""),
    }


def download_zip(url: str, dest: Path) -> None:
    """把结果压缩包写到磁盘，不整包放进内存。"""
    dest.parent.mkdir(parents=True, exist_ok=True)
    try:
        with httpx.Client(timeout=300, follow_redirects=True) as client:
            with client.stream("GET", url) as response:
                if response.status_code != 200:
                    raise AppError("解析结果下载失败，请稍后发送「查看结果」再试")
                with dest.open("wb") as handle:
                    for chunk in response.iter_bytes():
                        handle.write(chunk)
    except AppError:
        raise
    except httpx.HTTPError as error:
        raise AppError("解析结果下载失败，请稍后发送「查看结果」再试") from error


def _body(response: httpx.Response) -> dict:
    try:
        body = response.json()
    except ValueError as error:
        raise AppError("解析服务返回的内容无法识别") from error
    if not isinstance(body, dict):
        raise AppError("解析服务返回的内容无法识别")
    return body


def _raise_api(body: dict) -> None:
    code = body.get("code")
    if code in (0, "0") and isinstance(body.get("data"), dict):
        return
    if code == -60006:
        raise AppError("这一片超过 200 页，请再拆小一点")
    if code == -60005:
        raise AppError("这一片超过 200MB，请再拆小一点")
    if str(code) in {"A0202", "A0211"}:
        raise AppError("MinerU 密钥无效或已过期")
    message = str(body.get("msg") or "解析服务拒绝了这次请求")
    if "sk-" in message or "Bearer" in message:
        message = "解析服务拒绝了这次请求"
    raise AppError(message)
