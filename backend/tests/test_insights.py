"""M5：运营看板。日志用 SQL 直接塞进数据库（可以指定几天前），所以每个数字都能手算核对。"""

import json
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.db import transaction
from app.insights import normalize_question
from app.main import create_app
from app.store import insert_knowledge_base, new_id

USE_ROLE_SHIM = False

from helpers import admin_headers, make_department, make_user


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


def seed_log(app_id, question, *, days_ago=0, outcome="ok", feedback="", tokens=(10, 5), ms=100, channel="workbench",
             kb_ids=(), status="success", user_id="u1"):
    moment = (datetime.now().astimezone() - timedelta(days=days_ago)).replace(hour=12, minute=0, second=0)
    with transaction() as connection:
        connection.execute(
            """
            INSERT INTO query_logs(id, kind, query, knowledge_base_ids, knowledge_base_names, model_name, prompt_tokens,
                                   completion_tokens, duration_ms, status, role, created_at, app_id, app_version,
                                   user_id, channel, turns, outcome, feedback, question)
            VALUES (?, 'app', ?, ?, '', 'm', ?, ?, ?, ?, 'user', ?, ?, 1, ?, ?, 1, ?, ?, ?)
            """,
            (new_id(), question, json.dumps(list(kb_ids)), tokens[0], tokens[1], ms, status,
             moment.isoformat(timespec="seconds"), app_id, user_id, channel, outcome, feedback, question),
        )


def make_app(client, headers, name):
    return client.post("/api/apps", headers=headers, json={"name": name, "scene": "service"}).json()["id"]


def overview(client, headers, range_key="7d"):
    response = client.get(f"/api/insights/overview?range={range_key}", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def test_normalize_question_merges_polite_variants():
    keys = {normalize_question(text) for text in ["请问年假有几天？", "年假有几天", "年假 有几天啊", "麻烦问一下，年假有几天吗"]}
    assert keys == {"年假有几天"}
    assert normalize_question("年假有几天") != normalize_question("病假有几天")
    assert normalize_question("？？？") == ""


def test_overview_numbers_deltas_and_exclusions(client):
    admin = admin_headers(client)
    kb = insert_knowledge_base("制度库", "")["id"]
    app_a, app_b = make_app(client, admin, "年假助手"), make_app(client, admin, "报销助手")
    # 本期（近 7 天）：A 4 条、B 1 条；上期（8~14 天前）：A 2 条
    seed_log(app_a, "年假几天", feedback="up", kb_ids=[kb], tokens=(100, 50), ms=200, user_id="u1")
    seed_log(app_a, "请问年假几天？", outcome="nohit", feedback="down", kb_ids=[kb], tokens=(100, 50), ms=400, user_id="u2")
    seed_log(app_a, "转人工的问题", outcome="handoff", kb_ids=[kb], user_id="u2")
    seed_log(app_a, "出错的问题", outcome="failed", status="failed", tokens=(0, 0), user_id="u3")
    seed_log(app_b, "报销流程", days_ago=2, user_id="api:key1", channel="api")
    seed_log(app_a, "上期问题一", days_ago=9, feedback="up", kb_ids=[kb])
    seed_log(app_a, "上期问题二", days_ago=10, feedback="down", kb_ids=[kb], outcome="nohit")
    # 不算业务数据的：调试、评测
    seed_log(app_a, "调试问题", channel="debug")
    seed_log(app_a, "评测问题", channel="eval")

    data = overview(client, admin)
    metrics = data["metrics"]
    assert metrics["runs"] == 5 and metrics["users"] == 3  # api 调用不算「人」
    assert metrics["satisfaction"] == 50.0 and metrics["rated"] == 2
    # 知识命中：绑了库且成功的 2 条（1 命中 1 没命中），转人工那条不算
    assert metrics["hitRate"] == 50.0 and metrics["noHitRate"] == 50.0
    assert metrics["handoffRate"] == 20.0 and metrics["failed"] == 1
    # 两条各 150，转人工和 api 调用各 15，出错的 0
    assert metrics["tokens"] == 330
    # 平均耗时只算成功的：200、400、100、100
    assert metrics["avgMs"] == 200 and metrics["p95Ms"] == 400
    previous = data["previous"]
    assert previous["runs"] == 2 and previous["satisfaction"] == 50.0
    assert data["deltas"]["runs"] == 150.0  # (5-2)/2
    assert data["deltas"]["satisfaction"] == 0.0  # 比例类：百分点

    assert len(data["daily"]) == 7 and data["daily"][-1]["runs"] == 4 and sum(day["runs"] for day in data["daily"]) == 5
    assert data["daily"][-1]["date"] == datetime.now().astimezone().strftime("%Y-%m-%d")
    assert [item["name"] for item in data["topApps"]] == ["年假助手", "报销助手"]
    assert data["topApps"][0]["runs"] == 4 and data["topApps"][0]["satisfaction"] == 50
    assert data["hotQuestions"][0]["count"] == 2 and "年假几天" in data["hotQuestions"][0]["question"]

    # 30 天把上期那两条也算进来
    assert overview(client, admin, "30d")["metrics"]["runs"] == 7
    assert client.get("/api/insights/overview?range=1y", headers=admin).status_code == 400


def test_empty_data_has_no_division_errors(client):
    data = overview(client, admin_headers(client))
    assert data["metrics"]["runs"] == 0 and data["metrics"]["satisfaction"] is None
    assert data["metrics"]["hitRate"] is None and data["deltas"]["runs"] is None and data["topApps"] == []


def test_knowledge_gaps_aggregate_repeated_questions_and_suggest_kb(client):
    admin = admin_headers(client)
    kb = insert_knowledge_base("制度库", "")
    app_a, app_b = make_app(client, admin, "年假助手"), make_app(client, admin, "HR 助手")
    seed_log(app_a, "请问年假能折现吗？", outcome="nohit", kb_ids=[kb["id"]], days_ago=1)
    seed_log(app_a, "年假能折现吗", outcome="nohit", kb_ids=[kb["id"]])
    seed_log(app_b, "年假 能折现吗啊", outcome="nohit", feedback="down", kb_ids=[kb["id"]])
    seed_log(app_a, "出差补贴多少", outcome="nohit", kb_ids=[kb["id"]])
    seed_log(app_a, "正常命中的问题", outcome="ok", kb_ids=[kb["id"]])
    seed_log(app_a, "点踩但命中了", outcome="ok", feedback="down")
    seed_log(app_a, "调试里没命中", outcome="nohit", channel="debug", kb_ids=[kb["id"]])

    data = client.get("/api/insights/knowledge-gaps?range=30d", headers=admin).json()
    first = data["items"][0]
    assert first["count"] == 3 and first["repeated"] is True and first["nohit"] == 3 and first["down"] == 1
    assert first["suggestedKnowledgeBases"][0]["id"] == kb["id"] and first["suggestedKnowledgeBases"][0]["name"] == "制度库"
    assert {item["name"] for item in first["apps"]} == {"年假助手", "HR 助手"}
    questions = [item["question"] for item in data["items"]]
    assert "出差补贴多少" in questions and "点踩但命中了" in questions
    assert "正常命中的问题" not in questions and "调试里没命中" not in questions
    assert data["items"][1]["count"] == 1 and data["items"][1]["repeated"] is False


def test_recent_issues_lists_down_votes_and_handoffs_without_user_names(client):
    admin = admin_headers(client)
    app_id = make_app(client, admin, "客服")
    seed_log(app_id, "被点踩的", feedback="down", days_ago=1)
    seed_log(app_id, "转人工的", outcome="handoff")
    seed_log(app_id, "没问题的", feedback="up")
    data = client.get("/api/insights/recent-issues?range=7d", headers=admin).json()
    assert [(item["question"], item["kind"]) for item in data["items"]] == [("转人工的", "handoff"), ("被点踩的", "down")]
    assert all("userName" not in item and "userId" not in item for item in data["items"])
    assert data["items"][0]["appName"] == "客服" and data["canOpenLogs"] is True


def test_dashboard_scope_by_role(client):
    admin = admin_headers(client)
    sales = make_department(client, admin, "销售部")
    legal = make_department(client, admin, "法务部")
    dev = make_user(client, admin, "dev", "developer", sales["id"])["headers"]
    manager = make_user(client, admin, "kbm", "manager")["headers"]
    user = make_user(client, admin, "plain", "user")["headers"]
    own = make_app(client, dev, "销售助手")
    other = make_app(client, make_user(client, admin, "dev2", "developer", legal["id"])["headers"], "法务助手")
    seed_log(own, "销售的问题", outcome="nohit")
    seed_log(other, "法务的问题", outcome="nohit")

    assert overview(client, dev)["metrics"]["runs"] == 1
    assert [item["question"] for item in client.get("/api/insights/knowledge-gaps", headers=dev).json()["items"]] == ["销售的问题"]
    assert overview(client, admin)["metrics"]["runs"] == 2
    # 知识库管理员看全部汇总，但不能点进别人应用的日志
    assert overview(client, manager)["metrics"]["runs"] == 2 and overview(client, manager)["canOpenLogs"] is False
    assert client.get("/api/insights/overview", headers=user).status_code == 403
    assert client.get("/api/insights/overview").status_code == 401
