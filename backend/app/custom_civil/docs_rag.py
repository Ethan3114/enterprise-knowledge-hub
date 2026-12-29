"""双源融合资料库：项目专属资料上传/切段/MinerU 精洗 + 平台已有知识库融合检索。

规则（对标 PRD V2.2）：
  - 支持 PDF、Word（.docx）、Markdown（.md）、TXT（.txt），单个文件 <= 100MB；
  - 快速解析：PDF 平均每页提取不到 50 个字时，标「无文字，检索不到」，不入切段库，引导用户一键调用 MinerU 精洗；
  - 切段：每段约 800 字，相邻两段重叠 100 字；
  - 双源检索：提炼 truth_base 默认只检本项目资料（project_only=True，避免通用规范/其他项目数据混为本项目参数）；
    写章时融合检索本项目资料与挂载的平台知识库，每段标注【来源：项目资料·文件名】或【来源：规范库·文件名】。
"""

from __future__ import annotations

import math
import re
import tempfile
import threading
from pathlib import Path

from .. import retrieval
from ..auth import User
from ..config import files_dir
from ..db import transaction
from ..errors import AppError
from ..parsing import ParseError, parse_file
from ..store import new_id, now
from ..store_tools import get_tool_by_key
from ..tool_runner import run_tool
from ..uploads import save_upload

MAX_DOC_BYTES = 100 * 1024 * 1024
ALLOWED_EXTS = {"pdf", "docx", "md", "txt"}
CHUNK_SIZE = 800
CHUNK_OVERLAP = 100
MIN_CHARS_PER_PDF_PAGE = 50


def _civil_doc_dir() -> Path:
    d = files_dir() / "civil-docs"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _split_chunks(text: str, size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    cleaned = re.sub(r"\r\n?", "\n", text or "").strip()
    if not cleaned:
        return []
    chunks: list[str] = []
    step = max(100, size - overlap)
    start = 0
    total = len(cleaned)
    while start < total:
        end = min(total, start + size)
        if end < total:
            # 尽量在换行或句号边界切分
            window = cleaned[start + int(size * 0.65):end]
            cut = max(window.rfind("\n"), window.rfind("。"), window.rfind("；"))
            if cut >= 0:
                end = start + int(size * 0.65) + cut + 1
        piece = cleaned[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= total:
            break
        start = max(start + 1, end - overlap)
    return chunks


def _extract_fast_text(name: str, data: bytes) -> tuple[str, int, str]:
    """返回 (提取文本, 页数, 错误原因或 'no_text')。"""
    ext = Path(name).suffix.lower().lstrip(".")
    if ext not in ALLOWED_EXTS:
        raise AppError("当前格式不支持，请上传 PDF、Word（.docx）、Markdown 或 TXT")
    if len(data) > MAX_DOC_BYTES:
        raise AppError("上传失败，最大支持 100M 文件")
    if not data:
        raise AppError("文件内容为空")

    if ext in {"md", "txt"}:
        text = data.decode("utf-8", errors="ignore").strip()
        if not text:
            return "", 1, "no_text"
        return text, 1, ""

    if ext == "pdf":
        import pymupdf

        try:
            doc = pymupdf.open(stream=data, filetype="pdf")
        except Exception as err:
            raise AppError(f"PDF 损坏或无法打开：{err}") from err
        try:
            if doc.needs_pass:
                raise AppError("PDF 存在打开密码，无法解析")
            pages = doc.page_count
            parts = [doc[i].get_text("text") or "" for i in range(pages)]
        finally:
            doc.close()
        text = "\n\n".join(p.strip() for p in parts if p.strip()).strip()
        non_ws = len(re.sub(r"\s+", "", text))
        if pages > 0 and (non_ws / pages) < MIN_CHARS_PER_PDF_PAGE:
            return "", pages, "no_text"
        return text, pages, ""

    # .docx 走平台解析器
    with tempfile.TemporaryDirectory() as folder:
        fp = Path(folder) / Path(name).name
        fp.write_bytes(data)
        try:
            blocks = parse_file(fp, ocr_enabled=False, table_recognition=True, image_text_recognition=False, recognize=None)
        except ParseError as err:
            raise AppError(str(err)) from err
        except Exception as err:
            raise AppError(f"Word 文档解析失败：{err}") from err
    text = "\n\n".join(b.text.strip() for b in blocks if (b.text or "").strip()).strip()
    if not text:
        return "", 1, "no_text"
    return text, 1, ""


def doc_out(row) -> dict:
    return {
        "id": row["id"],
        "appId": row["app_id"],
        "filename": row["filename"],
        "size": row["size"],
        "pageCount": row["page_count"],
        "charCount": row["char_count"],
        "chunkCount": row["chunk_count"],
        "parseMode": row["parse_mode"],
        "status": row["status"],
        "error": row["error"],
        "canMineru": Path(row["filename"] or "").suffix.lower() == ".pdf",
        "createdByName": row["created_by_name"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def list_docs(app_id: str) -> list[dict]:
    with transaction() as conn:
        rows = conn.execute(
            "SELECT * FROM civil_docs WHERE app_id = ? ORDER BY created_at DESC, rowid DESC", (app_id,)
        ).fetchall()
    return [doc_out(r) for r in rows]


def get_doc(doc_id: str) -> dict | None:
    with transaction() as conn:
        row = conn.execute("SELECT * FROM civil_docs WHERE id = ?", (doc_id,)).fetchone()
    return doc_out(row) if row else None


def delete_doc(app_id: str, doc_id: str) -> None:
    with transaction() as conn:
        row = conn.execute("SELECT id FROM civil_docs WHERE id = ? AND app_id = ?", (doc_id, app_id)).fetchone()
        if row is None:
            raise AppError("资料不存在", 404)
        conn.execute("DELETE FROM civil_docs WHERE id = ?", (doc_id,))
    (_civil_doc_dir() / f"{doc_id}.bin").unlink(missing_ok=True)


def upload_project_doc(app_id: str, filename: str, data: bytes, user: User) -> dict:
    clean_name = Path(filename or "未命名文件").name[:120] or "未命名文件"
    ext = Path(clean_name).suffix.lower().lstrip(".")
    if ext not in ALLOWED_EXTS:
        raise AppError("当前格式不支持，请上传 PDF、Word（.docx）、Markdown 或 TXT")
    if len(data) > MAX_DOC_BYTES:
        raise AppError("上传失败，最大支持 100M 文件")

    doc_id = new_id()
    ts = now()
    (_civil_doc_dir() / f"{doc_id}.bin").write_bytes(data)

    status = "ready"
    err_msg = ""
    text = ""
    pages = 0
    chunks: list[str] = []
    try:
        text, pages, flag = _extract_fast_text(clean_name, data)
        if flag == "no_text":
            status = "no_text"
            err_msg = "扫描件或图片型文档（每页有效文字不足 50 字），检索不到；可点击「MinerU 精洗」解析"
        else:
            chunks = _split_chunks(text)
            if not chunks:
                status = "no_text"
                err_msg = "未提取到有效文字"
    except AppError as err:
        status = "failed"
        err_msg = err.message
    except Exception as err:
        status = "failed"
        err_msg = str(err)[:160]

    char_count = len(re.sub(r"\s+", "", text))
    with transaction() as conn:
        conn.execute(
            """
            INSERT INTO civil_docs(
              id, app_id, filename, size, page_count, char_count, chunk_count,
              parse_mode, status, error, source_upload_id, created_by, created_by_name, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'fast', ?, ?, NULL, ?, ?, ?, ?)
            """,
            (doc_id, app_id, clean_name, len(data), pages, char_count, len(chunks),
             status, err_msg, user.id, user.name, ts, ts),
        )
        for idx, chunk in enumerate(chunks, 1):
            conn.execute(
                """
                INSERT INTO civil_chunks(id, app_id, doc_id, filename, chunk_index, content, char_count)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (new_id(), app_id, doc_id, clean_name, idx, chunk, len(re.sub(r"\s+", "", chunk))),
            )
    return get_doc(doc_id)  # type: ignore[return-value]


def trigger_mineru_clean(app_id: str, doc_id: str, user: User) -> dict:
    """复用平台已注册的 pdf_strip_watermark + mineru_parse_pdf（含工具服务账号）在后台精洗 PDF 并入项目资料库。"""
    with transaction() as conn:
        row = conn.execute("SELECT * FROM civil_docs WHERE id = ? AND app_id = ?", (doc_id, app_id)).fetchone()
        if row is None:
            raise AppError("资料不存在", 404)
        filename = str(row["filename"])
        if not filename.lower().endswith(".pdf"):
            raise AppError("只有 PDF 文件支持 MinerU 精洗解析")
        raw_path = _civil_doc_dir() / f"{doc_id}.bin"
        if not raw_path.is_file():
            raise AppError("原始 PDF 文件已不存在，请重新上传")
        mineru_tool = get_tool_by_key("mineru_parse_pdf")
        if mineru_tool is None or not mineru_tool.get("enabled"):
            raise AppError("平台未启用「MinerU 文档解析」工具，请先在工具库注册并配置服务账号")
        conn.execute(
            "UPDATE civil_docs SET status = 'processing', parse_mode = 'mineru', error = '', updated_at = ? WHERE id = ?",
            (now(), doc_id),
        )

    def _worker() -> None:
        try:
            raw_bytes = raw_path.read_bytes()
            saved = save_upload(user.id, filename, raw_bytes)
            file_arg: object = saved
            strip_tool = get_tool_by_key("pdf_strip_watermark")
            if strip_tool and strip_tool.get("enabled"):
                s_res = run_tool(strip_tool, {"pdf_file": saved}, app_id=app_id, user_id=user.id, actor=user.name, source="flow")
                if s_res.ok and isinstance(s_res.data, dict) and s_res.data.get("clean_pdf"):
                    file_arg = s_res.data["clean_pdf"]
            m_tool = get_tool_by_key("mineru_parse_pdf")
            if not m_tool:
                raise AppError("找不到 MinerU 文档解析工具")
            m_res = run_tool(
                m_tool,
                {"pdf_file": file_arg, "mode": "sync", "data_id": "p1"},
                app_id=app_id,
                user_id=user.id,
                actor=user.name,
                source="flow",
            )
            if not m_res.ok or not isinstance(m_res.data, dict):
                raise AppError(m_res.error or m_res.summary or "MinerU 解析失败")
            md = str(m_res.data.get("markdown") or "").strip()
            chunks = _split_chunks(md)
            if not chunks:
                raise AppError("MinerU 解析完成但未提取到有效文字")
            char_count = len(re.sub(r"\s+", "", md))
            with transaction() as conn:
                conn.execute("DELETE FROM civil_chunks WHERE doc_id = ?", (doc_id,))
                for idx, chunk in enumerate(chunks, 1):
                    conn.execute(
                        """
                        INSERT INTO civil_chunks(id, app_id, doc_id, filename, chunk_index, content, char_count)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                        (new_id(), app_id, doc_id, filename, idx, chunk, len(re.sub(r"\s+", "", chunk))),
                    )
                conn.execute(
                    """
                    UPDATE civil_docs
                    SET status = 'ready', parse_mode = 'mineru', char_count = ?, chunk_count = ?, error = '', updated_at = ?
                    WHERE id = ?
                    """,
                    (char_count, len(chunks), now(), doc_id),
                )
        except Exception as err:
            msg = err.message if isinstance(err, AppError) else str(err)[:180]
            with transaction() as conn:
                conn.execute(
                    "UPDATE civil_docs SET status = 'failed', error = ?, updated_at = ? WHERE id = ?",
                    (msg, now(), doc_id),
                )

    threading.Thread(target=_worker, name=f"civil-mineru-{doc_id[:8]}", daemon=True).start()
    return get_doc(doc_id)  # type: ignore[return-value]


# ---------- 双源检索（项目资料 + 挂载平台知识库） ----------

_TOKEN_RE = re.compile(r"[A-Za-z0-9._-]+|[\u4e00-\u9fff]{2,}")


def _extract_terms(query: str) -> list[str]:
    terms: list[str] = []
    for raw in _TOKEN_RE.findall(query or ""):
        if re.fullmatch(r"[\u4e00-\u9fff]+", raw):
            if len(raw) <= 4:
                terms.append(raw)
            else:
                terms.append(raw)
                for i in range(0, len(raw) - 1):
                    terms.append(raw[i:i + 2])
                for i in range(0, len(raw) - 2):
                    terms.append(raw[i:i + 3])
        else:
            terms.append(raw.lower())
    # 去重保序
    return list(dict.fromkeys(t for t in terms if len(t) >= 2))[:40]


def _score_chunk(content: str, terms: list[str]) -> float:
    if not content or not terms:
        return 0.0
    low = content.lower()
    score = 0.0
    hits = 0
    for term in terms:
        cnt = low.count(term)
        if cnt > 0:
            hits += 1
            weight = 2.0 if len(term) >= 3 else 1.0
            score += weight * (1.0 + math.log1p(cnt))
    return score + hits * 0.5


def retrieve_dual_source(
    app_id: str,
    kb_ids: list[str],
    query: str,
    *,
    limit: int = 6,
    project_only: bool = False,
) -> list[dict]:
    """双源融合检索，返回 [{id, sourceLabel, filename, origin, content, score}]。"""
    terms = _extract_terms(query)
    results: list[dict] = []

    with transaction() as conn:
        # 1. 本项目专属资料（civil_chunks）
        rows = conn.execute(
            """
            SELECT c.id, c.filename, c.chunk_index, c.content
            FROM civil_chunks c
            JOIN civil_docs d ON d.id = c.doc_id
            WHERE c.app_id = ? AND d.status = 'ready'
            """,
            (app_id,),
        ).fetchall()
        scored_proj: list[tuple[float, dict]] = []
        for r in rows:
            sc = _score_chunk(r["content"], terms)
            if sc > 0 or not terms:
                scored_proj.append((
                    sc,
                    {
                        "id": f"proj:{r['id']}",
                        "filename": r["filename"],
                        "sourceLabel": f"项目资料·{r['filename']}",
                        "origin": "project",
                        "content": r["content"],
                        "score": round(sc, 3),
                    },
                ))
        scored_proj.sort(key=lambda x: x[0], reverse=True)
        # 若项目资料有内容但关键词未直接命中，取前 2 段保底供参考
        if not scored_proj and rows:
            for r in rows[:min(2, limit)]:
                scored_proj.append((0.1, {
                    "id": f"proj:{r['id']}",
                    "filename": r["filename"],
                    "sourceLabel": f"项目资料·{r['filename']}",
                    "origin": "project",
                    "content": r["content"],
                    "score": 0.1,
                }))

        if project_only or not kb_ids:
            return [item for _, item in scored_proj[:limit]]

        # 2. 挂载的平台知识库（全文 FTS 检索）
        kb_hits: list[dict] = []
        kb_chunk_ids = retrieval.keyword_ranking(conn, kb_ids, query)[:max(limit, 8)]
        if kb_chunk_ids:
            placeholders = ",".join("?" * len(kb_chunk_ids))
            kb_rows = conn.execute(
                f"""
                SELECT chunks.id, chunks.content, documents.name AS doc_name, knowledge_bases.name AS kb_name
                FROM chunks
                JOIN documents ON documents.id = chunks.document_id
                JOIN knowledge_bases ON knowledge_bases.id = chunks.knowledge_base_id
                WHERE chunks.id IN ({placeholders})
                """,
                kb_chunk_ids,
            ).fetchall()
            by_id = {r["id"]: r for r in kb_rows}
            for rank, cid in enumerate(kb_chunk_ids):
                r = by_id.get(cid)
                if not r:
                    continue
                kb_hits.append({
                    "id": f"kb:{r['id']}",
                    "filename": r["doc_name"],
                    "sourceLabel": f"规范库({r['kb_name']})·{r['doc_name']}",
                    "origin": "kb",
                    "content": r["content"],
                    "score": round(max(0.5, 10.0 - rank * 0.8), 3),
                })

    # 融合：本项目资料优先占 ~2/3，规范库占 ~1/3，去重后补齐到 limit
    proj_quota = max(2, math.ceil(limit * 0.67)) if kb_hits else limit
    chosen = [item for _, item in scored_proj[:proj_quota]]
    kb_quota = max(0, limit - len(chosen))
    chosen.extend(kb_hits[:kb_quota])
    if len(chosen) < limit:
        seen = {x["id"] for x in chosen}
        for _, item in scored_proj[proj_quota:]:
            if item["id"] not in seen and len(chosen) < limit:
                chosen.append(item)
                seen.add(item["id"])
        for item in kb_hits[kb_quota:]:
            if item["id"] not in seen and len(chosen) < limit:
                chosen.append(item)
                seen.add(item["id"])
    return chosen[:limit]
