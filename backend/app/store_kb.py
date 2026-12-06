"""知识库升级（M2）新增的数据读写：逐文件切块设置与进度、分块增删改、命中计数、导入任务。

和 store.py 分开放，是为了让原来的大文件别再继续变长。
"""

import json

from .db import transaction
from .metadata import tag_text
from .store import _bool, _delete_fts, _metadata_value, document_out, new_id, now, recompute_status
from .textutil import search_tokens


# ---------- 文件：切块设置与处理进度 ----------

def set_document_chunk_config(document_id: str, override: dict) -> None:
    """保存文件自己的切块设置；传空字典表示恢复为沿用知识库默认。"""
    with transaction() as connection:
        connection.execute(
            "UPDATE documents SET chunk_config = ?, updated_at = ? WHERE id = ?",
            (json.dumps(override, ensure_ascii=False) if override else "", now(), document_id),
        )


def set_document_stage(document_id: str, stage: str, progress: int) -> None:
    with transaction() as connection:
        connection.execute("UPDATE documents SET stage = ?, progress = ? WHERE id = ?", (stage, progress, document_id))


# ---------- 分块：查询、增删改 ----------

def _chunk_out(row) -> dict:
    return {
        "id": row["id"],
        "documentId": row["document_id"],
        "knowledgeBaseId": row["knowledge_base_id"],
        "position": row["position"],
        "location": row["location"],
        "titlePath": row["title_path"],
        "content": row["content"],
        "context": row["context_text"],
        "tokenCount": row["token_count"],
        "hitCount": row["hit_count"],
        "edited": _bool(row["edited"]),
        "tags": _metadata_value(row["tags"]),
    }


def list_document_chunks(document_id: str, query: str, sort: str, page: int, page_size: int) -> dict:
    """某个文件的分块，支持搜索、按位置或按被引用次数排序、分页。"""
    where = "document_id = ?"
    params: list = [document_id]
    if query:
        where += " AND (instr(content, ?) > 0 OR instr(location, ?) > 0 OR instr(title_path, ?) > 0)"
        params += [query, query, query]
    order = "hit_count DESC, position" if sort == "hits" else "position"
    with transaction() as connection:
        total = connection.execute(f"SELECT COUNT(*) AS total FROM chunks WHERE {where}", params).fetchone()["total"]
        rows = connection.execute(
            f"SELECT * FROM chunks WHERE {where} ORDER BY {order} LIMIT ? OFFSET ?",
            [*params, page_size, (page - 1) * page_size],
        ).fetchall()
    return {"total": total, "page": page, "pageSize": page_size, "items": [_chunk_out(row) for row in rows]}


def get_chunk(chunk_id: str) -> dict | None:
    with transaction() as connection:
        row = connection.execute("SELECT * FROM chunks WHERE id = ?", (chunk_id,)).fetchone()
    return _chunk_out(row) if row else None


def _reindex(connection, chunk_id: str, content: str, tags_json: str) -> None:
    """把一个分块的关键词索引（全文检索表里的那一行）重写一遍。"""
    _delete_fts(connection, [chunk_id])
    indexed = content
    extra = tag_text(_metadata_value(tags_json))
    if extra:
        indexed = f"{indexed}\n{extra}"
    connection.execute(
        "INSERT INTO chunks_fts(chunk_id, tokens) VALUES (?, ?)", (chunk_id, " ".join(search_tokens(indexed)))
    )


def _sync_document_count(connection, document_id: str) -> None:
    connection.execute(
        "UPDATE documents SET chunk_count = (SELECT COUNT(*) FROM chunks WHERE document_id = ?), updated_at = ? WHERE id = ?",
        (document_id, now(), document_id),
    )


def update_chunk(chunk_id: str, content: str, location: str, embedding: bytes, dim: int, token_count: int) -> dict:
    """保存编辑后的分块：正文、位置、新的向量，并重写关键词索引。标记为「已编辑」。"""
    with transaction() as connection:
        connection.execute(
            """
            UPDATE chunks SET content = ?, location = ?, embedding = ?, embedding_dim = ?, token_count = ?, edited = 1
            WHERE id = ?
            """,
            (content, location, embedding, dim, token_count, chunk_id),
        )
        row = connection.execute("SELECT * FROM chunks WHERE id = ?", (chunk_id,)).fetchone()
        _reindex(connection, chunk_id, content, row["tags"])
    return _chunk_out(row)


def insert_chunk(
    document_id: str, knowledge_base_id: str, content: str, location: str, embedding: bytes, dim: int, token_count: int
) -> dict:
    """手动新增一个分块，放在文件的最后。继承文件的元数据标签。"""
    chunk_id = new_id()
    with transaction() as connection:
        document = connection.execute("SELECT metadata FROM documents WHERE id = ?", (document_id,)).fetchone()
        position = connection.execute(
            "SELECT COALESCE(MAX(position), -1) + 1 AS next FROM chunks WHERE document_id = ?", (document_id,)
        ).fetchone()["next"]
        connection.execute(
            """
            INSERT INTO chunks(
              id, knowledge_base_id, document_id, position, location, content, context_text,
              token_count, embedding, embedding_dim, tags, title_path, edited
            ) VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, '', 1)
            """,
            (chunk_id, knowledge_base_id, document_id, position, location, content, token_count, embedding, dim,
             document["metadata"] if document else ""),
        )
        row = connection.execute("SELECT * FROM chunks WHERE id = ?", (chunk_id,)).fetchone()
        _reindex(connection, chunk_id, content, row["tags"])
        _sync_document_count(connection, document_id)
        recompute_status(connection, knowledge_base_id)
    return _chunk_out(row)


def delete_chunk(chunk_id: str) -> bool:
    with transaction() as connection:
        row = connection.execute(
            "SELECT document_id, knowledge_base_id FROM chunks WHERE id = ?", (chunk_id,)
        ).fetchone()
        if row is None:
            return False
        _delete_fts(connection, [chunk_id])
        connection.execute("DELETE FROM chunks WHERE id = ?", (chunk_id,))
        _sync_document_count(connection, row["document_id"])
        recompute_status(connection, row["knowledge_base_id"])
    return True


def bump_hit_counts(chunk_ids: list[str]) -> None:
    """回答真正引用了这些分块，被引用次数各加 1（检索测试不算）。"""
    if not chunk_ids:
        return
    placeholders = ",".join("?" * len(chunk_ids))
    with transaction() as connection:
        connection.execute(f"UPDATE chunks SET hit_count = hit_count + 1 WHERE id IN ({placeholders})", chunk_ids)


# ---------- 导入任务 ----------

def create_import_job(knowledge_base_id: str, document_ids: list[str]) -> str:
    job_id = new_id()
    with transaction() as connection:
        connection.execute(
            "INSERT INTO import_jobs(id, knowledge_base_id, document_ids, created_at) VALUES (?, ?, ?, ?)",
            (job_id, knowledge_base_id, json.dumps(document_ids), now()),
        )
    return job_id


def get_import_job(job_id: str) -> dict | None:
    """任务状态由各文件的状态推出来：有文件在构建就是 running，否则看有没有失败的。"""
    with transaction() as connection:
        job = connection.execute("SELECT * FROM import_jobs WHERE id = ?", (job_id,)).fetchone()
        if job is None:
            return None
        ids = json.loads(job["document_ids"])
        rows = []
        if ids:
            placeholders = ",".join("?" * len(ids))
            rows = connection.execute(
                f"SELECT * FROM documents WHERE id IN ({placeholders}) ORDER BY selected_at", ids
            ).fetchall()
        documents = [document_out(row) for row in rows]
        statuses = {document["status"] for document in documents}
        if "building" in statuses or not documents:
            status = "running" if documents else "failed"
        elif statuses == {"ready"}:
            status = "done"
        elif "ready" in statuses:
            status = "partial"
        else:
            status = "failed"
        if status != "running" and not job["finished_at"]:
            connection.execute("UPDATE import_jobs SET finished_at = ? WHERE id = ?", (now(), job_id))
    total = len(documents) or 1
    progress = round(sum(100 if d["status"] == "ready" else d["progress"] for d in documents) / total)
    return {
        "id": job["id"],
        "knowledgeBaseId": job["knowledge_base_id"],
        "status": status,
        "progress": progress,
        "createdAt": job["created_at"],
        "documents": [
            {
                "id": d["id"],
                "name": d["name"],
                "status": d["status"],
                "stage": d["stage"],
                "progress": 100 if d["status"] == "ready" else d["progress"],
                "error": d["error"],
                "chunkCount": d["chunkCount"],
            }
            for d in documents
        ],
    }
