"""资源级权限的测试：应用可见范围、编辑权、知识库协作者、文档可见范围、对话归属。"""

import pytest
from fastapi.testclient import TestClient

from app.access import Viewer, filter_rows_for_viewer, visibility_allows
from app.dialogue import retrieve_knowledge_bases
from app.main import create_app
from app.store import replace_document_chunks, normalize_vector

USE_ROLE_SHIM = False

from helpers import (
    admin_headers,
    ask,
    make_department,
    make_user,
    make_world,
    publish_simple_app,
    read_events,
)


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def org(client, monkeypatch):
    """客服中心（含下级「客服一组」）、法务部各有一名使用者，另有各角色的账号。"""
    admin = admin_headers(client)
    service = make_department(client, admin, "客服中心")
    team = make_department(client, admin, "客服一组", service["id"])
    legal = make_department(client, admin, "法务部")
    people = {
        "service_user": make_user(client, admin, "svc-user", "user", service["id"]),
        "team_user": make_user(client, admin, "team-user", "user", team["id"]),
        "legal_user": make_user(client, admin, "legal-user", "user", legal["id"]),
        "service_dev": make_user(client, admin, "svc-dev", "developer", service["id"]),
        "legal_dev": make_user(client, admin, "legal-dev", "developer", legal["id"]),
        "manager": make_user(client, admin, "kb-manager", "manager", service["id"]),
        "manager2": make_user(client, admin, "kb-manager2", "manager", legal["id"]),
    }
    return {"admin": admin, "service": service, "team": team, "legal": legal, **people}


def set_visibility(client, headers, app_id, subjects):
    return client.put(f"/api/apps/{app_id}/visibility", headers=headers, json={"subjects": subjects})


# ---------- 应用：可见范围 ----------


def test_app_visible_only_to_listed_departments(client, org, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, org["service_dev"]["headers"], world)
    set_visibility(client, org["service_dev"]["headers"], app_id, [{"subjectType": "dept", "subjectId": org["service"]["id"]}])

    def ids(person):
        return [item["id"] for item in client.get("/api/apps", headers=person["headers"]).json()]

    assert app_id in ids(org["service_user"])
    # 授权给上级部门，下级部门（客服一组）的人同样能用
    assert app_id in ids(org["team_user"])
    assert app_id not in ids(org["legal_user"])
    assert client.get(f"/api/apps/{app_id}", headers=org["legal_user"]["headers"]).status_code == 403
    assert client.post(f"/api/apps/{app_id}/conversations", headers=org["legal_user"]["headers"]).status_code == 403
    run = read_events(client.post(f"/api/apps/{app_id}/run", headers=org["legal_user"]["headers"], json={"question": "x"}))
    assert run[-1]["type"] == "error" and "可见范围" in run[-1]["message"]
    assert ask(client, org["service_user"]["headers"], app_id)[-1]["type"] == "done"


def test_app_can_be_shared_with_a_single_user_or_everyone(client, org, monkeypatch):
    world = make_world(client, monkeypatch)
    dev = org["service_dev"]["headers"]
    app_id = publish_simple_app(client, dev, world)
    set_visibility(client, dev, app_id, [{"subjectType": "user", "subjectId": org["legal_user"]["id"]}])
    assert client.get(f"/api/apps/{app_id}", headers=org["legal_user"]["headers"]).status_code == 200
    assert client.get(f"/api/apps/{app_id}", headers=org["service_user"]["headers"]).status_code == 403
    set_visibility(client, dev, app_id, [{"subjectType": "all"}])
    assert client.get(f"/api/apps/{app_id}", headers=org["service_user"]["headers"]).status_code == 200


def test_visibility_validation_and_names(client, org, monkeypatch):
    world = make_world(client, monkeypatch)
    dev = org["service_dev"]["headers"]
    app_id = publish_simple_app(client, dev, world)
    assert set_visibility(client, dev, app_id, [{"subjectType": "dept", "subjectId": "missing"}]).status_code == 400
    assert set_visibility(client, dev, app_id, [{"subjectType": "team"}]).status_code == 400
    shown = set_visibility(client, dev, app_id, [{"subjectType": "dept", "subjectId": org["legal"]["id"]}]).json()
    assert shown["subjects"][0]["label"] == "法务部"
    assert client.get(f"/api/apps/{app_id}/visibility", headers=dev).json()["subjects"][0]["label"] == "法务部"
    assert client.get(f"/api/apps/{app_id}/visibility", headers=org["service_user"]["headers"]).status_code == 403


def test_draft_app_is_hidden_from_users_but_visible_to_its_team(client, org):
    dev = org["service_dev"]["headers"]
    created = client.post("/api/apps", headers=dev, json={"name": "草稿应用", "scene": "office"}).json()
    assert created["ownerName"] == "svc-dev" and created["deptName"] == "客服中心"
    names = lambda person: [item["id"] for item in client.get("/api/apps", headers=person["headers"]).json()]  # noqa: E731
    assert created["id"] not in names(org["service_user"])
    assert created["id"] in names(org["service_dev"])
    assert created["id"] not in names(org["legal_dev"])
    assert client.get(f"/api/apps/{created['id']}", headers=org["service_user"]["headers"]).status_code == 403


# ---------- 应用：编辑权 ----------


def test_only_owner_same_department_or_admin_can_edit_app(client, org):
    dev = org["service_dev"]["headers"]
    app_id = client.post("/api/apps", headers=dev, json={"name": "客服助手", "scene": "service"}).json()["id"]
    other_dept = org["legal_dev"]["headers"]
    for call in (
        lambda: client.patch(f"/api/apps/{app_id}", headers=other_dept, json={"name": "改名"}),
        lambda: client.get(f"/api/apps/{app_id}/draft", headers=other_dept),
        lambda: client.delete(f"/api/apps/{app_id}", headers=other_dept),
        lambda: client.post(f"/api/apps/{app_id}/publish", headers=other_dept, json={"note": "x"}),
        lambda: client.post(f"/api/apps/{app_id}/duplicate", headers=other_dept),
    ):
        assert call().status_code == 403
    teammate = make_user(client, org["admin"], "svc-dev2", "developer", org["service"]["id"])
    assert client.patch(f"/api/apps/{app_id}", headers=teammate["headers"], json={"name": "同部门改名"}).status_code == 200
    assert client.patch(f"/api/apps/{app_id}", headers=org["admin"], json={"name": "管理员改名"}).status_code == 200


def test_kb_manager_and_user_cannot_touch_apps(client, org):
    for person in (org["manager"], org["service_user"]):
        assert client.post("/api/apps", headers=person["headers"], json={"name": "x", "scene": "office"}).status_code == 403
        assert client.get("/api/app-templates", headers=person["headers"]).status_code == 403


def test_draft_config_is_hidden_from_non_editors(client, org, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, org["service_dev"]["headers"], world, prompt="内部提示词不要外泄")
    seen = client.get(f"/api/apps/{app_id}", headers=org["service_user"]["headers"]).json()
    assert "内部提示词不要外泄" not in str(seen) and seen["draft"]["knowledgeBaseIds"] == []
    assert "内部提示词不要外泄" in client.get(f"/api/apps/{app_id}", headers=org["service_dev"]["headers"]).text


def test_user_cannot_use_app_to_read_a_kb_they_have_no_access_to(client, org, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, org["service_dev"]["headers"], world)
    secret = client.post("/api/knowledge-bases", headers=org["manager"]["headers"], json={"name": "高管会议纪要"}).json()
    # 请求里偷偷换成别的库：没有权限的库不行……
    from app.access import set_kb_members

    set_kb_members(secret["id"], [("user", org["manager"]["id"], "edit")])
    conversation = client.post(f"/api/apps/{app_id}/conversations", headers=org["service_user"]["headers"]).json()
    events = read_events(
        client.post(
            f"/api/conversations/{conversation['id']}/messages",
            headers=org["service_user"]["headers"],
            json={"content": "x", "knowledgeBaseIds": [secret["id"]]},
        )
    )
    assert events[-1]["type"] == "error" and "没有所选知识库的访问权限" in events[-1]["message"]


# ---------- 知识库：协作者 ----------


def test_new_kb_defaults_and_ownership(client, org):
    created = client.post("/api/knowledge-bases", headers=org["manager"]["headers"], json={"name": "产品手册"}).json()
    assert created["myPerm"] == "edit" and created["ownerName"] == "kb-manager" and created["deptName"] == "客服中心"
    members = client.get(f"/api/knowledge-bases/{created['id']}/members", headers=org["manager"]["headers"]).json()
    assert [(m["subjectType"], m["perm"]) for m in members["members"]] == [("all", "app")]
    assert members["canEdit"] is True


def test_other_manager_cannot_edit_until_added_as_collaborator(client, org):
    kb = client.post("/api/knowledge-bases", headers=org["manager"]["headers"], json={"name": "产品手册"}).json()
    other = org["manager2"]["headers"]
    assert client.patch(f"/api/knowledge-bases/{kb['id']}", headers=other, json={"name": "改", "description": "", "settings": _settings(client, kb, org)}).status_code == 403
    assert client.delete(f"/api/knowledge-bases/{kb['id']}", headers=other).status_code == 403
    assert client.get(f"/api/knowledge-bases/{kb['id']}/chunks", headers=other).status_code == 403
    # 管理员把法务部加为「只读」：能看，不能改
    put = lambda members: client.put(f"/api/knowledge-bases/{kb['id']}/members", headers=org["admin"], json={"members": members})  # noqa: E731
    assert put([{"subjectType": "dept", "subjectId": org["legal"]["id"], "perm": "read"}]).status_code == 200
    assert client.get(f"/api/knowledge-bases/{kb['id']}/chunks", headers=other).status_code == 200
    assert client.delete(f"/api/knowledge-bases/{kb['id']}", headers=other).status_code == 403
    # 再升级成「可编辑」
    put([{"subjectType": "dept", "subjectId": org["legal"]["id"], "perm": "edit"}])
    assert client.delete(f"/api/knowledge-bases/{kb['id']}", headers=other).status_code == 200


def _settings(client, kb, org):
    return client.get(f"/api/knowledge-bases/{kb['id']}", headers=org["manager"]["headers"]).json()["settings"]


def test_member_changes_need_edit_permission_and_validate_input(client, org):
    kb = client.post("/api/knowledge-bases", headers=org["manager"]["headers"], json={"name": "产品手册"}).json()
    url = f"/api/knowledge-bases/{kb['id']}/members"
    assert client.put(url, headers=org["manager2"]["headers"], json={"members": []}).status_code == 403
    assert client.put(url, headers=org["service_user"]["headers"], json={"members": []}).status_code == 403
    bad = client.put(url, headers=org["manager"]["headers"], json={"members": [{"subjectType": "all", "perm": "root"}]})
    assert bad.status_code == 400
    gone = client.put(url, headers=org["manager"]["headers"], json={"members": [{"subjectType": "dept", "subjectId": "x", "perm": "read"}]})
    assert gone.status_code == 400
    both = client.put(
        url,
        headers=org["manager"]["headers"],
        json={"members": [{"subjectType": "all", "perm": "app"}, {"subjectType": "all", "perm": "read"}]},
    ).json()
    assert [(m["subjectType"], m["perm"]) for m in both["members"]] == [("all", "read")]


def test_user_sees_kb_by_level_and_chat_requires_read(client, org, monkeypatch):
    world = make_world(client, monkeypatch, kb_perm="app")
    user = org["service_user"]["headers"]
    listed = client.get("/api/knowledge-bases", headers=user).json()
    world_row = next(item for item in listed if item["id"] == world.kb_id)
    # 「仅通过应用使用」：能在列表里看到名字，但看不到文件，也不能直接对话或看详情
    assert world_row["myPerm"] == "app" and world_row["documents"] == []
    assert client.get(f"/api/knowledge-bases/{world.kb_id}", headers=user).status_code == 403
    conversation = client.post("/api/conversations", headers=user).json()
    events = read_events(
        client.post(
            f"/api/conversations/{conversation['id']}/messages",
            headers=user,
            json={"content": "年假几天", "knowledgeBaseIds": [world.kb_id], "modelConfigId": world.llm_id},
        )
    )
    assert events[-1]["type"] == "error" and "仅通过应用使用" in events[-1]["message"]
    from app.access import set_kb_members

    set_kb_members(world.kb_id, [("dept", org["service"]["id"], "read")])
    assert client.get(f"/api/knowledge-bases/{world.kb_id}", headers=user).status_code == 200
    legal = client.get("/api/knowledge-bases", headers=org["legal_user"]["headers"]).json()
    # 工地资料柜对全员是「仅通过应用使用」，法务同事能看到名字。年假这本已经收成客服部门，他看不到。
    assert world.kb_id not in {item["id"] for item in legal}
    assert "施工规范（国家与行业）" in {item["name"] for item in legal}
    events = read_events(
        client.post(
            f"/api/conversations/{conversation['id']}/messages",
            headers=user,
            json={"content": "年假几天", "knowledgeBaseIds": [world.kb_id], "modelConfigId": world.llm_id},
        )
    )
    assert events[-1]["type"] == "done"


# ---------- 对话归属 ----------


def test_conversations_belong_to_their_owner(client, org):
    mine = client.post("/api/conversations", headers=org["service_user"]["headers"]).json()
    other = org["legal_user"]["headers"]
    assert client.get("/api/conversations", headers=other).json() == []
    assert client.get(f"/api/conversations/{mine['id']}", headers=other).status_code == 404
    assert client.post(f"/api/conversations/{mine['id']}/messages", headers=other, json={"content": "x"}).status_code == 404
    assert [item["id"] for item in client.get("/api/conversations", headers=org["service_user"]["headers"]).json()] == [mine["id"]]
    # 管理员也只看得到自己的对话，要看别人的问答去应用日志
    assert client.get(f"/api/conversations/{mine['id']}", headers=org["admin"]).status_code == 404


# ---------- 文档可见范围（检索时过滤） ----------


def test_visibility_text_only_restricts_when_it_names_a_known_department():
    known = ["客服中心", "法务部"]
    legal = Viewer("u1", False, frozenset({"法务部"}))
    service = Viewer("u2", False, frozenset({"客服中心"}))
    assert visibility_allows("全员", service, known)
    assert visibility_allows("公司内部员工", service, known)
    assert visibility_allows("", service, known)
    assert visibility_allows("仅法务部可见", legal, known)
    assert not visibility_allows("仅法务部可见", service, known)
    assert visibility_allows("法务部、客服中心", service, known)
    assert visibility_allows("仅法务部可见", Viewer("a", True, frozenset()), known)
    assert visibility_allows("仅法务部可见", None, known)


def test_retrieval_hides_documents_restricted_to_other_departments(client, org, monkeypatch):
    world = make_world(client, monkeypatch)
    from app.store import insert_document

    restricted = insert_document(world.kb_id, "合同审批规则.md", 10, "text/markdown", "y.md")
    blob, dimension = normalize_vector([1, 0])
    replace_document_chunks(
        restricted["id"],
        world.kb_id,
        [{"location": "审批", "content": "合同审批必须经过法务部复核", "token_count": 8, "embedding": blob, "embedding_dim": dimension}],
        {"visibility": "仅法务部可见"},
    )
    from app.access import viewer_of
    from app.auth import user_from_token

    def names_for(person):
        token = person["headers"]["Authorization"].split()[1]
        hits, _ = retrieve_knowledge_bases([world.kb_id], "年假", None, None, viewer_of(user_from_token(token)))
        return {hit.document_name for hit in hits}

    assert names_for(org["legal_user"]) == {"handbook.md", "合同审批规则.md"}
    assert names_for(org["service_user"]) == {"handbook.md"}
    everyone, _ = retrieve_knowledge_bases([world.kb_id], "年假", None, None, None)
    assert {hit.document_name for hit in everyone} == {"handbook.md", "合同审批规则.md"}
    rows = [{"chunk_tags": "", "document_metadata": '{"visibility": "仅法务部可见"}'}]
    assert filter_rows_for_viewer(rows, Viewer("x", False, frozenset({"客服中心"}))) == []
