"""知识库升级（M2）新增的接口：导入向导、分块预览、分块管理、原文下载。

和 routes.py 分开放，是为了让原来的大文件不再继续变长。权限：角色必须是管理员或知识库管理员，并且对这个知识库有对应的权限档位（修改要「可编辑」，查看要「只读」以上）。
"""

import asyncio

from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, Field

from .access import KB_EDIT_ROLES, ensure_kb
from .auth import User, require_role
from .chunk_config import validate_override
from .chunk_preview import preview_document
from .config import files_dir
from .errors import AppError
from .pipeline import _require_embedding, prepare_build, run_build
from .store import get_document, get_knowledge_base_row, normalize_vector
from .store_kb import (
    create_import_job,
    delete_chunk,
    get_chunk,
    get_import_job,
    insert_chunk,
    list_document_chunks,
    set_document_chunk_config,
    update_chunk,
)
from .textutil import count_tokens

router = APIRouter(prefix="/api")
_TASKS: set[asyncio.Task] = set()


def _kb_dependency(need: str):
    """路径里的知识库编号 + 当前登录用户 → 要求角色是管理员/知识库管理员，并且对这个库至少有 need 这一档权限。"""

    def dependency(knowledge_base_id: str, user: User = Depends(require_role(*KB_EDIT_ROLES))) -> User:
        ensure_kb(user, knowledge_base_id, need)
        return user

    return dependency


kb_edit = _kb_dependency("edit")
kb_read = _kb_dependency("read")


class ImportItem(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    document_id: str = Field(alias="documentId")
    # 这个文件自己的切块设置；不给（None）就沿用知识库默认
    chunk_config: dict | None = Field(default=None, alias="chunkConfig")


class ImportIn(BaseModel):
    items: list[ImportItem]


class PreviewIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    chunk_config: dict | None = Field(default=None, alias="chunkConfig")
    limit: int = 30


class ChunkConfigIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    chunk_config: dict | None = Field(default=None, alias="chunkConfig")


class ChunkIn(BaseModel):
    content: str
    location: str = ""


def _knowledge_base(knowledge_base_id: str):
    row = get_knowledge_base_row(knowledge_base_id)
    if row is None:
        raise AppError("知识库不存在", 404)
    return row


def _document(knowledge_base_id: str, document_id: str):
    document = get_document(document_id)
    if document is None or document["knowledge_base_id"] != knowledge_base_id:
        raise AppError("文件不存在", 404)
    return document


@router.post("/knowledge-bases/{knowledge_base_id}/imports")
async def start_import(
    knowledge_base_id: str, payload: ImportIn, _user: User = Depends(kb_edit)
) -> dict:
    """导入向导的「开始导入」：保存每个文件的切块设置，然后只构建这几个文件。返回任务编号，页面用它查进度。"""
    knowledge_base = _knowledge_base(knowledge_base_id)
    if not payload.items:
        raise AppError("请选择要导入的文件")
    cleaned: dict[str, dict] = {}
    for item in payload.items:
        document = _document(knowledge_base_id, item.document_id)
        if document["status"] == "building":
            raise AppError(f"「{document['name']}」正在构建，请稍后再试", 409)
        cleaned[item.document_id] = validate_override(knowledge_base, item.chunk_config)
    document_ids = list(cleaned)
    # 先抢到构建名额再写设置，这样「知识库正在构建」时不会误改设置
    prepare_build(knowledge_base_id, True, document_ids)
    for document_id, override in cleaned.items():
        set_document_chunk_config(document_id, override)
    job_id = create_import_job(knowledge_base_id, document_ids)

    async def runner() -> None:
        await asyncio.to_thread(run_build, knowledge_base_id)

    task = asyncio.create_task(runner())
    _TASKS.add(task)
    task.add_done_callback(_TASKS.discard)
    return {"jobId": job_id, "documentIds": document_ids}


@router.get("/imports/{job_id}")
def read_import(job_id: str, user: User = Depends(require_role(*KB_EDIT_ROLES))) -> dict:
    job = get_import_job(job_id)
    if job is None:
        raise AppError("导入任务不存在", 404)
    ensure_kb(user, job["knowledgeBaseId"], "read")
    return job


@router.post("/knowledge-bases/{knowledge_base_id}/documents/{document_id}/chunk-preview")
def chunk_preview(
    knowledge_base_id: str, document_id: str, payload: PreviewIn, _user: User = Depends(kb_edit)
) -> dict:
    """分块预览：按选好的设置试切，不写库、不调用向量接口。"""
    knowledge_base = _knowledge_base(knowledge_base_id)
    document = _document(knowledge_base_id, document_id)
    override = validate_override(knowledge_base, payload.chunk_config)
    limit = min(max(payload.limit, 1), 100)
    return preview_document(knowledge_base, document, override, limit)


@router.get("/knowledge-bases/{knowledge_base_id}/documents/{document_id}/file")
def download_document(knowledge_base_id: str, document_id: str, _user: User = Depends(kb_read)):
    """下载文件原文（分块编辑页里「看原文」用）。"""
    document = _document(knowledge_base_id, document_id)
    path = files_dir() / document["stored_path"]
    if not path.exists():
        raise AppError("原文件已不在本机", 404)
    return FileResponse(path, filename=document["name"], media_type=document["mime_type"] or None)


@router.get("/knowledge-bases/{knowledge_base_id}/documents/{document_id}/chunks")
def read_document_chunks(
    knowledge_base_id: str,
    document_id: str,
    q: str = "",
    sort: str = Query(default="position", pattern="^(position|hits)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100, alias="pageSize"),
    _user: User = Depends(kb_read),
) -> dict:
    _document(knowledge_base_id, document_id)
    return list_document_chunks(document_id, q.strip(), sort, page, page_size)


def _embed_for_chunk(knowledge_base_id: str, document_id: str, content: str) -> tuple[bytes, int, int]:
    """为一段新正文算向量（调用知识库自己的 Embedding 模型），返回 (向量, 维度, Token 数)。"""
    from . import clients

    document = _document(knowledge_base_id, document_id)
    if document["status"] == "building":
        raise AppError("这个文件正在构建，请等构建完成再编辑分块", 409)
    knowledge_base = _knowledge_base(knowledge_base_id)
    provider, model = _require_embedding(knowledge_base["embedding_model_id"])
    blob, dimension = normalize_vector(clients.embed_query(provider, model, content))
    return blob, dimension, count_tokens(content)


def _clean_content(content: str) -> str:
    text = content.strip()
    if not text:
        raise AppError("分块内容不能为空")
    if len(text) > 8000:
        raise AppError("单个分块最多 8000 字，请拆成多块")
    return text


@router.post("/knowledge-bases/{knowledge_base_id}/documents/{document_id}/chunks")
def create_chunk(
    knowledge_base_id: str, document_id: str, payload: ChunkIn, _user: User = Depends(kb_edit)
) -> dict:
    """手动新增一个分块（放在文件最后），保存时会重新算向量和关键词索引。"""
    content = _clean_content(payload.content)
    blob, dimension, tokens = _embed_for_chunk(knowledge_base_id, document_id, content)
    return insert_chunk(
        document_id, knowledge_base_id, content, payload.location.strip() or "手动添加", blob, dimension, tokens
    )


@router.patch("/knowledge-bases/{knowledge_base_id}/chunks/{chunk_id}")
def edit_chunk(
    knowledge_base_id: str, chunk_id: str, payload: ChunkIn, _user: User = Depends(kb_edit)
) -> dict:
    """修改分块正文：保存后立刻重新算向量并更新关键词索引，检索马上用新内容。"""
    chunk = get_chunk(chunk_id)
    if chunk is None or chunk["knowledgeBaseId"] != knowledge_base_id:
        raise AppError("分块不存在", 404)
    content = _clean_content(payload.content)
    blob, dimension, tokens = _embed_for_chunk(knowledge_base_id, chunk["documentId"], content)
    return update_chunk(chunk_id, content, payload.location.strip() or chunk["location"], blob, dimension, tokens)


@router.delete("/knowledge-bases/{knowledge_base_id}/chunks/{chunk_id}")
def remove_chunk(knowledge_base_id: str, chunk_id: str, _user: User = Depends(kb_edit)) -> dict:
    chunk = get_chunk(chunk_id)
    if chunk is None or chunk["knowledgeBaseId"] != knowledge_base_id:
        raise AppError("分块不存在", 404)
    document = _document(knowledge_base_id, chunk["documentId"])
    if document["status"] == "building":
        raise AppError("这个文件正在构建，请等构建完成再编辑分块", 409)
    delete_chunk(chunk_id)
    return {"deleted": True}


@router.patch("/knowledge-bases/{knowledge_base_id}/documents/{document_id}/chunk-config")
def save_chunk_config(
    knowledge_base_id: str, document_id: str, payload: ChunkConfigIn, _user: User = Depends(kb_edit)
) -> dict:
    """只保存文件的切块设置，不重新构建（想马上生效，用 imports 接口）。"""
    knowledge_base = _knowledge_base(knowledge_base_id)
    _document(knowledge_base_id, document_id)
    override = validate_override(knowledge_base, payload.chunk_config)
    set_document_chunk_config(document_id, override)
    return {"chunkConfig": override or None}
