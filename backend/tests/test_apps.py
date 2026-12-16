"""M1「应用可配置」的接口测试。

没有真实模型密钥，所以用假的「向量」和「生成」函数顶替（monkeypatch），
其余流程（建应用、存草稿、检索、过程步骤、落库、点赞点踩）都是真的在跑。
"""

import json
import sqlite3
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app import clients
from app.app_engine import build_request_text, render_prompt
from app.app_schema import default_draft, validate_draft
from app.config import database_path
from app.db import transaction
from app.dialogue import _merge_settings
from app.errors import AppError
from app.main import create_app
from app.store import (
    insert_document,
    insert_knowledge_base,
    insert_model,
    insert_provider,
    normalize_vector,
    replace_document_chunks,
)
from app.access import set_kb_members

ADMIN = {"X-Role": "admin"}
DEVELOPER = {"X-Role": "developer"}
MANAGER = {"X-Role": "manager"}
USER = {"X-Role": "user"}


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


def read_events(response) -> list[dict]:
    """把流式响应拆成事件列表。"""
    return [json.loads(part[5:]) for part in response.text.split("\n\n") if part.startswith("data:")]


@pytest.fixture
def world(client, monkeypatch):
    """准备一个能回答问题的小世界：一个模型、一个有 1 个片段的知识库，并用假函数顶替模型调用。"""
    provider = insert_provider("deepseek", "DeepSeek", "https://api.deepseek.com", "sk-test-not-real")
    llm = insert_model(provider["id"], "测试对话模型", "deepseek-chat", "llm", False)
    embedding = insert_model(provider["id"], "测试向量模型", "test-embedding", "embedding", False)
    knowledge_base = insert_knowledge_base("制度库", "")
    document = insert_document(knowledge_base["id"], "handbook.md", 10, "text/markdown", "x.md")
    blob, dimension = normalize_vector([1, 0])
    replace_document_chunks(
        document["id"],
        knowledge_base["id"],
        [{"location": "年假", "content": "员工享有十个工作日年假", "token_count": 8, "embedding": blob, "embedding_dim": dimension}],
    )
    with transaction() as connection:
        connection.execute(
            "UPDATE knowledge_bases SET embedding_model_id = ?, rerank_enabled = 0 WHERE id = ?",
            (embedding["id"], knowledge_base["id"]),
        )
    # 登录权限（M3）：新库默认只能「通过应用使用」，这里给全员只读，在线对话的老用例才能直接对话。
    set_kb_members(knowledge_base["id"], [("all", "", "read")])

    state = SimpleNamespace(
        client=client,
        llm_id=llm["id"],
        kb_id=knowledge_base["id"],
        document_id=document["id"],
        query_vector=[1, 0],
        calls=[],
    )

    def fake_stream(provider, model, messages, usage, *, temperature=0.2, max_tokens=None):
        state.calls.append({"messages": messages, "temperature": temperature, "max_tokens": max_tokens})
        usage.update({"input_tokens": 11, "output_tokens": 5})
        yield "根据"
        yield "资料"

    monkeypatch.setattr(clients, "stream_answer", fake_stream)
    monkeypatch.setattr(clients, "embed_query", lambda provider, model, text: state.query_vector)
    return state


def make_app(client: TestClient, name: str = "测试应用") -> dict:
    response = client.post("/api/apps", headers=ADMIN, json={"name": name, "scene": "office"})
    assert response.status_code == 200, response.text
    return response.json()


def put_draft(client: TestClient, app_id: str, **changes) -> dict:
    draft = client.get(f"/api/apps/{app_id}/draft", headers=ADMIN).json()["draft"]
    draft.update(changes)
    response = client.put(f"/api/apps/{app_id}/draft", headers=ADMIN, json=draft)
    assert response.status_code == 200, response.text
    return response.json()["draft"]


# ---------- 应用表与增删改查 ----------


def test_builtin_apps_are_seeded_with_old_fields(client: TestClient):
    listed = client.get("/api/apps", headers=USER).json()
    assert [item["id"] for item in listed] == [
        "article", "weekly-report", "code-lookup", "site-log", "expense-check", "clean-pdf",
    ]
    assert all(item["status"] == "published" and item["builtin"] for item in listed)
    article = client.get("/api/apps/article", headers=ADMIN).json()
    keys = [item["key"] for item in article["draft"]["fields"]]
    assert keys == ["topic", "audience", "length"]
    assert article["draft"]["fields"][0]["required"] is True
    assert "文中的事实必须能在资料中找到" in article["draft"]["prompt"]
    # 登录权限（M3）：使用者只拿到表单和开场白，看不到提示词、模型和知识库配置
    as_user = client.get("/api/apps/article", headers=USER).json()
    assert [item["key"] for item in as_user["draft"]["fields"]] == keys
    assert as_user["draft"]["prompt"] == "" and as_user["draft"]["knowledgeBaseIds"] == []


def test_only_editors_can_create_and_delete_apps(client: TestClient):
    assert client.post("/api/apps", headers=USER, json={"name": "x"}).status_code == 403
    created = make_app(client)
    assert created["status"] == "draft"
    assert created["type"] == "simple"
    assert client.delete(f"/api/apps/{created['id']}", headers=USER).status_code == 403
    # 登录权限（M3）：知识库管理员不再管应用；应用开发者只能删自己负责或同部门的应用
    assert client.delete(f"/api/apps/{created['id']}", headers=MANAGER).status_code == 403
    assert client.delete(f"/api/apps/{created['id']}", headers=DEVELOPER).status_code == 403
    own = client.post("/api/apps", headers=DEVELOPER, json={"name": "开发者的应用", "scene": "office"}).json()
    assert client.delete(f"/api/apps/{own['id']}", headers=DEVELOPER).status_code == 200
    assert client.delete(f"/api/apps/{created['id']}", headers=ADMIN).status_code == 200
    assert client.get(f"/api/apps/{created['id']}", headers=ADMIN).status_code == 404


def test_create_app_validates_input(client: TestClient):
    assert client.post("/api/apps", headers=ADMIN, json={"name": "  "}).status_code == 400
    assert client.post("/api/apps", headers=ADMIN, json={"name": "x" * 41}).status_code == 400
    assert client.post("/api/apps", headers=ADMIN, json={"name": "a", "scene": "nope"}).status_code == 400
    # M4 起 Agent 可以创建；M6 起 Chat Flow 也可以创建（自带一条起步流程）。
    chatflow = client.post("/api/apps", headers=ADMIN, json={"name": "a", "type": "chatflow"})
    assert chatflow.status_code == 200 and chatflow.json()["type"] == "chatflow"
    assert len(chatflow.json()["draft"]["flow"]["nodes"]) == 5
    assert client.post("/api/apps", headers=ADMIN, json={"name": "a", "type": "nope"}).status_code == 400
    agent = client.post("/api/apps", headers=ADMIN, json={"name": "a", "type": "agent"})
    assert agent.status_code == 200 and agent.json()["type"] == "agent"
    assert agent.json()["draft"]["agent"]["tools"] == []


def test_draft_apps_are_hidden_from_users_until_published(client: TestClient):
    created = make_app(client, "内部草稿")
    published = ["article", "weekly-report", "code-lookup", "site-log", "expense-check", "clean-pdf"]
    assert [item["id"] for item in client.get("/api/apps", headers=USER).json()] == published
    assert client.get(f"/api/apps/{created['id']}", headers=USER).status_code == 403
    assert len(client.get("/api/apps", headers=ADMIN).json()) == 7
    patched = client.patch(f"/api/apps/{created['id']}", headers=ADMIN, json={"status": "published"})
    assert patched.json()["status"] == "published"
    assert len(client.get("/api/apps", headers=USER).json()) == 7


def test_list_filters_by_scene_type_and_keyword(client: TestClient):
    client.post("/api/apps", headers=ADMIN, json={"name": "客服小助手", "scene": "service"})
    by_scene = client.get("/api/apps?scene=service", headers=ADMIN).json()
    assert [item["name"] for item in by_scene] == ["客服小助手"]
    assert [item["id"] for item in client.get("/api/apps?q=周报", headers=ADMIN).json()] == ["weekly-report"]
    assert client.get("/api/apps?type=agent", headers=ADMIN).json() == []  # 还没有人建 Agent
    assert len(client.get("/api/apps?type=simple", headers=ADMIN).json()) == 6


def test_templates_and_create_from_template(client: TestClient):
    templates = client.get("/api/app-templates", headers=DEVELOPER).json()
    assert {"article", "weekly-report", "policy-qa", "meeting-minutes"} <= {item["key"] for item in templates}
    assert client.get("/api/app-templates", headers=USER).status_code == 403
    created = client.post("/api/apps/from-template/policy-qa", headers=ADMIN, json={})
    assert created.status_code == 200
    body = created.json()
    assert body["name"] == "制度问答助手" and body["status"] == "draft" and body["builtin"] is False
    assert body["draft"]["security"]["requireCitation"] is True
    assert client.post("/api/apps/from-template/missing", headers=ADMIN, json={}).status_code == 404


def test_patch_duplicate_and_builtin_protection(client: TestClient):
    created = make_app(client)
    patched = client.patch(
        f"/api/apps/{created['id']}",
        headers=ADMIN,
        json={"name": "改名了", "description": "新简介", "scene": "report", "icon": "qa", "color": "#112233"},
    ).json()
    assert (patched["name"], patched["sceneLabel"], patched["icon"]) == ("改名了", "报告撰写", "qa")
    assert client.patch(f"/api/apps/{created['id']}", headers=ADMIN, json={"color": "red"}).status_code == 400
    assert client.patch(f"/api/apps/{created['id']}", headers=ADMIN, json={"status": "x"}).status_code == 400
    copy = client.post(f"/api/apps/{created['id']}/duplicate", headers=ADMIN).json()
    assert copy["name"] == "改名了 副本" and copy["id"] != created["id"] and copy["builtin"] is False
    protected = client.delete("/api/apps/article", headers=ADMIN)
    assert protected.status_code == 409


# ---------- 草稿读写与校验 ----------


def test_draft_round_trip(client: TestClient, world):
    created = make_app(client)
    saved = put_draft(
        client,
        created["id"],
        prompt="你是{{product}}顾问",
        knowledgeBaseIds=[world.kb_id],
        model={"modelConfigId": world.llm_id, "temperature": 0.5, "maxTokens": 1000},
        fields=[{"key": "product", "label": "产品", "type": "text", "required": True, "placeholder": "", "options": []}],
        security={"requireCitation": False, "forbiddenTopics": ["薪资"]},
    )
    assert saved["model"]["temperature"] == 0.5
    reread = client.get(f"/api/apps/{created['id']}/draft", headers=ADMIN).json()
    assert reread["draft"] == saved and reread["savedAt"]
    detail = client.get(f"/api/apps/{created['id']}", headers=ADMIN).json()
    assert detail["knowledgeBaseCount"] == 1 and detail["hasForm"] is True


@pytest.mark.parametrize(
    "changes, expected",
    [
        ({"fields": [{"key": "a", "label": "甲"}, {"key": "a", "label": "乙"}]}, "不能重复"),
        ({"fields": [{"key": "a", "label": "甲", "type": "select"}]}, "至少要写一个选项"),
        ({"fields": [{"key": "bad key!", "label": "甲"}]}, "字段名"),
        ({"model": {"temperature": 1.5}}, "temperature"),
        ({"retrieval": {"topK": 0}}, "topK"),
        ({"surprise": 1}, "surprise"),
    ],
)
def test_draft_validation_errors_are_chinese_and_clear(client: TestClient, changes, expected):
    created = make_app(client)
    draft = client.get(f"/api/apps/{created['id']}/draft", headers=ADMIN).json()["draft"]
    draft.update(changes)
    response = client.put(f"/api/apps/{created['id']}/draft", headers=ADMIN, json=draft)
    assert response.status_code == 400
    assert response.json()["detail"].startswith("应用配置有误") and expected in response.json()["detail"]


def test_draft_rejects_missing_references_and_other_roles(client: TestClient):
    created = make_app(client)
    draft = default_draft()
    draft["knowledgeBaseIds"] = ["not-a-real-kb"]
    assert client.put(f"/api/apps/{created['id']}/draft", headers=ADMIN, json=draft).status_code == 400
    draft = default_draft()
    draft["model"]["modelConfigId"] = "not-a-real-model"
    assert client.put(f"/api/apps/{created['id']}/draft", headers=ADMIN, json=draft).status_code == 400
    assert client.get(f"/api/apps/{created['id']}/draft", headers=USER).status_code == 403
    assert client.put(f"/api/apps/{created['id']}/draft", headers=USER, json=default_draft()).status_code == 403


def test_deleting_knowledge_base_removes_it_from_apps(client: TestClient, world):
    created = make_app(client)
    put_draft(client, created["id"], knowledgeBaseIds=[world.kb_id])
    assert client.delete(f"/api/knowledge-bases/{world.kb_id}", headers=ADMIN).status_code == 200
    draft = client.get(f"/api/apps/{created['id']}/draft", headers=ADMIN).json()["draft"]
    assert draft["knowledgeBaseIds"] == []


def test_prompt_rendering_and_request_text_helpers():
    assert render_prompt("你好{{ name }}，{{unknown}}", {"name": "小明"}) == "你好小明，{{unknown}}"
    draft = validate_draft(
        {
            "fields": [
                {"key": "topic", "label": "主题", "required": True},
                {"key": "tone", "label": "语气", "type": "select", "options": ["正式", "轻松"]},
            ]
        }
    )
    assert build_request_text(draft, {"topic": "年假", "tone": "正式"}, "") == "主题：年假\n语气：正式"
    with pytest.raises(AppError, match="请填写主题"):
        build_request_text(draft, {}, "")
    with pytest.raises(AppError, match="请从选项里选择"):
        build_request_text(draft, {"topic": "a", "tone": "乱写"}, "")
    with pytest.raises(AppError, match="请输入问题"):
        build_request_text(default_draft(), {}, "  ")


def test_app_retrieval_overrides_beat_knowledge_base_settings():
    rows = [
        {
            "retrieval_mode": "hybrid", "retrieval_count": 20, "score_threshold": 0.3,
            "max_context_tokens": 6000, "query_optimization": 1, "rerank_enabled": 0, "rerank_model_id": None,
        }
    ]
    assert _merge_settings(rows)["retrieval_mode"] == "hybrid"
    merged = _merge_settings(rows, {"retrieval_mode": "keyword", "retrieval_count": 3, "query_optimization": False})
    assert (merged["retrieval_mode"], merged["retrieval_count"], merged["query_optimization"]) == ("keyword", 3, False)
    with pytest.raises(AppError, match="Rerank"):
        _merge_settings(rows, {"rerank_enabled": True})


# ---------- 引擎：调试、运行、策略 ----------


def test_debug_with_unsaved_draft_streams_steps_and_citations(client: TestClient, world):
    created = make_app(client)
    unsaved = default_draft()
    unsaved.update(
        {
            "prompt": "你是{{product}}顾问，现在是{{当前日期}}",
            "knowledgeBaseIds": [world.kb_id],
            "fields": [{"key": "product", "label": "产品", "type": "text", "required": True, "placeholder": "", "options": []}],
            "model": {"modelConfigId": world.llm_id, "temperature": 0.7, "maxTokens": 512},
        }
    )
    response = client.post(
        f"/api/apps/{created['id']}/debug",
        headers=ADMIN,
        json={"draft": unsaved, "fields": {"product": "年假"}},
    )
    events = read_events(response)
    kinds = [event["type"] for event in events]
    assert kinds[0] == "route" and kinds[-1] == "done"
    steps = [event for event in events if event["type"] == "step"]
    assert [(item["id"], item["status"]) for item in steps] == [("retrieval", "running"), ("retrieval", "done")]
    assert steps[-1]["detail"] == "命中 1 条资料" and steps[-1]["durationMs"] is not None
    citation = next(event for event in events if event["type"] == "citations")["items"][0]
    assert citation["documentId"] == world.document_id and citation["chunkId"]
    assert "".join(event["text"] for event in events if event["type"] == "token") == "根据资料"
    call = world.calls[0]
    assert (call["temperature"], call["max_tokens"]) == (0.7, 512)
    system_text = call["messages"][0].content
    assert "你是年假顾问" in system_text and "{{" not in system_text
    assert "[编号]" in system_text
    # 调试用的是未保存的配置，没有改动数据库里的草稿
    assert client.get(f"/api/apps/{created['id']}/draft", headers=ADMIN).json()["draft"]["knowledgeBaseIds"] == []


def test_debug_is_not_available_to_users(client: TestClient):
    response = client.post("/api/apps/article/debug", headers=USER, json={})
    assert response.status_code == 403


def test_builtin_article_still_runs_with_old_request_shape(client: TestClient, world):
    response = client.post(
        "/api/apps/article/run",
        headers=USER,
        json={"knowledgeBaseIds": [world.kb_id], "modelConfigId": world.llm_id, "fields": {"topic": "年假制度", "audience": "新员工"}},
    )
    events = read_events(response)
    assert events[-1]["type"] == "done"
    assert any(event["type"] == "step" for event in events)
    system_text, human_text = (message.content for message in world.calls[0]["messages"])
    assert "「写文章」" in system_text and "文中的事实必须能在资料中找到" in system_text
    assert "[编号]" not in system_text
    assert "文章主题：年假制度\n阅读对象：新员工" in human_text and "资料：" in human_text
    assert world.calls[0]["temperature"] == 0.2
    logs = client.get("/api/logs/queries", headers=ADMIN).json()
    assert logs[0]["kind"] == "app" and logs[0]["status"] == "success"


def test_run_uses_app_config_when_request_omits_kb_and_model(client: TestClient, world):
    created = make_app(client)
    put_draft(client, created["id"], knowledgeBaseIds=[world.kb_id], model={"modelConfigId": world.llm_id, "temperature": 0.2, "maxTokens": None})
    events = read_events(client.post(f"/api/apps/{created['id']}/run", headers=ADMIN, json={"question": "年假几天"}))
    assert events[-1]["type"] == "done"
    assert world.calls


def test_run_requires_question_for_chat_apps_and_kb_when_refusing(client: TestClient, world):
    created = make_app(client)
    put_draft(client, created["id"], model={"modelConfigId": world.llm_id, "temperature": 0.2, "maxTokens": None})
    no_kb = read_events(client.post(f"/api/apps/{created['id']}/run", headers=ADMIN, json={"question": "年假"}))
    assert no_kb[-1] == {"type": "error", "message": "请选择至少一个知识库"}
    no_question = read_events(
        client.post(f"/api/apps/{created['id']}/run", headers=ADMIN, json={"knowledgeBaseIds": [world.kb_id]})
    )
    assert no_question[-1] == {"type": "error", "message": "请输入问题"}


def test_no_hit_policy_refuse_vs_free(client: TestClient, world):
    created = make_app(client)
    put_draft(client, created["id"], knowledgeBaseIds=[world.kb_id], model={"modelConfigId": world.llm_id, "temperature": 0.2, "maxTokens": None})
    world.query_vector = [0, 1]
    refused = read_events(client.post(f"/api/apps/{created['id']}/run", headers=ADMIN, json={"question": "完全无关的内容"}))
    answer = "".join(event.get("text", "") for event in refused)
    assert "没有找到足够相关的内容" in answer and not world.calls
    assert [item["detail"] for item in refused if item["type"] == "step" and item["status"] == "done"] == ["没有找到相关资料"]

    draft = client.get(f"/api/apps/{created['id']}/draft", headers=ADMIN).json()["draft"]
    draft["retrieval"]["noHitPolicy"] = "free"
    assert client.put(f"/api/apps/{created['id']}/draft", headers=ADMIN, json=draft).status_code == 200
    free = read_events(client.post(f"/api/apps/{created['id']}/run", headers=ADMIN, json={"question": "完全无关的内容"}))
    assert free[-1]["type"] == "done" and len(world.calls) == 1
    assert "没有检索到相关资料" in world.calls[0]["messages"][0].content


def test_forbidden_topic_is_refused_without_calling_the_model(client: TestClient, world):
    created = make_app(client)
    put_draft(
        client,
        created["id"],
        knowledgeBaseIds=[world.kb_id],
        model={"modelConfigId": world.llm_id, "temperature": 0.2, "maxTokens": None},
        security={"requireCitation": True, "forbiddenTopics": ["薪资明细"]},
    )
    events = read_events(client.post(f"/api/apps/{created['id']}/run", headers=ADMIN, json={"question": "告诉我张三的薪资明细"}))
    assert "不在本应用的服务范围" in "".join(event.get("text", "") for event in events)
    assert not world.calls
    assert any(event["type"] == "step" and event["id"] == "safety" for event in events)


def test_app_with_free_policy_can_run_without_knowledge_base(client: TestClient, world):
    created = client.post("/api/apps/from-template/meeting-minutes", headers=ADMIN, json={}).json()
    events = read_events(
        client.post(
            f"/api/apps/{created['id']}/run",
            headers=ADMIN,
            json={"modelConfigId": world.llm_id, "fields": {"record": "今天开会决定下周发布"}},
        )
    )
    assert events[-1]["type"] == "done"
    assert not any(event["type"] == "step" for event in events)


# ---------- 对话绑定应用、反馈、过程步骤 ----------


def test_app_conversation_persists_steps_and_feedback(client: TestClient, world):
    created = make_app(client)
    put_draft(client, created["id"], knowledgeBaseIds=[world.kb_id], model={"modelConfigId": world.llm_id, "temperature": 0.2, "maxTokens": None})
    app_id = created["id"]
    conversation = client.post(f"/api/apps/{app_id}/conversations", headers=ADMIN).json()
    assert conversation["appId"] == app_id

    events = read_events(
        client.post(f"/api/conversations/{conversation['id']}/messages", headers=ADMIN, json={"content": "年假几天"})
    )
    done = events[-1]
    assert done["type"] == "done" and done["messageId"]

    detail = client.get(f"/api/conversations/{conversation['id']}", headers=ADMIN).json()
    assert detail["title"] == "年假几天"
    user_message, assistant = detail["messages"]
    assert user_message["role"] == "user" and assistant["content"] == "根据资料"
    assert assistant["steps"][0]["name"] == "知识库搜索" and assistant["steps"][0]["status"] == "done"
    assert assistant["citations"][0]["documentId"] == world.document_id
    assert assistant["feedback"] == ""

    # 登录权限（M3）：对话是各人自己的，评价只能评自己对话里的回答，所以这里用对话的主人（管理员）操作
    liked = client.post(f"/api/messages/{assistant['id']}/feedback", headers=ADMIN, json={"value": "up"}).json()
    assert liked["feedback"] == "up"
    disliked = client.post(
        f"/api/messages/{assistant['id']}/feedback", headers=ADMIN, json={"value": "down", "reason": "答非所问"}
    ).json()
    assert (disliked["feedback"], disliked["feedbackReason"]) == ("down", "答非所问")
    cleared = client.post(f"/api/messages/{assistant['id']}/feedback", headers=ADMIN, json={"value": ""}).json()
    assert (cleared["feedback"], cleared["feedbackReason"]) == ("", "")

    assert client.post(f"/api/messages/{user_message['id']}/feedback", headers=ADMIN, json={"value": "up"}).status_code == 400
    assert client.post("/api/messages/missing/feedback", headers=ADMIN, json={"value": "up"}).status_code == 404
    assert client.post(f"/api/messages/{assistant['id']}/feedback", headers=ADMIN, json={"value": "bad"}).status_code == 422

    assert [item["id"] for item in client.get(f"/api/apps/{app_id}/conversations", headers=ADMIN).json()] == [conversation["id"]]
    assert client.get("/api/conversations", headers=ADMIN).json() == []


def test_second_turn_remembers_previous_exchange(client: TestClient, world):
    created = make_app(client)
    put_draft(client, created["id"], knowledgeBaseIds=[world.kb_id], model={"modelConfigId": world.llm_id, "temperature": 0.2, "maxTokens": None})
    conversation = client.post(f"/api/apps/{created['id']}/conversations", headers=ADMIN).json()
    url = f"/api/conversations/{conversation['id']}/messages"
    read_events(client.post(url, headers=ADMIN, json={"content": "年假几天"}))
    read_events(client.post(url, headers=ADMIN, json={"content": "那病假呢"}))
    human_text = world.calls[1]["messages"][1].content
    assert "上一轮问题：年假几天" in human_text and "上一轮回答：根据资料" in human_text


def test_form_app_conversation_uses_fields(client: TestClient, world):
    conversation = client.post("/api/apps/article/conversations", headers=USER).json()
    url = f"/api/conversations/{conversation['id']}/messages"
    missing = read_events(client.post(url, headers=USER, json={"knowledgeBaseIds": [world.kb_id], "modelConfigId": world.llm_id}))
    assert missing[-1] == {"type": "error", "message": "请填写文章主题"}
    ok = read_events(
        client.post(
            url,
            headers=USER,
            json={"knowledgeBaseIds": [world.kb_id], "modelConfigId": world.llm_id, "fields": {"topic": "年假制度"}},
        )
    )
    assert ok[-1]["type"] == "done"
    detail = client.get(f"/api/conversations/{conversation['id']}", headers=USER).json()
    assert detail["messages"][0]["content"] == "文章主题：年假制度"


def test_users_cannot_start_conversations_on_draft_apps(client: TestClient):
    created = make_app(client)
    assert client.post(f"/api/apps/{created['id']}/conversations", headers=USER).status_code == 403
    assert client.post("/api/apps/missing/conversations", headers=USER).status_code == 404


def test_plain_chat_also_reports_steps_and_citation_ids(client: TestClient, world):
    conversation = client.post("/api/conversations", headers=USER).json()
    events = read_events(
        client.post(
            f"/api/conversations/{conversation['id']}/messages",
            headers=USER,
            json={"content": "年假几天", "knowledgeBaseIds": [world.kb_id], "modelConfigId": world.llm_id},
        )
    )
    assert [(e["id"], e["status"]) for e in events if e["type"] == "step"] == [("retrieval", "running"), ("retrieval", "done")]
    detail = client.get(f"/api/conversations/{conversation['id']}", headers=USER).json()
    assert detail["messages"][1]["steps"][0]["id"] == "retrieval"


# ---------- 清空数据与数据库升级 ----------


def test_workspace_reset_needs_admin_and_confirmation(client: TestClient):
    created = make_app(client, "清空前的应用")
    client.patch("/api/apps/article", headers=ADMIN, json={"name": "我改过的名字"})
    assert client.delete("/api/workspace?confirm=true", headers=USER).status_code == 403
    assert client.delete("/api/workspace?confirm=true", headers=MANAGER).status_code == 403
    unconfirmed = client.delete("/api/workspace", headers=ADMIN)
    assert unconfirmed.status_code == 400 and "confirm=true" in unconfirmed.json()["detail"]
    assert client.get(f"/api/apps/{created['id']}", headers=ADMIN).status_code == 200
    assert client.delete("/api/workspace?confirm=true", headers=ADMIN).status_code == 200
    apps = client.get("/api/apps", headers=ADMIN).json()
    assert [item["id"] for item in apps] == [
        "article", "weekly-report", "code-lookup", "site-log", "expense-check", "clean-pdf",
    ]
    assert apps[0]["name"] == "写文章"


def test_old_database_gets_new_columns(tmp_path, monkeypatch):
    monkeypatch.setenv("KNOWLEDGE_HUB_DATA", str(tmp_path))
    connection = sqlite3.connect(database_path())
    connection.executescript(
        """
        CREATE TABLE conversations (
          id TEXT PRIMARY KEY, title TEXT NOT NULL, knowledge_base_ids TEXT NOT NULL,
          model_config_id TEXT, route_mode TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
        );
        CREATE TABLE messages (
          id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL,
          citations TEXT NOT NULL DEFAULT '[]', prompt_tokens INTEGER NOT NULL DEFAULT 0,
          completion_tokens INTEGER NOT NULL DEFAULT 0, duration_ms INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL, created_at TEXT NOT NULL
        );
        INSERT INTO conversations VALUES ('c1', '旧对话', '[]', NULL, 'manual', 't', 't');
        INSERT INTO messages VALUES ('m1', 'c1', 'assistant', '旧回答', '[]', 0, 0, 0, 'success', 't');
        """
    )
    connection.commit()
    connection.close()
    with TestClient(create_app()) as client:
        old = client.get("/api/conversations/c1", headers=ADMIN).json()
        assert old["appId"] is None
        assert old["messages"][0]["feedback"] == "" and old["messages"][0]["steps"] == []
        assert [item["id"] for item in client.get("/api/conversations", headers=ADMIN).json()] == ["c1"]
        assert client.get("/api/apps/article", headers=ADMIN).status_code == 200
