"""MinerU 文档解析工具：支持 submit / poll / sync 三种模式，保持 MinerU 表格原貌并保留图片。"""

from __future__ import annotations

import os
import time
from pathlib import Path

from app import mineru_api
from app.clean_pdf import extract_zip
from app.errors import AppError


def _with_secret_token(ctx, fn):
    token = ctx.get_secret("mineru_token")
    if not token:
        return fn()
    prev = os.environ.get("MINERU_API_TOKEN")
    os.environ["MINERU_API_TOKEN"] = token
    try:
        return fn()
    finally:
        if prev is None:
            os.environ.pop("MINERU_API_TOKEN", None)
        else:
            os.environ["MINERU_API_TOKEN"] = prev


def _collect_result(zip_url: str, data_id: str, ctx) -> tuple[str, list[dict]]:
    zip_path = ctx.work_dir / f"{data_id}.zip"
    extract_dir = ctx.work_dir / f"raw_{data_id}"
    mineru_api.download_zip(zip_url, zip_path)
    md_path = extract_zip(zip_path, extract_dir)
    markdown = md_path.read_text(encoding="utf-8")
    images_out: list[dict] = []
    img_dir = extract_dir / "images"
    if not img_dir.is_dir():
        img_dir = next(extract_dir.rglob("images"), None)
    if img_dir is not None and img_dir.is_dir():
        for file in sorted(img_dir.iterdir()):
            if file.is_file():
                saved = ctx.save_file(f"{data_id}_{file.name}", file)
                saved["originalName"] = file.name
                saved["partId"] = data_id
                images_out.append(saved)
    return markdown, images_out


def validate_credentials(secrets: dict) -> dict:
    """轻量校验 MinerU API Token 是否有效（只探测查询接口，不消耗解析额度）。"""
    import httpx

    token = str((secrets or {}).get("mineru_token") or "").strip()
    if not token:
        return {"ok": False, "message": "请填写 mineru_token"}
    headers = {"Authorization": f"Bearer {token}", "Accept": "*/*"}
    try:
        with httpx.Client(timeout=12) as client:
            resp = client.get(f"{mineru_api.API}/extract-results/batch/zhishu-auth-probe", headers=headers)
    except httpx.HTTPError as err:
        return {"ok": False, "message": f"无法连接 MinerU 服务：{err}"}
    if resp.status_code in {401, 403}:
        return {"ok": False, "message": "MinerU Token 无效或已过期（HTTP 401/403）"}
    try:
        body = resp.json()
    except ValueError:
        return {"ok": False, "message": f"MinerU 返回无法识别的响应（HTTP {resp.status_code}）"}
    code = str(body.get("code") or "")
    msg = str(body.get("msg") or "")
    low = msg.lower()
    if code in {"A0202", "A0211", "401", "403"} or "token" in low or "unauthorized" in low or "过期" in msg or "无效" in msg or "认证" in msg:
        return {"ok": False, "message": f"MinerU 鉴权失败：{msg or code}"}
    return {"ok": True, "message": "MinerU 账号令牌校验通过"}


def execute(args: dict, ctx) -> dict:
    mode = str(args.get("mode") or "sync").strip()
    data_id = str(args.get("data_id") or "p1").strip() or "p1"
    batch_id = str(args.get("batch_id") or "").strip()

    if mode in {"submit", "sync"}:
        if not args.get("pdf_file"):
            raise AppError("请提供待解析的 PDF 文件变量")
        pdf_path, name = ctx.read_file(args["pdf_file"])
        if not name.lower().endswith(".pdf"):
            raise AppError("MinerU 文档解析仅支持 .pdf 文件")
        batch_id = _with_secret_token(
            ctx,
            lambda: mineru_api.submit_pdf(pdf_path, model_version="vlm", data_id=data_id, filename=name),
        )
        if mode == "submit":
            return {
                "state": "submitted",
                "batch_id": batch_id,
                "markdown": "",
                "images": [],
                "summary": f"已提交分片 {data_id}（batch_id={batch_id}），请稍后查询取回。",
            }

    if not batch_id:
        raise AppError("poll 模式必须提供 batch_id")

    deadline = time.monotonic() + (int(args.get("poll_timeout_sec") or 300) if mode == "sync" else 0)
    while True:
        status = _with_secret_token(ctx, lambda: mineru_api.poll_pdf(batch_id, data_id))
        state = status["state"]
        if state == "failed":
            raise AppError(status["err"] or f"分片 {data_id} 解析失败")
        if state == "done" and status["zipUrl"]:
            markdown, images = _collect_result(status["zipUrl"], data_id, ctx)
            return {
                "state": "done",
                "batch_id": batch_id,
                "markdown": markdown,
                "images": images,
                "summary": f"分片 {data_id} 解析完成，共 {len(markdown)} 字、{len(images)} 张图片。",
            }
        if mode == "poll" or time.monotonic() >= deadline:
            progress = f"（{status['extracted']}/{status['total']} 页）" if status["total"] else ""
            return {
                "state": state or "running",
                "batch_id": batch_id,
                "markdown": "",
                "images": [],
                "summary": f"分片 {data_id} 仍在解析中{progress}。",
            }
        time.sleep(3)
