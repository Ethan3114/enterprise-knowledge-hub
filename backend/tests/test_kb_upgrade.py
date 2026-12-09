"""M2「知识库升级」的测试：新格式解析、结构化切块、逐文件设置、预览、导入、分块编辑、检索测试。"""

import io
import time
import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import clients
from app.blocks import TextBlock
from app.chunk_config import resolve, validate_override
from app.chunking import chunk_blocks
from app.errors import AppError
from app.main import create_app
from app.parsing import ParseError, parse_file

MANAGER = {"X-Role": "manager"}
ADMIN = {"X-Role": "admin"}


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


def _opts(**extra):
    return {"ocr_enabled": False, "table_recognition": True, "image_text_recognition": False, "recognize": None, **extra}


# ---------- 新格式解析 ----------

def test_txt_is_split_by_paragraph_and_decodes_gbk(tmp_path: Path):
    path = tmp_path / "笔记.txt"
    path.write_bytes("第一段内容。\n\n第二段内容。".encode("gb18030"))
    blocks = parse_file(path, **_opts())
    assert "第一段内容" in blocks[0].text


def test_html_drops_script_and_keeps_headings(tmp_path: Path):
    path = tmp_path / "page.html"
    path.write_text(
        "<html><head><style>p{}</style></head><body><h1>年假</h1><p>十天。</p><script>alert(1)</script>"
        "<h2>报销</h2><p>三十天内提交。</p></body></html>",
        encoding="utf-8",
    )
    blocks = parse_file(path, **_opts())
    text = "\n".join(block.text for block in blocks)
    assert "alert" not in text and "p{}" not in text
    assert [block.title_path for block in blocks] == ["年假", "年假 > 报销"]


def _make_pptx(path: Path, slides: list[list[str]]) -> None:
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("[Content_Types].xml", "<Types/>")
        for number, paragraphs in enumerate(slides, start=1):
            body = "".join(f"<a:p><a:r><a:t>{text}</a:t></a:r></a:p>" for text in paragraphs)
            archive.writestr(
                f"ppt/slides/slide{number}.xml",
                f'<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody>{body}</p:txBody></p:sp></p:spTree></p:cSld></p:sld>',
            )


def test_pptx_one_block_per_slide(tmp_path: Path):
    path = tmp_path / "deck.pptx"
    _make_pptx(path, [["年度计划", "目标一"], ["风险", "目标二"]])
    blocks = parse_file(path, **_opts())
    assert [block.location for block in blocks] == ["第1页", "第2页"]
    assert blocks[0].title_path == "年度计划"
    chunks = chunk_blocks(blocks, 500, 50, method="page")
    assert [chunk.location for chunk in chunks] == ["第1页", "第2页"]


def test_broken_pptx_gives_friendly_error(tmp_path: Path):
    path = tmp_path / "bad.pptx"
    path.write_bytes(b"not a zip")
    with pytest.raises(ParseError, match="PPTX"):
        parse_file(path, **_opts())


# ---------- 结构化切块 ----------

def test_heading_method_keeps_section_together_and_title_path():
    blocks = [
        TextBlock("员工享有十天年假。", "年假", kind="section", level=1, title_path="年假"),
        TextBlock("三十天内提交报销。", "报销", kind="section", level=2, title_path="年假 > 报销"),
    ]
    chunks = chunk_blocks(blocks, 500, 50, method="heading")
    assert [chunk.title_path for chunk in chunks] == ["年假", "年假 > 报销"]


def test_heading_method_skips_title_only_sections():
    blocks = [
        TextBlock("# 手册", "手册", kind="section", level=1, title_path="手册"),
        TextBlock("## 年假\n\n十天。", "年假", kind="section", level=2, title_path="手册 > 年假"),
    ]
    chunks = chunk_blocks(blocks, 500, 50, method="heading")
    assert [chunk.title_path for chunk in chunks] == ["手册 > 年假"]


def test_page_method_splits_oversized_page():
    blocks = [TextBlock("甲。" * 400, "第1页", kind="page")]
    chunks = chunk_blocks(blocks, 200, 20, method="page")
    assert len(chunks) > 1
    assert all(chunk.location.startswith("第1页") for chunk in chunks)


def test_table_row_groups_rows_and_can_hide_header(tmp_path: Path):
    path = tmp_path / "people.csv"
    path.write_text("姓名,天数\n张三,10\n李四,5\n王五,7\n", encoding="utf-8")
    blocks = parse_file(path, **_opts())
    one_per_row = chunk_blocks(blocks, 500, 50, method="table_row")
    assert len(one_per_row) == 3 and "姓名：张三" in one_per_row[0].content
    grouped = chunk_blocks(blocks, 500, 50, method="table_row", rows_per_chunk=2, header_as_context=False)
    assert len(grouped) == 2
    assert grouped[0].location == "第2-3行"
    assert "姓名" not in grouped[0].content and "张三" in grouped[0].content


def test_docx_heading_sections_option(tmp_path: Path):
    from docx import Document

    path = tmp_path / "a.docx"
    document = Document()
    document.add_heading("总则", level=1)
    document.add_paragraph("内容一。")
    document.add_heading("细则", level=1)
    document.add_paragraph("内容二。")
    document.save(path)
    assert len(parse_file(path, **_opts())) == 1
    sections = parse_file(path, **_opts(), heading_sections=True)
    assert [block.title_path for block in sections] == ["总则", "细则"]


# ---------- 逐文件设置 ----------

def _kb_row(**overrides):
    row = {
        "chunk_method": "recursive", "chunk_size": 600, "chunk_overlap": 80, "child_chunk_size": 200,
        "rows_per_chunk": 1, "header_as_context": 1,
    }
    row.update(overrides)
    return row


def test_override_merges_over_defaults():
    override = validate_override(_kb_row(), {"method": "page", "chunkSize": 900})
    assert override == {"method": "page", "chunkSize": 900}
    assert resolve(_kb_row(), override)["chunkOverlap"] == 80


@pytest.mark.parametrize(
    "bad",
    [{"method": "magic"}, {"chunkSize": 50}, {"chunkOverlap": 700}, {"rowsPerChunk": 0}, {"foo": 1},
     {"method": "parent_child", "childChunkSize": 600}, {"headerAsContext": "yes"}],
)
def test_bad_override_is_rejected(bad):
    with pytest.raises(AppError):
        validate_override(_kb_row(), bad)


# ---------- 接口：预览、导入、分块编辑、检索测试 ----------

def _fake_embed(_provider, _model, texts):
    return [[float(len(text) % 7 + 1), 1.0, 0.5] for text in texts]


@pytest.fixture
def ready_kb(client: TestClient, monkeypatch):
    monkeypatch.setattr(clients, "embed_texts", _fake_embed)
    monkeypatch.setattr(clients, "embed_query", lambda p, m, text: _fake_embed(p, m, [text])[0])
    monkeypatch.setattr("app.pipeline.extract_metadata", lambda *_a, **_k: {})
    provider = client.post(
        "/api/providers", headers=ADMIN,
        json={"kind": "custom", "name": "本地假服务", "baseUrl": "http://127.0.0.1:9", "apiKey": "k"},
    ).json()
    embed = client.post(
        "/api/models", headers=ADMIN,
        json={"providerId": provider["id"], "displayName": "向量", "modelId": "emb", "capability": "embedding", "dims": 3},
    ).json()
    client.post(
        "/api/models", headers=ADMIN,
        json={"providerId": provider["id"], "displayName": "对话", "modelId": "chat", "capability": "llm"},
    )
    kb = client.post("/api/knowledge-bases", headers=MANAGER, json={"name": "制度库", "type": "policy"}).json()
    settings = {**kb["settings"], "embeddingModelId": embed["id"], "rerankEnabled": False}
    updated = client.patch(
        f"/api/knowledge-bases/{kb['id']}", headers=MANAGER,
        json={"name": "制度库", "description": "", "settings": settings},
    )
    assert updated.status_code == 200, updated.text
    return kb["id"]


def _upload(client, kb_id, name, content: bytes):
    response = client.post(
        f"/api/knowledge-bases/{kb_id}/documents", headers=MANAGER, files=[("files", (name, content, "text/plain"))]
    )
    assert response.status_code == 200, response.text
    return response.json()[0]["id"]


def _wait_job(client, job_id):
    for _ in range(100):
        job = client.get(f"/api/imports/{job_id}", headers=MANAGER).json()
        if job["status"] != "running":
            return job
        time.sleep(0.1)
    raise AssertionError("导入任务超时")


MARKDOWN = "# 年假\n\n员工享有十个工作日年假。\n\n## 报销\n\n三十天内提交报销单。\n".encode()


def test_preview_does_not_write_and_reports_stats(client, ready_kb):
    doc = _upload(client, ready_kb, "handbook.md", MARKDOWN)
    response = client.post(
        f"/api/knowledge-bases/{ready_kb}/documents/{doc}/chunk-preview",
        headers=MANAGER, json={"chunkConfig": {"method": "heading"}},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["stats"]["count"] == 2
    assert body["items"][1]["titlePath"] == "年假 > 报销"
    listed = client.get(f"/api/knowledge-bases/{ready_kb}/documents/{doc}/chunks", headers=MANAGER).json()
    assert listed["total"] == 0


def test_preview_rejects_bad_config(client, ready_kb):
    doc = _upload(client, ready_kb, "handbook.md", MARKDOWN)
    response = client.post(
        f"/api/knowledge-bases/{ready_kb}/documents/{doc}/chunk-preview",
        headers=MANAGER, json={"chunkConfig": {"chunkSize": 5}},
    )
    assert response.status_code == 400


def test_import_uses_per_file_config_and_reports_progress(client, ready_kb):
    first = _upload(client, ready_kb, "a.md", MARKDOWN)
    second = _upload(client, ready_kb, "b.md", MARKDOWN)
    started = client.post(
        f"/api/knowledge-bases/{ready_kb}/imports", headers=MANAGER,
        json={"items": [
            {"documentId": first, "chunkConfig": {"method": "heading"}},
            {"documentId": second, "chunkConfig": None},
        ]},
    )
    assert started.status_code == 200, started.text
    job = _wait_job(client, started.json()["jobId"])
    assert job["status"] == "done" and job["progress"] == 100
    assert {item["stage"] for item in job["documents"]} == {"done"}
    detail = client.get(f"/api/knowledge-bases/{ready_kb}", headers=MANAGER).json()
    configs = {document["id"]: document["chunkConfig"] for document in detail["documents"]}
    assert configs[first] == {"method": "heading"} and configs[second] is None
    chunks = client.get(f"/api/knowledge-bases/{ready_kb}/documents/{first}/chunks", headers=MANAGER).json()
    assert chunks["items"][0]["titlePath"] == "年假"
    assert detail["documentCount"] == 2 and detail["chunkCount"] >= 2 and detail["health"] == "healthy"


def test_unknown_document_in_import_is_rejected(client, ready_kb):
    response = client.post(
        f"/api/knowledge-bases/{ready_kb}/imports", headers=MANAGER,
        json={"items": [{"documentId": "nope", "chunkConfig": None}]},
    )
    assert response.status_code == 404


def _imported(client, kb_id):
    doc = _upload(client, kb_id, "a.md", MARKDOWN)
    job = client.post(
        f"/api/knowledge-bases/{kb_id}/imports", headers=MANAGER,
        json={"items": [{"documentId": doc, "chunkConfig": {"method": "heading"}}]},
    ).json()
    assert _wait_job(client, job["jobId"])["status"] == "done"
    return doc


def test_chunk_edit_reindexes_keyword_and_vector(client, ready_kb):
    doc = _imported(client, ready_kb)
    chunk = client.get(f"/api/knowledge-bases/{ready_kb}/documents/{doc}/chunks", headers=MANAGER).json()["items"][0]
    edited = client.patch(
        f"/api/knowledge-bases/{ready_kb}/chunks/{chunk['id']}", headers=MANAGER,
        json={"content": "年假改为十五个工作日，独角兽专属。"},
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["edited"] is True
    found = client.post(
        f"/api/knowledge-bases/{ready_kb}/retrieve", headers=MANAGER,
        json={"query": "独角兽", "retrievalMode": "keyword"},
    )
    assert found.status_code == 200, found.text
    found = found.json()
    assert found["items"][0]["chunkId"] == chunk["id"]
    assert found["items"][0]["keywordRank"] == 1


def test_chunk_create_and_delete_update_counts(client, ready_kb):
    doc = _imported(client, ready_kb)
    before = client.get(f"/api/knowledge-bases/{ready_kb}", headers=MANAGER).json()["documents"][0]["chunkCount"]
    created = client.post(
        f"/api/knowledge-bases/{ready_kb}/documents/{doc}/chunks", headers=MANAGER, json={"content": "补充：差旅标准。"}
    )
    assert created.status_code == 200, created.text
    after = client.get(f"/api/knowledge-bases/{ready_kb}", headers=MANAGER).json()["documents"][0]["chunkCount"]
    assert after == before + 1
    assert client.delete(f"/api/knowledge-bases/{ready_kb}/chunks/{created.json()['id']}", headers=MANAGER).status_code == 200
    final = client.get(f"/api/knowledge-bases/{ready_kb}", headers=MANAGER).json()["documents"][0]["chunkCount"]
    assert final == before


def test_empty_chunk_is_rejected(client, ready_kb):
    doc = _imported(client, ready_kb)
    response = client.post(
        f"/api/knowledge-bases/{ready_kb}/documents/{doc}/chunks", headers=MANAGER, json={"content": "   "}
    )
    assert response.status_code == 400


def test_chunk_search_and_sort(client, ready_kb):
    doc = _imported(client, ready_kb)
    found = client.get(
        f"/api/knowledge-bases/{ready_kb}/documents/{doc}/chunks", headers=MANAGER, params={"q": "报销", "sort": "hits"}
    ).json()
    assert found["total"] == 1


def test_retrieve_overrides_are_temporary_and_scored(client, ready_kb):
    _imported(client, ready_kb)
    response = client.post(
        f"/api/knowledge-bases/{ready_kb}/retrieve", headers=MANAGER,
        json={"query": "年假", "retrievalMode": "hybrid", "retrievalCount": 1, "scoreThreshold": 0},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["params"]["retrievalCount"] == 1 and body["params"]["temporary"] is True
    assert len(body["items"]) == 1
    hit = body["items"][0]
    assert hit["rrfScore"] is not None and hit["semanticRank"] == 1 or hit["keywordRank"] == 1
    saved = client.get(f"/api/knowledge-bases/{ready_kb}", headers=MANAGER).json()["settings"]
    assert saved["retrievalCount"] != 1


def test_retrieve_rejects_bad_override(client, ready_kb):
    response = client.post(
        f"/api/knowledge-bases/{ready_kb}/retrieve", headers=MANAGER, json={"query": "x", "retrievalCount": 999}
    )
    assert response.status_code == 400


def test_chat_citation_bumps_hit_count_but_test_does_not(client, ready_kb):
    from app.store_kb import bump_hit_counts

    doc = _imported(client, ready_kb)
    client.post(f"/api/knowledge-bases/{ready_kb}/retrieve", headers=MANAGER, json={"query": "年假", "scoreThreshold": 0})
    chunks = client.get(f"/api/knowledge-bases/{ready_kb}/documents/{doc}/chunks", headers=MANAGER).json()["items"]
    assert all(chunk["hitCount"] == 0 for chunk in chunks)
    bump_hit_counts([chunks[0]["id"]])
    after = client.get(
        f"/api/knowledge-bases/{ready_kb}/documents/{doc}/chunks", headers=MANAGER, params={"sort": "hits"}
    ).json()["items"]
    assert after[0]["hitCount"] == 1


def test_users_cannot_use_new_endpoints(client, ready_kb):
    response = client.post(
        f"/api/knowledge-bases/{ready_kb}/imports", headers={"X-Role": "user"}, json={"items": []}
    )
    assert response.status_code == 403


# ---------- 知识库统计、类型、模型元数据 ----------

def test_kb_list_has_stats_type_and_filter(client, ready_kb):
    _imported(client, ready_kb)
    other = client.post("/api/knowledge-bases", headers=MANAGER, json={"name": "空库"}).json()
    listed = {item["id"]: item for item in client.get("/api/knowledge-bases", headers=MANAGER).json()}
    assert listed[ready_kb]["typeLabel"] == "制度" and listed[ready_kb]["embeddingModelName"] == "向量"
    assert listed[other["id"]]["health"] == "empty"
    same = client.get("/api/knowledge-bases", headers=MANAGER, params={"sameEmbeddingAs": ready_kb}).json()
    assert [item["id"] for item in same] == [ready_kb]


def test_kb_type_must_be_known(client):
    response = client.post("/api/knowledge-bases", headers=MANAGER, json={"name": "库", "type": "unknown"})
    assert response.status_code == 400


def test_model_metadata_patch_and_default(client):
    provider = client.post(
        "/api/providers", headers=ADMIN,
        json={"kind": "local", "name": "本机 Ollama", "baseUrl": "http://127.0.0.1:11434/v1"},
    )
    assert provider.status_code == 200, provider.text
    model = client.post(
        "/api/models", headers=ADMIN,
        json={"providerId": provider.json()["id"], "displayName": "小模型", "modelId": "qwen", "capability": "llm",
              "contextWindow": 32000, "tags": ["快", "便宜", "快"], "supportsTools": True},
    ).json()
    assert model["tags"] == ["快", "便宜"] and model["contextWindow"] == 32000
    patched = client.patch(f"/api/models/{model['id']}", headers=ADMIN, json={"contextWindow": 64000})
    assert patched.json()["contextWindow"] == 64000 and patched.json()["supportsTools"] is True
    default = client.post(f"/api/models/{model['id']}/default", headers=ADMIN)
    assert default.json()["isDefault"] is True
    bad = client.patch(f"/api/models/{model['id']}", headers=ADMIN, json={"contextWindow": 10})
    assert bad.status_code == 400


def test_default_chat_model_is_unique_and_admin_only(client):
    """全站只留一个默认对话模型，并且只有管理员能改。换一个之后，原来那一行的标记消失。"""
    provider = client.post(
        "/api/providers", headers=ADMIN,
        json={"kind": "custom", "name": "默认测试", "baseUrl": "http://127.0.0.1:9/v1", "apiKey": "k"},
    ).json()

    def add(name: str, model_id: str, **extra):
        response = client.post(
            "/api/models", headers=ADMIN,
            json={"providerId": provider["id"], "displayName": name, "modelId": model_id, "capability": "llm", **extra},
        )
        assert response.status_code == 200, response.text
        return response.json()

    first = add("先加入", "first")
    second = add("后加入", "second")
    vision = add("能看图的对话", "vl", supportsVision=True)
    assert client.post(f"/api/models/{first['id']}/default", headers={"X-Role": "developer"}).status_code == 403
    assert client.post(f"/api/models/{first['id']}/default", headers=ADMIN).json()["isDefault"] is True
    switched = client.post(f"/api/models/{second['id']}/default", headers=ADMIN)
    assert switched.status_code == 200 and switched.json()["isDefault"] is True
    # 支持看图的对话模型仍然可以当默认；设上之后，全站只剩它一个标记。
    assert client.post(f"/api/models/{vision['id']}/default", headers=ADMIN).json()["isDefault"] is True
    listed = {item["id"]: item for item in client.get("/api/models", headers=ADMIN).json()}
    assert listed[vision["id"]]["isDefault"] is True
    assert listed[first["id"]]["isDefault"] is False
    assert listed[second["id"]]["isDefault"] is False
    assert sum(1 for item in listed.values() if item["isDefault"]) == 1


def test_unspecified_chat_model_uses_the_default(client):
    """没单独指定对话模型时用默认的那个；检索模型不会被这个默认顶上。"""
    from app.dialogue import _bundle
    from app.errors import AppError

    provider = client.post(
        "/api/providers", headers=ADMIN,
        json={"kind": "custom", "name": "回落测试", "baseUrl": "http://127.0.0.1:9/v1", "apiKey": "k"},
    ).json()
    first = client.post(
        "/api/models", headers=ADMIN,
        json={"providerId": provider["id"], "displayName": "普通", "modelId": "plain", "capability": "llm"},
    ).json()
    second = client.post(
        "/api/models", headers=ADMIN,
        json={"providerId": provider["id"], "displayName": "默认", "modelId": "chosen", "capability": "llm"},
    ).json()
    with pytest.raises(AppError, match="请先选择对话模型"):
        _bundle("", "llm", "对话")
    assert client.post(f"/api/models/{second['id']}/default", headers=ADMIN).status_code == 200
    assert _bundle(None, "llm", "对话")[1]["id"] == second["id"]
    assert _bundle(first["id"], "llm", "对话")[1]["id"] == first["id"]
    with pytest.raises(AppError, match="请先选择向量模型"):
        _bundle(None, "embedding", "向量")


def test_embedding_default_is_rejected(client):
    provider = client.post(
        "/api/providers", headers=ADMIN, json={"kind": "custom", "name": "x", "baseUrl": "http://127.0.0.1:9", "apiKey": "k"}
    ).json()
    model = client.post(
        "/api/models", headers=ADMIN,
        json={"providerId": provider["id"], "displayName": "向量", "modelId": "e", "capability": "embedding"},
    ).json()
    assert client.post(f"/api/models/{model['id']}/default", headers=ADMIN).status_code == 400


def test_kb_reports_apps_that_use_it(client, ready_kb):
    app = client.post("/api/apps", headers=ADMIN, json={"name": "客服助手", "scene": "office"}).json()
    draft = client.get(f"/api/apps/{app['id']}/draft", headers=ADMIN).json()["draft"]
    draft["knowledgeBaseIds"] = [ready_kb]
    saved = client.put(f"/api/apps/{app['id']}/draft", headers=ADMIN, json=draft)
    assert saved.status_code == 200, saved.text
    detail = client.get(f"/api/knowledge-bases/{ready_kb}", headers=MANAGER).json()
    assert detail["usedByApps"] == [{"id": app["id"], "name": "客服助手"}]
