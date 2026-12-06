"""M3 新测试共用的小工具：真实登录、建用户和部门、搭一个能回答问题的小世界。"""

import json
from types import SimpleNamespace

from app import clients
from app.access import set_kb_members
from app.db import transaction
from app.store import (
    insert_document,
    insert_knowledge_base,
    insert_model,
    insert_provider,
    normalize_vector,
    replace_document_chunks,
)

PASSWORD = "pass-12345"


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def login(client, account: str, password: str = PASSWORD):
    response = client.post("/api/auth/login", json={"account": account, "password": password})
    client.cookies.clear()
    return response


def admin_headers(client) -> dict:
    response = login(client, "admin", "admin123")
    assert response.status_code == 200, response.text
    return bearer(response.json()["token"])


def make_department(client, admin: dict, name: str, parent_id: str | None = None) -> dict:
    response = client.post("/api/departments", headers=admin, json={"name": name, "parentId": parent_id})
    assert response.status_code == 200, response.text
    return response.json()


def make_user(client, admin: dict, account: str, role: str, dept_id: str | None = None) -> dict:
    """建一个用户并登录，返回 {id, headers}。"""
    response = client.post(
        "/api/users",
        headers=admin,
        json={"account": account, "name": account, "password": PASSWORD, "role": role, "deptId": dept_id},
    )
    assert response.status_code == 200, response.text
    token = login(client, account).json()["token"]
    return {"id": response.json()["id"], "headers": bearer(token)}


def read_events(response) -> list[dict]:
    return [json.loads(part[5:]) for part in response.text.split("\n\n") if part.startswith("data:")]


def make_world(client, monkeypatch, *, kb_perm: str = "read") -> SimpleNamespace:
    """一个模型、一个有 1 个片段的知识库，并用假函数顶替模型调用（只有测试这样用）。"""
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
    set_kb_members(knowledge_base["id"], [("all", "", kb_perm)])
    state = SimpleNamespace(
        llm_id=llm["id"], kb_id=knowledge_base["id"], document_id=document["id"], query_vector=[1, 0], calls=[]
    )

    def fake_stream(provider, model, messages, usage, *, temperature=0.2, max_tokens=None):
        state.calls.append({"messages": messages})
        usage.update({"input_tokens": 11, "output_tokens": 5})
        yield "根据"
        yield "资料"

    monkeypatch.setattr(clients, "stream_answer", fake_stream)
    monkeypatch.setattr(clients, "embed_query", lambda provider, model, text: state.query_vector)
    return state


def publish_simple_app(client, headers: dict, world, *, prompt: str = "你是年假顾问", name: str = "年假助手") -> str:
    """建一个绑定了知识库和模型的应用并发布 v1，返回应用编号。"""
    created = client.post("/api/apps", headers=headers, json={"name": name, "scene": "service"}).json()
    app_id = created["id"]
    draft = client.get(f"/api/apps/{app_id}/draft", headers=headers).json()["draft"]
    draft.update(
        prompt=prompt,
        knowledgeBaseIds=[world.kb_id],
        model={"modelConfigId": world.llm_id, "temperature": 0.2, "maxTokens": None},
    )
    assert client.put(f"/api/apps/{app_id}/draft", headers=headers, json=draft).status_code == 200
    published = client.post(f"/api/apps/{app_id}/publish", headers=headers, json={"note": "第一版"})
    assert published.status_code == 200, published.text
    return app_id


def ask(client, headers: dict, app_id: str, question: str = "年假几天") -> list[dict]:
    """在应用里新开一个对话并提一个问题，返回流式事件。"""
    conversation = client.post(f"/api/apps/{app_id}/conversations", headers=headers)
    assert conversation.status_code == 200, conversation.text
    response = client.post(
        f"/api/conversations/{conversation.json()['id']}/messages", headers=headers, json={"content": question}
    )
    return read_events(response)
