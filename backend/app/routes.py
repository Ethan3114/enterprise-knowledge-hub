"""页面使用的 HTTP 接口：服务商、模型、知识库、在线对话、系统日志。

身份来自登录（见 auth.py / routes_auth.py）；角色决定「能做哪类事」，资源级权限（access.py）决定「能碰哪一个」。
"""

import asyncio
import json
import re
import sqlite3
from typing import Literal
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from . import access, audit
from .auth import User, current_user, require_role
from .dialogue import hit_out, iter_chat, retrieve_knowledge_bases
from .app_engine import iter_app_conversation_turn
from .handoff_flow import iter_human_turn
from .handoff_store import latest_for_conversation, open_for_conversation, queue_position
from .app_store import reset_apps, strip_knowledge_base
from .store_tools import reset_tools
from .errors import AppError
from .pipeline import prepare_build, run_build, save_uploads
from .store import (
    delete_document,
    delete_knowledge_base,
    delete_model,
    delete_provider,
    get_knowledge_base,
    get_knowledge_base_row,
    get_model_bundle,
    get_provider_row,
    get_vision,
    insert_conversation,
    insert_knowledge_base,
    insert_log,
    insert_model,
    insert_provider,
    list_chunks,
    list_conversations,
    list_knowledge_bases,
    list_models,
    list_providers,
    query_logs,
    set_provider_connection,
    reset_workspace,
    set_vision,
    summarize_logs,
    update_knowledge_base,
    update_model_meta,
    set_default_llm,
    get_conversation,
    get_message_row,
    set_message_feedback,
)
from . import clients
from .model_params import rules_for
from .routes_kb import kb_edit, kb_read
from .chunking import CHUNK_METHODS
from .kb_meta import KB_TYPES, enrich

router = APIRouter(prefix="/api")
_TASKS: set[asyncio.Task] = set()
PROVIDER_KINDS = {"aihubmix", "tongyi", "deepseek", "custom", "local"}
CAPABILITIES = {
    "aihubmix": {"llm", "embedding", "rerank"},
    "tongyi": {"llm", "embedding", "rerank"},
    "deepseek": {"llm"},
    # 自定义地址和本机部署（Ollama、vLLM 等）：只要是 OpenAI 兼容接口，三类模型都允许。
    "custom": {"llm", "embedding", "rerank"},
    "local": {"llm", "embedding", "rerank"},
}


class ProviderIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    kind: str
    name: str
    base_url: str = Field(alias="baseUrl")
    api_key: str = Field(default="", alias="apiKey")


class ModelIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    provider_id: str = Field(alias="providerId")
    display_name: str = Field(alias="displayName")
    model_id: str = Field(alias="modelId")
    capability: str
    supports_vision: bool = Field(default=False, alias="supportsVision")
    # 模型元数据（都可以不填）：上下文长度、能力标签、向量维度、是否支持工具调用
    context_window: int | None = Field(default=None, alias="contextWindow")
    tags: list[str] = Field(default_factory=list)
    dims: int | None = None
    supports_tools: bool = Field(default=False, alias="supportsTools")


class ModelPatch(BaseModel):
    """只改模型的元数据，不改它连哪个服务商、叫什么模型 ID。"""

    model_config = ConfigDict(populate_by_name=True)
    display_name: str | None = Field(default=None, alias="displayName")
    context_window: int | None = Field(default=None, alias="contextWindow")
    tags: list[str] | None = None
    dims: int | None = None
    supports_tools: bool | None = Field(default=None, alias="supportsTools")


class VisionIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    model_config_id: str | None = Field(alias="modelConfigId")


class SettingsIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    ocr_enabled: bool = Field(alias="ocrEnabled")
    table_recognition: bool = Field(alias="tableRecognition")
    image_text_recognition: bool = Field(alias="imageTextRecognition")
    embedding_model_id: str | None = Field(default=None, alias="embeddingModelId")
    rerank_model_id: str | None = Field(default=None, alias="rerankModelId")
    chunk_size: int = Field(alias="chunkSize")
    chunk_overlap: int = Field(alias="chunkOverlap")
    chunk_method: str = Field(default="recursive", alias="chunkMethod")
    child_chunk_size: int = Field(default=200, alias="childChunkSize")
    rows_per_chunk: int = Field(default=1, alias="rowsPerChunk")
    header_as_context: bool = Field(default=True, alias="headerAsContext")
    retrieval_mode: str = Field(alias="retrievalMode")
    retrieval_count: int = Field(alias="retrievalCount")
    score_threshold: float = Field(alias="scoreThreshold")
    max_context_tokens: int = Field(alias="maxContextTokens")
    query_optimization: bool = Field(alias="queryOptimization")
    rerank_enabled: bool = Field(alias="rerankEnabled")


class KnowledgeIn(BaseModel):
    name: str
    description: str = ""
    type: str = "general"


class KnowledgeUpdate(BaseModel):
    name: str
    description: str = ""
    type: str | None = None
    color: str | None = None
    settings: SettingsIn


class BuildIn(BaseModel):
    rebuild: bool = False


class RetrieveIn(BaseModel):
    """检索测试：query 之外的参数都是「这一次临时用」的，不会改动知识库自己的设置。"""

    model_config = ConfigDict(populate_by_name=True)
    query: str
    retrieval_mode: Literal["hybrid", "semantic", "keyword"] | None = Field(default=None, alias="retrievalMode")
    retrieval_count: int | None = Field(default=None, alias="retrievalCount")
    score_threshold: float | None = Field(default=None, alias="scoreThreshold")
    rerank_enabled: bool | None = Field(default=None, alias="rerankEnabled")


class MessageIn(BaseModel):
    """发消息。普通对话必须选知识库和模型；应用对话可以不选（用应用配置里的），
    表单型应用还会带上 fields。"""

    model_config = ConfigDict(populate_by_name=True)
    content: str = ""
    knowledge_base_ids: list[str] | None = Field(default=None, alias="knowledgeBaseIds")
    model_config_id: str | None = Field(default=None, alias="modelConfigId")
    fields: dict[str, str] = Field(default_factory=dict)
    # 对话里上传的文件编号（先 POST /api/uploads 拿到）。
    upload_ids: list[str] = Field(default_factory=list, alias="uploadIds", max_length=10)


class FeedbackIn(BaseModel):
    """对一条回答的评价：up=👍，down=👎，空字符串=取消评价。"""

    value: Literal["up", "down", ""]
    reason: str = Field(default="", max_length=200)


def _clean_url(value: str) -> str:
    candidate = value.strip().rstrip("/")
    parsed = urlparse(candidate)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise AppError("请填写有效的服务地址")
    return candidate


def _settings_dict(settings: SettingsIn, current) -> dict:
    if not 100 <= settings.chunk_size <= 4000:
        raise AppError("分块大小需要在 100 到 4000 之间")
    if not 0 <= settings.chunk_overlap <= 1000:
        raise AppError("重叠长度需要在 0 到 1000 之间")
    if settings.chunk_overlap >= settings.chunk_size:
        raise AppError("分块重叠长度必须小于分块大小")
    if settings.chunk_method not in CHUNK_METHODS:
        raise AppError("请选择切分方式")
    if settings.chunk_method == "parent_child" and not 50 <= settings.child_chunk_size < settings.chunk_size:
        raise AppError("子块大小要小于分块大小，并且至少 50")
    if not 1 <= settings.rows_per_chunk <= 50:
        raise AppError("每块行数需要在 1 到 50 之间")
    if settings.retrieval_mode not in {"hybrid", "semantic", "keyword"}:
        raise AppError("请选择检索方式")
    if not 1 <= settings.retrieval_count <= 100:
        raise AppError("候选片段数量需要在 1 到 100 之间")
    if not 0 <= settings.score_threshold <= 1:
        raise AppError("最低相关度需要在 0 到 1 之间")
    if not 256 <= settings.max_context_tokens <= 100000:
        raise AppError("引用 Token 上限超出范围")
    embedding_model_id = settings.embedding_model_id or None
    rerank_model_id = settings.rerank_model_id or None
    if current["embedding_locked"] and embedding_model_id != current["embedding_model_id"]:
        raise AppError("知识库已经用当前 Embedding 模型构建。请先移除全部文件，再更换模型", 409)
    if embedding_model_id:
        bundle = get_model_bundle(embedding_model_id)
        if bundle is None or bundle[1]["capability"] != "embedding":
            raise AppError("请选择 Embedding 模型")
    if rerank_model_id:
        bundle = get_model_bundle(rerank_model_id)
        if bundle is None or bundle[1]["capability"] != "rerank":
            raise AppError("请选择 Rerank 模型")
    return {
        "ocr_enabled": settings.ocr_enabled,
        "table_recognition": settings.table_recognition,
        "image_text_recognition": settings.image_text_recognition,
        "embedding_model_id": embedding_model_id,
        "rerank_model_id": rerank_model_id,
        "chunk_size": settings.chunk_size,
        "chunk_overlap": settings.chunk_overlap,
        "chunk_method": settings.chunk_method,
        "child_chunk_size": settings.child_chunk_size,
        "rows_per_chunk": settings.rows_per_chunk,
        "header_as_context": settings.header_as_context,
        "retrieval_mode": settings.retrieval_mode,
        "retrieval_count": settings.retrieval_count,
        "score_threshold": settings.score_threshold,
        "max_context_tokens": settings.max_context_tokens,
        "query_optimization": settings.query_optimization,
        "rerank_enabled": settings.rerank_enabled,
    }


def _integrity(error: sqlite3.IntegrityError) -> AppError:
    text = str(error).lower()
    if "models.provider_id" in text or "model_id" in text:
        return AppError("该服务商下已经存在相同模型 ID")
    if "base_url" in text:
        return AppError("该服务地址已经存在")
    if "name" in text:
        return AppError("名称已存在")
    return AppError("保存失败，内容与已有记录重复")


@router.get("/health")
def health() -> dict:
    return {"status": "ok"}


@router.get("/providers")
def read_providers(_user: User = Depends(current_user)) -> list[dict]:
    return list_providers()


@router.post("/providers")
def create_provider(payload: ProviderIn, _user: User = Depends(require_role("admin"))) -> dict:
    if payload.kind not in PROVIDER_KINDS:
        raise AppError("不支持这个服务商")
    name = payload.name.strip()
    api_key = payload.api_key.strip()
    if not name:
        raise AppError("请填写显示名称")
    if not api_key and payload.kind == "local":
        # 本机部署的服务通常不需要密钥，随便放一个占位，后面的检查就不会拦住它。
        api_key = "not-needed"
    if not api_key:
        raise AppError("请填写 API 密钥")
    try:
        return insert_provider(payload.kind, name, _clean_url(payload.base_url), api_key)
    except sqlite3.IntegrityError as error:
        raise _integrity(error) from error


@router.post("/providers/{provider_id}/test")
def test_provider(provider_id: str, _user: User = Depends(require_role("admin"))) -> dict:
    provider = get_provider_row(provider_id)
    if provider is None:
        raise AppError("服务商不存在", 404)
    try:
        message = clients.test_provider(dict(provider))
    except AppError as error:
        set_provider_connection(provider_id, "failed", error.message)
        return {"message": error.message, "connectionStatus": "failed"}
    set_provider_connection(provider_id, "connected", message)
    return {"message": message, "connectionStatus": "connected"}


@router.get("/providers/{provider_id}/models")
def read_provider_models(provider_id: str, _user: User = Depends(require_role("admin"))) -> dict:
    provider = get_provider_row(provider_id)
    if provider is None:
        raise AppError("服务商不存在", 404)
    try:
        models = clients.fetch_provider_models(dict(provider))
    except AppError as error:
        set_provider_connection(provider_id, "failed", error.message)
        return {"models": [], "error": error.message}
    set_provider_connection(provider_id, "connected", "已连通，服务商返回了模型列表")
    return {"models": models, "error": None}


@router.delete("/providers/{provider_id}")
def remove_provider(provider_id: str, _user: User = Depends(require_role("admin"))) -> dict:
    if get_provider_row(provider_id) is None:
        raise AppError("服务商不存在", 404)
    delete_provider(provider_id)
    return {"deleted": True}


@router.get("/models")
def read_models(_user: User = Depends(current_user)) -> list[dict]:
    return list_models()


@router.get("/models/{model_config_id}/parameter-rules")
def read_model_parameter_rules(model_config_id: str, _user: User = Depends(current_user)) -> dict:
    """按这个模型在 Dify 插件里的 parameter_rules 返回可调参数。不返回密钥。"""
    bundle = get_model_bundle(model_config_id)
    if bundle is None:
        raise AppError("模型不存在", 404)
    provider, model = bundle
    if model["capability"] != "llm":
        raise AppError("这个模型不是对话模型", 400)
    return rules_for(provider["kind"], model["model_id"])


@router.post("/models")
def create_model(payload: ModelIn, _user: User = Depends(require_role("admin"))) -> dict:
    provider = get_provider_row(payload.provider_id)
    if provider is None:
        raise AppError("请选择模型服务商")
    if payload.capability not in CAPABILITIES[provider["kind"]]:
        raise AppError("这个服务商没有该类型的模型")
    display_name = payload.display_name.strip()
    model_id = payload.model_id.strip()
    if not display_name or not model_id:
        raise AppError("请填写模型名称和模型 ID")
    supports_vision = payload.supports_vision if payload.capability == "llm" else False
    meta = _model_meta(payload.context_window, payload.tags, payload.dims, payload.supports_tools)
    try:
        return insert_model(payload.provider_id, display_name, model_id, payload.capability, supports_vision, **meta)
    except sqlite3.IntegrityError as error:
        raise _integrity(error) from error


def _model_meta(context_window: int | None, tags: list[str], dims: int | None, supports_tools: bool) -> dict:
    """检查并整理模型元数据：数字要合理，标签去空去重、最多 8 个。"""
    if context_window is not None and not 512 <= context_window <= 10_000_000:
        raise AppError("上下文长度需要在 512 到 10000000 之间")
    if dims is not None and not 1 <= dims <= 20_000:
        raise AppError("向量维度需要在 1 到 20000 之间")
    cleaned = list(dict.fromkeys(tag.strip() for tag in tags if tag.strip()))
    if len(cleaned) > 8 or any(len(tag) > 12 for tag in cleaned):
        raise AppError("标签最多 8 个，每个不超过 12 个字")
    return {"context_window": context_window, "tags": cleaned, "dims": dims, "supports_tools": supports_tools}


@router.patch("/models/{model_config_id}")
def patch_model(model_config_id: str, payload: ModelPatch, _user: User = Depends(require_role("admin"))) -> dict:
    if get_model_bundle(model_config_id) is None:
        raise AppError("模型不存在", 404)
    current = next(item for item in list_models() if item["id"] == model_config_id)
    meta = _model_meta(
        payload.context_window if "context_window" in payload.model_fields_set else current["contextWindow"],
        payload.tags if payload.tags is not None else current["tags"],
        payload.dims if "dims" in payload.model_fields_set else current["dims"],
        payload.supports_tools if payload.supports_tools is not None else current["supportsTools"],
    )
    name = (payload.display_name or current["displayName"]).strip()
    if not name:
        raise AppError("请填写模型名称")
    return update_model_meta(model_config_id, name, **meta)


@router.post("/models/{model_config_id}/default")
def make_default_model(model_config_id: str, _user: User = Depends(require_role("admin"))) -> dict:
    """把一个对话模型设为默认。构建时抽取元数据等「没指定模型」的场景会用它。"""
    bundle = get_model_bundle(model_config_id)
    if bundle is None:
        raise AppError("模型不存在", 404)
    if bundle[1]["capability"] != "llm":
        raise AppError("只有对话模型可以设为默认")
    return set_default_llm(model_config_id)


@router.post("/models/{model_config_id}/test")
def test_model(model_config_id: str, _user: User = Depends(require_role("admin"))) -> dict:
    bundle = get_model_bundle(model_config_id)
    if bundle is None:
        raise AppError("模型不存在", 404)
    provider, model = bundle
    return {"message": clients.test_model(provider, model)}


@router.delete("/models/{model_config_id}")
def remove_model(model_config_id: str, _user: User = Depends(require_role("admin"))) -> dict:
    if get_model_bundle(model_config_id) is None:
        raise AppError("模型不存在", 404)
    delete_model(model_config_id)
    return {"deleted": True}


@router.get("/vision")
def read_vision(_user: User = Depends(current_user)) -> dict:
    return get_vision()


@router.put("/vision")
def update_vision(payload: VisionIn, _user: User = Depends(require_role("admin"))) -> dict:
    if payload.model_config_id:
        bundle = get_model_bundle(payload.model_config_id)
        if bundle is None or bundle[1]["capability"] != "llm" or not bundle[1]["supports_vision"]:
            raise AppError("请选择一个支持图片输入的对话模型")
    return set_vision(payload.model_config_id)


@router.get("/knowledge-bases")
def read_knowledge_bases(
    same_embedding_as: str | None = Query(default=None, alias="sameEmbeddingAs"),
    user: User = Depends(current_user),
) -> list[dict]:
    """知识库列表。sameEmbeddingAs=某知识库编号 时，只返回和它用同一个 Embedding 的库（应用选多个库时要求向量一致）。"""
    items = list_knowledge_bases()
    if same_embedding_as:
        base = next((item for item in items if item["id"] == same_embedding_as), None)
        if base is None:
            raise AppError("知识库不存在", 404)
        model_id = base["settings"]["embeddingModelId"]
        items = [item for item in items if item["settings"]["embeddingModelId"] == model_id]
    # 只返回我有权限的知识库；「仅通过应用使用」的库看不到文件明细。
    return access.decorate_knowledge_bases(enrich(items), user)


@router.post("/knowledge-bases")
def create_knowledge_base(payload: KnowledgeIn, user: User = Depends(require_role(*access.KB_EDIT_ROLES))) -> dict:
    name = payload.name.strip()
    if not name or len(name) > 40:
        raise AppError("知识库名称需要在 1 到 40 个字符之间")
    if len(payload.description.strip()) > 200:
        raise AppError("说明不能超过 200 个字符")
    if payload.type not in KB_TYPES:
        raise AppError("请选择知识库类型")
    try:
        created = insert_knowledge_base(name, payload.description.strip(), payload.type, KB_TYPES[payload.type][1])
    except sqlite3.IntegrityError as error:
        raise _integrity(error) from error
    access.claim_new_knowledge_base(created["id"], user)
    audit.record(user, "创建知识库", "knowledge_base", created["id"], name)
    return access.decorate_knowledge_bases(enrich([created]), user)[0]


@router.get("/knowledge-bases/{knowledge_base_id}")
def read_knowledge_base(knowledge_base_id: str, user: User = Depends(current_user)) -> dict:
    access.ensure_kb(user, knowledge_base_id, "read")
    knowledge_base = get_knowledge_base(knowledge_base_id)
    assert knowledge_base is not None
    return access.decorate_knowledge_bases(enrich([knowledge_base]), user)[0]


@router.patch("/knowledge-bases/{knowledge_base_id}")
def patch_knowledge_base(
    knowledge_base_id: str,
    payload: KnowledgeUpdate,
    user: User = Depends(kb_edit),
) -> dict:
    current = get_knowledge_base_row(knowledge_base_id)
    if current is None:
        raise AppError("知识库不存在", 404)
    name = payload.name.strip()
    if not name or len(name) > 40:
        raise AppError("知识库名称需要在 1 到 40 个字符之间")
    description = payload.description.strip()
    if len(description) > 200:
        raise AppError("说明不能超过 200 个字符")
    if payload.type is not None and payload.type not in KB_TYPES:
        raise AppError("请选择知识库类型")
    if payload.color is not None and not re.match(r"^#[0-9a-fA-F]{6}$", payload.color):
        raise AppError("颜色格式不对")
    try:
        update_knowledge_base(
            knowledge_base_id, name, description, _settings_dict(payload.settings, current), payload.type, payload.color
        )
    except sqlite3.IntegrityError as error:
        raise _integrity(error) from error
    updated = get_knowledge_base(knowledge_base_id)
    assert updated is not None
    return access.decorate_knowledge_bases(enrich([updated]), user)[0]


@router.delete("/knowledge-bases/{knowledge_base_id}")
def remove_knowledge_base(knowledge_base_id: str, user: User = Depends(kb_edit)) -> dict:
    row = get_knowledge_base_row(knowledge_base_id)
    if row is None:
        raise AppError("知识库不存在", 404)
    delete_knowledge_base(knowledge_base_id)
    strip_knowledge_base(knowledge_base_id)
    audit.record(user, "删除知识库", "knowledge_base", knowledge_base_id, row["name"])
    return {"deleted": True}


@router.post("/knowledge-bases/{knowledge_base_id}/documents")
async def upload_documents(
    knowledge_base_id: str,
    files: list[UploadFile] = File(...),
    _user: User = Depends(kb_edit),
) -> list[dict]:
    return await save_uploads(knowledge_base_id, files)


@router.delete("/knowledge-bases/{knowledge_base_id}/documents/{document_id}")
def remove_document(
    knowledge_base_id: str,
    document_id: str,
    _user: User = Depends(kb_edit),
) -> dict:
    if delete_document(knowledge_base_id, document_id) is None:
        raise AppError("文件不存在", 404)
    return {"deleted": True}


@router.post("/knowledge-bases/{knowledge_base_id}/build")
async def build_knowledge_base(
    knowledge_base_id: str,
    payload: BuildIn,
    _user: User = Depends(kb_edit),
) -> dict:
    document_ids = prepare_build(knowledge_base_id, payload.rebuild)

    async def runner() -> None:
        await asyncio.to_thread(run_build, knowledge_base_id)

    task = asyncio.create_task(runner())
    _TASKS.add(task)
    task.add_done_callback(_TASKS.discard)
    return {"started": True, "documentIds": document_ids}


@router.get("/knowledge-bases/{knowledge_base_id}/chunks")
def read_chunks(knowledge_base_id: str, _user: User = Depends(kb_read)) -> dict:
    if get_knowledge_base_row(knowledge_base_id) is None:
        raise AppError("知识库不存在", 404)
    return list_chunks(knowledge_base_id)


@router.post("/knowledge-bases/{knowledge_base_id}/retrieve")
def retrieve(
    knowledge_base_id: str,
    payload: RetrieveIn,
    user: User = Depends(kb_read),
) -> dict:
    import time

    query = payload.query.strip()
    if not query:
        raise AppError("请输入测试问题")
    started = time.perf_counter()
    base = get_knowledge_base_row(knowledge_base_id)
    if base is None:
        raise AppError("知识库不存在", 404)
    overrides = _retrieve_overrides(payload)
    try:
        # 可编辑的人要能看到库里的全部内容来排查问题；只读的人按文档可见范围过滤。
        viewer = None if access.kb_perm(user, knowledge_base_id) == "edit" else access.viewer_of(user)
        hits, _search_query = retrieve_knowledge_bases([knowledge_base_id], query, None, overrides, viewer)
    except Exception as error:
        duration_ms = int((time.perf_counter() - started) * 1000)
        message = error.message if isinstance(error, AppError) else "检索失败"
        row = get_knowledge_base_row(knowledge_base_id)
        insert_log(
            {
                "kind": "retrieval",
                "conversation_id": None,
                "query": query,
                "knowledge_base_ids": [knowledge_base_id],
                "knowledge_base_names": row["name"] if row else "",
                "model_name": "检索测试",
                "prompt_tokens": 0,
                "completion_tokens": 0,
                "duration_ms": duration_ms,
                "status": "failed",
                "error": message,
                "role": user.role,
                "user_id": user.id,
                "channel": "retrieval",
            }
        )
        raise
    duration_ms = int((time.perf_counter() - started) * 1000)
    row = get_knowledge_base_row(knowledge_base_id)
    insert_log(
        {
            "kind": "retrieval",
            "conversation_id": None,
            "query": query,
            "knowledge_base_ids": [knowledge_base_id],
            "knowledge_base_names": row["name"] if row else "",
            "model_name": "检索测试",
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "duration_ms": duration_ms,
            "status": "success",
            "error": None,
            "role": user.role,
            "user_id": user.id,
            "channel": "retrieval",
        }
    )
    return {
        "items": [hit_out(hit) for hit in hits],
        "durationMs": duration_ms,
        # 这次实际用到的参数：没临时改的项就是知识库自己的设置，页面可以直接对照显示。
        "params": {
            "retrievalMode": overrides.get("retrieval_mode") or base["retrieval_mode"],
            "retrievalCount": overrides.get("retrieval_count") or base["retrieval_count"],
            "scoreThreshold": base["score_threshold"]
            if overrides.get("score_threshold") is None
            else overrides["score_threshold"],
            "rerankEnabled": bool(base["rerank_enabled"])
            if overrides.get("rerank_enabled") is None
            else overrides["rerank_enabled"],
            "temporary": bool(overrides),
        },
    }


def _retrieve_overrides(payload: RetrieveIn) -> dict:
    """把检索测试里临时改的参数检查一遍，整理成检索函数认识的键。"""
    overrides: dict = {}
    if payload.retrieval_mode is not None:
        overrides["retrieval_mode"] = payload.retrieval_mode
    if payload.retrieval_count is not None:
        if not 1 <= payload.retrieval_count <= 100:
            raise AppError("候选片段数量需要在 1 到 100 之间")
        overrides["retrieval_count"] = payload.retrieval_count
    if payload.score_threshold is not None:
        if not 0 <= payload.score_threshold <= 1:
            raise AppError("最低相关度需要在 0 到 1 之间")
        overrides["score_threshold"] = payload.score_threshold
    if payload.rerank_enabled is not None:
        overrides["rerank_enabled"] = payload.rerank_enabled
    return overrides


def _own_conversation(conversation_id: str, user: User) -> dict:
    """取对话，并确认它是自己的（别人的对话当作不存在，不暴露它的存在）。"""
    conversation = get_conversation(conversation_id)
    if conversation is None or conversation.get("userId") != user.id:
        raise AppError("对话不存在", 404)
    return conversation


@router.get("/conversations")
def read_conversations(user: User = Depends(current_user)) -> list[dict]:
    return list_conversations(user_id=user.id)


@router.post("/conversations")
def create_conversation(user: User = Depends(current_user)) -> dict:
    return insert_conversation("新对话", user_id=user.id)


@router.get("/conversations/{conversation_id}")
def read_conversation(conversation_id: str, user: User = Depends(current_user)) -> dict:
    conversation = _own_conversation(conversation_id, user)
    # 转人工的处理进度：对话页据此显示「排队中 / 某某正在处理 / 已结案」，并决定要不要定时刷新。
    handoff = latest_for_conversation(conversation_id)
    if handoff:
        handoff["position"] = queue_position(handoff["id"])
    return {**conversation, "handoff": handoff}


@router.post("/conversations/{conversation_id}/messages")
def create_message(
    conversation_id: str,
    payload: MessageIn,
    user: User = Depends(current_user),
) -> StreamingResponse:
    conversation = _own_conversation(conversation_id, user)

    def generate():
        try:
            open_handoff = open_for_conversation(conversation_id) if conversation.get("appId") else None
            if open_handoff:
                # 已经转给人工、还没结案：这条消息留给人工看，不再让 AI 回答。
                events = iter_human_turn(conversation_id, open_handoff, payload.content, payload.fields)
            elif conversation.get("appId"):
                # 应用下的对话：按应用配置回答
                events = iter_app_conversation_turn(
                    conversation_id,
                    question=payload.content,
                    fields=payload.fields,
                    knowledge_base_ids=payload.knowledge_base_ids,
                    model_config_id=payload.model_config_id,
                    user=user,
                    upload_ids=payload.upload_ids,
                )
            else:
                # 「在线对话」页的普通对话：知识库和模型由页面手动选择，必须是我有只读以上权限的库
                chosen = payload.knowledge_base_ids or []
                perms = access.kb_perm_map(user)
                if any(perms.get(item) not in ("read", "edit") for item in chosen):
                    raise AppError("你没有所选知识库的直接使用权限（「仅通过应用使用」的库只能通过应用提问）", 403)
                events = iter_chat(
                    conversation_id,
                    payload.content,
                    chosen,
                    payload.model_config_id or "",
                    user,
                )
            for event in events:
                yield f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
        except AppError as error:
            yield f"data: {json.dumps({'type': 'error', 'message': error.message}, ensure_ascii=False)}\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})


@router.post("/messages/{message_id}/feedback")
def feedback_message(
    message_id: str,
    payload: FeedbackIn,
    user: User = Depends(current_user),
) -> dict:
    """给一条回答点 👍/👎（或取消）。只有机器人的回答可以评价，并且只能评价自己对话里的。"""
    row = get_message_row(message_id)
    if row is None:
        raise AppError("消息不存在", 404)
    _own_conversation(row["conversation_id"], user)
    if row["role"] != "assistant" or row["status"] != "success":
        raise AppError("只能评价已经完成的回答")
    return set_message_feedback(message_id, payload.value, payload.reason.strip())


@router.get("/logs/summary")
def read_summary(
    _user: User = Depends(require_role("admin")),
    role: str | None = None,
    status: str | None = None,
    model: str | None = None,
    knowledge_base_id: str | None = Query(default=None, alias="knowledgeBaseId"),
    q: str | None = None,
    date_from: str | None = Query(default=None, alias="from"),
    date_to: str | None = Query(default=None, alias="to"),
) -> dict:
    return summarize_logs(
        {
            "role": role,
            "status": status,
            "model": model,
            "knowledge_base_id": knowledge_base_id,
            "q": q,
            "date_from": date_from,
            "date_to": date_to,
        }
    )


@router.get("/logs/queries")
def read_queries(
    _user: User = Depends(require_role("admin")),
    role: str | None = None,
    status: str | None = None,
    model: str | None = None,
    knowledge_base_id: str | None = Query(default=None, alias="knowledgeBaseId"),
    q: str | None = None,
    date_from: str | None = Query(default=None, alias="from"),
    date_to: str | None = Query(default=None, alias="to"),
) -> list[dict]:
    return query_logs(
        {
            "role": role,
            "status": status,
            "model": model,
            "knowledge_base_id": knowledge_base_id,
            "q": q,
            "date_from": date_from,
            "date_to": date_to,
        }
    )


@router.delete("/workspace")
def clear_workspace(
    confirm: bool = False,
    user: User = Depends(require_role("admin")),
) -> dict:
    """清空业务数据（知识库、模型、应用、对话、日志）。账号、部门和审计日志保留。
    危险操作：只有管理员能做，并且必须带 ?confirm=true 二次确认。"""
    if not confirm:
        raise AppError("这会清空所有数据，请在地址后加上 ?confirm=true 确认")
    reset_workspace()
    # 应用也一并清空，只把内置的「写文章/写周报」恢复成初始状态。
    reset_apps()
    reset_tools()
    audit.record(user, "清空业务数据", "workspace", "", "全部知识库、模型、应用、对话和日志")
    return {"cleared": True}
