"""应用级对话日志和工作台的测试。"""

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

USE_ROLE_SHIM = False

from helpers import admin_headers, ask, make_department, make_user, make_world, publish_simple_app


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def team(client):
    admin = admin_headers(client)
    service = make_department(client, admin, "客服中心")
    legal = make_department(client, admin, "法务部")
    return {
        "admin": admin,
        "service": service,
        "legal": legal,
        "dev": make_user(client, admin, "dev", "developer", service["id"])["headers"],
        "other_dev": make_user(client, admin, "other-dev", "developer", legal["id"])["headers"],
        "user": make_user(client, admin, "user1", "user", service["id"]),
        "user2": make_user(client, admin, "user2", "user", service["id"]),
    }


def logs(client, headers, app_id, query: str = ""):
    response = client.get(f"/api/apps/{app_id}/logs{query}", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()["items"]


# ---------- 应用日志 ----------


def test_app_log_has_app_user_channel_version_and_outcome(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world)
    assert ask(client, team["user"]["headers"], app_id)[-1]["type"] == "done"
    [item] = logs(client, team["dev"], app_id)
    assert item["appId"] == app_id and item["appVersion"] == 1 and item["userName"] == "user1"
    assert item["channel"] == "workbench" and item["channelLabel"] == "工作台"
    assert item["turns"] == 1 and item["tokens"] == 16 and item["outcome"] == "ok" and item["feedback"] == ""
    assert item["question"] == "年假几天" and item["traceId"] == item["id"]


def test_turns_count_up_within_one_conversation(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world)
    headers = team["user"]["headers"]
    conversation = client.post(f"/api/apps/{app_id}/conversations", headers=headers).json()
    for question in ("第一问", "第二问"):
        client.post(f"/api/conversations/{conversation['id']}/messages", headers=headers, json={"content": question})
    assert sorted(item["turns"] for item in logs(client, team["dev"], app_id)) == [1, 2]


def test_no_hit_is_recorded_and_filterable(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world)
    ask(client, team["user"]["headers"], app_id, "年假几天")
    world.query_vector = [0, 1]
    ask(client, team["user"]["headers"], app_id, "完全无关的问题")
    nohit = logs(client, team["dev"], app_id, "?filter=nohit")
    assert [item["question"] for item in nohit] == ["完全无关的问题"] and nohit[0]["outcomeLabel"] == "未命中知识"
    assert len(logs(client, team["dev"], app_id)) == 2
    assert logs(client, team["dev"], app_id, "?filter=handoff") == []


def test_feedback_flows_into_logs_and_bad_filter(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world)
    user = team["user"]["headers"]
    conversation = client.post(f"/api/apps/{app_id}/conversations", headers=user).json()
    client.post(f"/api/conversations/{conversation['id']}/messages", headers=user, json={"content": "年假几天"})
    detail = client.get(f"/api/conversations/{conversation['id']}", headers=user).json()
    message_id = detail["messages"][1]["id"]
    assert logs(client, team["dev"], app_id, "?filter=bad") == []
    client.post(f"/api/messages/{message_id}/feedback", headers=user, json={"value": "down", "reason": "答非所问"})
    [bad] = logs(client, team["dev"], app_id, "?filter=bad")
    assert bad["feedback"] == "down"
    client.post(f"/api/messages/{message_id}/feedback", headers=user, json={"value": ""})
    assert logs(client, team["dev"], app_id, "?filter=bad") == []


def test_log_detail_contains_execution_trace(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world)
    ask(client, team["user"]["headers"], app_id)
    log_id = logs(client, team["dev"], app_id)[0]["id"]
    detail = client.get(f"/api/logs/{log_id}", headers=team["dev"]).json()
    trace = detail["trace"]
    assert [step["name"] for step in trace["steps"]] == ["知识库搜索"]
    assert trace["citations"][0]["documentName"] == "handbook.md"
    assert trace["usage"] == {"inputTokens": 11, "outputTokens": 5} and trace["answer"] == "根据资料"
    assert detail["knowledgeBaseNames"] == "制度库" and detail["modelName"] == "测试对话模型"


def test_debug_logs_are_separate_from_business_logs(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world)
    client.post(f"/api/apps/{app_id}/debug", headers=team["dev"], json={"question": "调试一下"})
    assert logs(client, team["dev"], app_id) == []
    [debug] = logs(client, team["dev"], app_id, "?channel=debug")
    assert debug["channelLabel"] == "调试" and debug["appVersion"] == 0


def test_log_filters_by_keyword_range_and_validation(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world)
    ask(client, team["user"]["headers"], app_id, "年假几天")
    ask(client, team["user"]["headers"], app_id, "报销流程")
    assert [i["question"] for i in logs(client, team["dev"], app_id, "?q=报销")] == ["报销流程"]
    assert len(logs(client, team["dev"], app_id, "?range=today")) == 2
    from app.db import transaction

    with transaction() as connection:
        connection.execute("UPDATE query_logs SET created_at = '2020-01-01T10:00:00+08:00' WHERE question = '年假几天'")
    assert [i["question"] for i in logs(client, team["dev"], app_id, "?range=7d")] == ["报销流程"]
    assert len(logs(client, team["dev"], app_id, "?range=all")) == 2
    for bad in ("?filter=weird", "?channel=weird", "?range=weird"):
        assert client.get(f"/api/apps/{app_id}/logs{bad}", headers=team["dev"]).status_code == 400


def test_who_can_read_app_logs(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world)
    ask(client, team["user"]["headers"], app_id)
    log_id = logs(client, team["dev"], app_id)[0]["id"]
    for headers in (team["user"]["headers"], team["other_dev"]):
        assert client.get(f"/api/apps/{app_id}/logs", headers=headers).status_code == 403
        assert client.get(f"/api/logs/{log_id}", headers=headers).status_code == 403
    assert len(logs(client, team["admin"], app_id)) == 1
    assert client.get("/api/logs/missing", headers=team["admin"]).status_code == 404


def test_plain_chat_logs_have_user_and_channel(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    from app.access import set_kb_members

    set_kb_members(world.kb_id, [("all", "", "read")])
    headers = team["user"]["headers"]
    conversation = client.post("/api/conversations", headers=headers).json()
    client.post(
        f"/api/conversations/{conversation['id']}/messages",
        headers=headers,
        json={"content": "年假几天", "knowledgeBaseIds": [world.kb_id], "modelConfigId": world.llm_id},
    )
    system_logs = client.get("/api/logs/queries", headers=team["admin"]).json()
    assert system_logs[0]["kind"] == "chat" and system_logs[0]["role"] == "user"
    from app.db import transaction

    with transaction() as connection:
        row = connection.execute("SELECT channel, outcome, user_id FROM query_logs WHERE kind = 'chat'").fetchone()
    assert (row["channel"], row["outcome"]) == ("chat", "ok") and row["user_id"] == team["user"]["id"]


# ---------- 工作台 ----------


def test_workbench_lists_visible_published_apps_with_scene_counts(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world, name="客服助手")
    draft = client.post("/api/apps", headers=team["dev"], json={"name": "没发布的草稿", "scene": "service"}).json()
    restricted = publish_simple_app(client, team["other_dev"], world, name="法务专用")
    client.put(
        f"/api/apps/{restricted}/visibility",
        headers=team["other_dev"],
        json={"subjects": [{"subjectType": "dept", "subjectId": team["legal"]["id"]}]},
    )
    board = client.get("/api/workbench", headers=team["user"]["headers"]).json()
    ids = {item["id"] for item in board["apps"]}
    assert app_id in ids and {"article", "weekly-report"} <= ids
    assert draft["id"] not in ids and restricted not in ids
    scenes = {item["key"]: item["count"] for item in board["scenes"]}
    assert scenes["service"] == 1 and scenes["report"] >= 1
    assert board["user"]["name"] == "user1" and board["user"]["deptName"] == "客服中心"


def test_favorites_and_recent(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world, name="客服助手")
    user = team["user"]["headers"]
    assert client.get("/api/workbench", headers=user).json()["favorites"] == []
    assert client.post(f"/api/apps/{app_id}/favorite", headers=user).status_code == 200
    assert client.post(f"/api/apps/{app_id}/favorite", headers=user).status_code == 200
    board = client.get("/api/workbench", headers=user).json()
    assert [item["id"] for item in board["favorites"]] == [app_id]
    assert next(item for item in board["apps"] if item["id"] == app_id)["favorite"] is True
    # 收藏是各人自己的
    assert client.get("/api/workbench", headers=team["user2"]["headers"]).json()["favorites"] == []
    client.delete(f"/api/apps/{app_id}/favorite", headers=user)
    assert client.get("/api/workbench", headers=user).json()["favorites"] == []
    # 没有对话时没有「最近使用」；聊过之后出现，并且只算自己的
    assert client.get("/api/me/recent", headers=user).json() == []
    ask(client, user, app_id, "年假几天")
    recent = client.get("/api/me/recent", headers=user).json()
    assert [(item["appId"], item["title"]) for item in recent] == [(app_id, "年假几天")]
    assert client.get("/api/me/recent", headers=team["user2"]["headers"]).json() == []
    assert client.get("/api/workbench", headers=user).json()["recent"][0]["appName"] == "客服助手"


def test_cannot_favorite_an_app_you_cannot_use(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    restricted = publish_simple_app(client, team["other_dev"], world, name="法务专用")
    client.put(
        f"/api/apps/{restricted}/visibility",
        headers=team["other_dev"],
        json={"subjects": [{"subjectType": "dept", "subjectId": team["legal"]["id"]}]},
    )
    assert client.post(f"/api/apps/{restricted}/favorite", headers=team["user"]["headers"]).status_code == 403


def test_monthly_summary_and_app_stats(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world, name="客服助手")
    ask(client, team["user"]["headers"], app_id)
    ask(client, team["user2"]["headers"], app_id)
    ask(client, team["user2"]["headers"], app_id, "再问一次")
    board = client.get("/api/workbench", headers=team["user"]["headers"]).json()
    assert board["month"]["runs"] == 3 and board["month"]["users"] == 2
    stats = next(item for item in board["apps"] if item["id"] == app_id)["stats"]
    assert stats["runs7d"] == 3 and stats["users7d"] == 2 and stats["satisfaction"] is None
