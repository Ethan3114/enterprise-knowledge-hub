"""P2-11：检索的内存向量缓存。要确认两件事：没变的知识库不会重复从数据库读；变了一定会读到新内容。"""

import time

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app import vector_cache
from app.dialogue import retrieve_knowledge_bases
from app.main import create_app
from app.store import (
    insert_document,
    insert_knowledge_base,
    normalize_vector,
    replace_document_chunks,
)
from app.store_kb import bump_hit_counts, delete_chunk, insert_chunk, update_chunk

USE_ROLE_SHIM = False

from helpers import make_world


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


def search(world, question="年假"):
    hits, _query = retrieve_knowledge_bases([world.kb_id], question, None, {"mode": "semantic", "score_threshold": 0.0})
    return hits


def test_second_search_is_served_from_memory(client, monkeypatch):
    world = make_world(client, monkeypatch)
    first = search(world)
    assert [hit.content for hit in first] == ["员工享有十个工作日年假"]
    assert vector_cache.stats()["loads"] == 1
    second = search(world)
    stats = vector_cache.stats()
    assert [hit.content for hit in second] == [hit.content for hit in first]
    assert stats["loads"] == 1 and stats["hits"] >= 1 and stats["chunks"] == 1


def test_any_content_change_invalidates_but_hit_counts_do_not(client, monkeypatch):
    world = make_world(client, monkeypatch)
    hits = search(world)
    chunk_id = hits[0].chunk_id
    assert vector_cache.stats()["loads"] == 1

    # 被引用次数变化：不影响检索结果，缓存继续有效
    bump_hit_counts([chunk_id])
    search(world)
    assert vector_cache.stats()["loads"] == 1

    # 手改分块内容
    blob, dim = normalize_vector([1, 0])
    update_chunk(chunk_id, "年假改成十五天", "年假", blob, dim, 6)
    assert [hit.content for hit in search(world)] == ["年假改成十五天"]
    assert vector_cache.stats()["loads"] == 2

    # 手动新增分块
    insert_chunk(world.document_id, world.kb_id, "病假三十天", "病假", blob, dim, 5)
    assert sorted(hit.content for hit in search(world)) == ["年假改成十五天", "病假三十天"]
    assert vector_cache.stats()["loads"] == 3

    # 删除分块
    added = next(hit.chunk_id for hit in search(world) if hit.content == "病假三十天")
    assert delete_chunk(added)
    assert [hit.content for hit in search(world)] == ["年假改成十五天"]

    # 重新构建文档（整份分块被替换）
    replace_document_chunks(
        world.document_id, world.kb_id,
        [{"location": "新", "content": "重建后的内容", "token_count": 4, "embedding": blob, "embedding_dim": dim}],
    )
    assert [hit.content for hit in search(world)] == ["重建后的内容"]


def test_document_tag_change_and_document_delete_invalidate(client, monkeypatch):
    from app.db import transaction

    world = make_world(client, monkeypatch)
    assert search(world)
    before = vector_cache.stats()["loads"]
    with transaction() as connection:
        connection.execute("UPDATE documents SET name = 'renamed.md' WHERE id = ?", (world.document_id,))
    assert search(world)[0].document_name == "renamed.md"
    assert vector_cache.stats()["loads"] == before + 1
    with transaction() as connection:
        connection.execute("DELETE FROM documents WHERE id = ?", (world.document_id,))
    assert search(world) == []


def test_caches_are_per_knowledge_base_and_filtering_still_applies(client, monkeypatch):
    world = make_world(client, monkeypatch)
    other = insert_knowledge_base("另一个库", "")
    document = insert_document(other["id"], "other.md", 1, "text/markdown", "o.md")
    blob, dim = normalize_vector([1, 0])
    replace_document_chunks(
        document["id"], other["id"],
        [{"location": "x", "content": "另一个库的内容", "token_count": 3, "embedding": blob, "embedding_dim": dim}],
    )
    assert len(vector_cache.rows_for([world.kb_id, other["id"]])) == 2
    assert vector_cache.stats()["knowledgeBases"] == 2
    # 改一个库，只有这个库重读
    loads = vector_cache.stats()["loads"]
    update = vector_cache.rows_for([other["id"]])[0]["id"]
    update_chunk(update, "改了", "x", blob, dim, 1)
    vector_cache.rows_for([world.kb_id, other["id"]])
    assert vector_cache.stats()["loads"] == loads + 1
    # 缓存的行用的是 numpy 数组，不再保留二进制
    row = vector_cache.rows_for([world.kb_id])[0]
    assert isinstance(row["vector"], np.ndarray) and "embedding" not in row


def test_memory_limit_evicts_least_recently_used(client, monkeypatch):
    world = make_world(client, monkeypatch)
    other = insert_knowledge_base("库二", "")
    document = insert_document(other["id"], "o.md", 1, "text/markdown", "o.md")
    blob, dim = normalize_vector([1, 0])
    replace_document_chunks(
        document["id"], other["id"],
        [{"location": "x", "content": "内容" * 200, "token_count": 3, "embedding": blob, "embedding_dim": dim}],
    )
    monkeypatch.setenv("HUB_VECTOR_CACHE_MB", "1")
    monkeypatch.setattr(vector_cache, "_limit_bytes", lambda: 100)
    vector_cache.rows_for([world.kb_id])
    vector_cache.rows_for([other["id"]])
    assert vector_cache.stats()["knowledgeBases"] == 1  # 超过上限，最久没用的被挤出去，但至少保留当前这个


def test_cached_search_is_faster_than_reloading(client, monkeypatch):
    """不是严格的性能测试，只确认缓存命中的路径比每次重读更快（留足余量，避免偶发失败）。"""
    world = make_world(client, monkeypatch)
    blob, dim = normalize_vector(list(np.random.default_rng(1).normal(size=256)))
    replace_document_chunks(
        world.document_id, world.kb_id,
        [
            {"location": f"第 {index} 段", "content": f"内容 {index} " * 20, "token_count": 20,
             "embedding": blob, "embedding_dim": dim}
            for index in range(3000)
        ],
    )
    monkeypatch.setattr("app.clients.embed_query", lambda provider, model, text: [1.0] * 256)
    started = time.perf_counter()
    for _ in range(5):
        vector_cache.clear()
        vector_cache.rows_for([world.kb_id])
    cold = time.perf_counter() - started
    vector_cache.rows_for([world.kb_id])
    started = time.perf_counter()
    for _ in range(5):
        vector_cache.rows_for([world.kb_id])
    warm = time.perf_counter() - started
    assert warm * 5 < cold
