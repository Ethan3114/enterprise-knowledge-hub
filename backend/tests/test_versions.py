"""应用发布、版本、对比、回滚，以及升级迁移的测试。"""

import pytest
from fastapi.testclient import TestClient

from app.db import transaction
from app.main import create_app
from app.store import startup

USE_ROLE_SHIM = False

from helpers import admin_headers, ask, make_department, make_user, make_world, publish_simple_app


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def team(client):
    admin = admin_headers(client)
    dept = make_department(client, admin, "客服中心")
    return {
        "admin": admin,
        "dev": make_user(client, admin, "dev", "developer", dept["id"])["headers"],
        "user": make_user(client, admin, "user", "user", dept["id"])["headers"],
        "manager": make_user(client, admin, "mgr", "manager", dept["id"])["headers"],
    }


def set_prompt(client, headers, app_id, prompt):
    draft = client.get(f"/api/apps/{app_id}/draft", headers=headers).json()["draft"]
    draft["prompt"] = prompt
    assert client.put(f"/api/apps/{app_id}/draft", headers=headers, json=draft).status_code == 200


def last_system_prompt(world) -> str:
    return world.calls[-1]["messages"][0].content


def test_publish_creates_numbered_immutable_versions(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world, prompt="提示词A")
    set_prompt(client, team["dev"], app_id, "提示词B")
    second = client.post(f"/api/apps/{app_id}/publish", headers=team["dev"], json={"note": "改了提示词"}).json()
    assert second["version"]["versionNo"] == 2 and second["version"]["publishedBy"] == "dev"
    assert second["app"]["liveVersion"] == 2 and second["app"]["hasUnpublishedChanges"] is False
    versions = client.get(f"/api/apps/{app_id}/versions", headers=team["dev"]).json()
    assert [(v["versionNo"], v["isLive"], v["note"]) for v in versions] == [(2, True, "改了提示词"), (1, False, "第一版")]


def test_publish_requires_a_note_and_editor_rights(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world)
    assert client.post(f"/api/apps/{app_id}/publish", headers=team["dev"], json={"note": "  "}).status_code == 400
    for who in ("user", "manager"):
        assert client.post(f"/api/apps/{app_id}/publish", headers=team[who], json={"note": "x"}).status_code == 403
        assert client.get(f"/api/apps/{app_id}/versions", headers=team[who]).status_code == 403
        assert client.post(f"/api/apps/{app_id}/versions/1/rollback", headers=team[who]).status_code == 403


def test_conversations_use_the_live_version_not_the_draft(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world, prompt="线上提示词V1")
    set_prompt(client, team["dev"], app_id, "草稿里还没发布的提示词")
    assert client.get(f"/api/apps/{app_id}", headers=team["dev"]).json()["hasUnpublishedChanges"] is True
    assert ask(client, team["user"], app_id)[-1]["type"] == "done"
    assert "线上提示词V1" in last_system_prompt(world) and "还没发布" not in last_system_prompt(world)
    # 调试用的是草稿
    debug = client.post(f"/api/apps/{app_id}/debug", headers=team["dev"], json={"question": "年假几天"})
    assert debug.status_code == 200
    assert "草稿里还没发布的提示词" in last_system_prompt(world)


def test_rollback_switches_live_version_without_touching_draft(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world, prompt="提示词V1")
    set_prompt(client, team["dev"], app_id, "提示词V2")
    client.post(f"/api/apps/{app_id}/publish", headers=team["dev"], json={"note": "第二版"})
    ask(client, team["user"], app_id)
    assert "提示词V2" in last_system_prompt(world)
    rolled = client.post(f"/api/apps/{app_id}/versions/1/rollback", headers=team["dev"])
    assert rolled.status_code == 200 and rolled.json()["app"]["liveVersion"] == 1
    ask(client, team["user"], app_id)
    assert "提示词V1" in last_system_prompt(world)
    assert client.get(f"/api/apps/{app_id}/draft", headers=team["dev"]).json()["draft"]["prompt"] == "提示词V2"
    assert [v["isLive"] for v in client.get(f"/api/apps/{app_id}/versions", headers=team["dev"]).json()] == [False, True]
    assert client.post(f"/api/apps/{app_id}/versions/9/rollback", headers=team["dev"]).status_code == 404


def test_unpublish_hides_app_and_republish_makes_a_new_version(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world)
    assert app_id in [a["id"] for a in client.get("/api/apps", headers=team["user"]).json()]
    assert client.post(f"/api/apps/{app_id}/unpublish", headers=team["dev"]).json()["status"] == "draft"
    assert app_id not in [a["id"] for a in client.get("/api/apps", headers=team["user"]).json()]
    assert client.post(f"/api/apps/{app_id}/versions/1/rollback", headers=team["dev"]).status_code == 409
    again = client.post(f"/api/apps/{app_id}/publish", headers=team["dev"], json={"note": "重新上线"}).json()
    assert again["version"]["versionNo"] == 2
    assert [v["versionNo"] for v in client.get(f"/api/apps/{app_id}/versions", headers=team["dev"]).json()] == [2, 1]


def test_patch_status_still_works_and_creates_a_version(client, team):
    created = client.post("/api/apps", headers=team["dev"], json={"name": "快速上线", "scene": "office"}).json()
    patched = client.patch(f"/api/apps/{created['id']}", headers=team["dev"], json={"status": "published"}).json()
    assert patched["status"] == "published" and patched["liveVersion"] == 1
    versions = client.get(f"/api/apps/{created['id']}/versions", headers=team["dev"]).json()
    assert versions[0]["note"] == "直接上线"
    assert client.patch(f"/api/apps/{created['id']}", headers=team["dev"], json={"status": "draft"}).json()["liveVersion"] is None


def test_builtin_apps_start_at_v1(client, team):
    versions = client.get("/api/apps/article/versions", headers=team["admin"]).json()
    assert [(v["versionNo"], v["isLive"]) for v in versions] == [(1, True)]


def test_diff_shows_changed_items_with_readable_names(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world, prompt="提示词V1")
    draft = client.get(f"/api/apps/{app_id}/draft", headers=team["dev"]).json()["draft"]
    draft.update(prompt="提示词V2", knowledgeBaseIds=[])
    draft["security"]["forbiddenTopics"] = ["报价"]
    client.put(f"/api/apps/{app_id}/draft", headers=team["dev"], json=draft)
    client.post(f"/api/apps/{app_id}/publish", headers=team["dev"], json={"note": "第二版"})
    diff = client.get(f"/api/apps/{app_id}/versions/2/diff", headers=team["dev"]).json()
    changes = {item["label"]: item for item in diff["changes"]}
    assert diff["against"] == "v1"
    assert changes["提示词"]["before"] == "提示词V1" and changes["提示词"]["after"] == "提示词V2"
    assert changes["知识库"]["before"] == "制度库" and changes["知识库"]["after"] == "（无）"
    assert changes["禁止话题"]["after"] == "报价"
    assert "对话模型" not in changes
    first = client.get(f"/api/apps/{app_id}/versions/1/diff", headers=team["dev"]).json()
    assert first["changes"] == []
    against_live = client.get(f"/api/apps/{app_id}/versions/1/diff?against=live", headers=team["dev"]).json()
    assert against_live["against"] == "线上版本 v2" and any(i["label"] == "提示词" for i in against_live["changes"])
    set_prompt(client, team["dev"], app_id, "草稿又改了")
    against_draft = client.get(f"/api/apps/{app_id}/versions/2/diff?against=draft", headers=team["dev"]).json()
    assert against_draft["against"] == "当前草稿"


def test_unpublished_changes_do_not_leak_to_users(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world, prompt="线上提示词")
    set_prompt(client, team["dev"], app_id, "未发布的秘密改动")
    seen = client.get(f"/api/apps/{app_id}", headers=team["user"]).text
    assert "秘密改动" not in seen and "线上提示词" not in seen


def test_upgrade_migration_adopts_existing_data(client, team, monkeypatch):
    """模拟「升级前」的数据库：新字段和授权记录都没有，启动迁移后应用拿到 v1 和全员可见，知识库拿到全员只读。"""
    world = make_world(client, monkeypatch)
    app_id = publish_simple_app(client, team["dev"], world)
    with transaction() as connection:
        connection.execute("DELETE FROM app_versions")
        connection.execute("DELETE FROM app_visibility")
        connection.execute("DELETE FROM kb_members")
        for column in ("live_version_id", "owner_id", "dept_id"):
            connection.execute(f"ALTER TABLE apps DROP COLUMN {column}")
        for column in ("owner_id", "dept_id"):
            connection.execute(f"ALTER TABLE knowledge_bases DROP COLUMN {column}")
    startup()
    with transaction() as connection:
        versions = connection.execute("SELECT app_id, version_no, note FROM app_versions ORDER BY app_id").fetchall()
        visible = {row[0] for row in connection.execute("SELECT app_id FROM app_visibility WHERE subject_type = 'all'")}
        live = connection.execute("SELECT live_version_id FROM apps WHERE id = ?", (app_id,)).fetchone()[0]
        members = connection.execute("SELECT perm FROM kb_members WHERE kb_id = ?", (world.kb_id,)).fetchall()
    assert {row["app_id"] for row in versions} == {
        "article", "weekly-report", "code-lookup", "site-log", "expense-check", "clean-pdf", app_id,
    }
    assert all(row["version_no"] == 1 for row in versions) and live
    assert {"article", "weekly-report", app_id} <= visible
    assert [row[0] for row in members] == ["read"]
    # 老应用迁移后，使用者照常能用
    assert ask(client, team["user"], app_id)[-1]["type"] == "done"
