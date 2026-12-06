"""M3 登录、成员、部门、审计日志的测试。这里不用 X-Role 翻译，全部走真实登录。"""

import pytest
from fastapi.testclient import TestClient

from app.db import transaction
from app.main import create_app

USE_ROLE_SHIM = False

from helpers import PASSWORD, admin_headers, bearer, login, make_department, make_user


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


def test_default_admin_can_login_and_cookie_works(client: TestClient):
    response = client.post("/api/auth/login", json={"account": "admin", "password": "admin123"})
    assert response.status_code == 200
    body = response.json()
    assert body["user"]["role"] == "admin" and body["user"]["roleLabel"] == "平台管理员"
    cookie = response.headers["set-cookie"]
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie
    # TestClient 会保存 Cookie，不带任何头也能认出我
    assert client.get("/api/me").json()["account"] == "admin"


def test_wrong_password_and_unknown_account_get_same_error(client: TestClient):
    wrong = client.post("/api/auth/login", json={"account": "admin", "password": "nope"})
    unknown = client.post("/api/auth/login", json={"account": "ghost", "password": "nope"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["detail"] == unknown.json()["detail"] == "账号或密码不对"


def test_logout_invalidates_token(client: TestClient):
    token = login(client, "admin", "admin123").json()["token"]
    assert client.get("/api/me", headers=bearer(token)).status_code == 200
    assert client.post("/api/auth/logout", headers=bearer(token)).status_code == 200
    assert client.get("/api/me", headers=bearer(token)).status_code == 401


def test_x_role_header_is_no_longer_accepted(client: TestClient):
    assert client.get("/api/knowledge-bases", headers={"X-Role": "admin"}).status_code == 401
    admin = admin_headers(client)
    user = make_user(client, admin, "alice", "user")
    # 带着普通用户的令牌再写 X-Role: admin 也不会升级
    response = client.get("/api/users", headers={**user["headers"], "X-Role": "admin"})
    assert response.status_code == 403


def test_password_is_hashed_and_session_stores_only_token_hash(client: TestClient):
    token = login(client, "admin", "admin123").json()["token"]
    with transaction() as connection:
        password_hash = connection.execute("SELECT password_hash FROM users WHERE account = 'admin'").fetchone()[0]
        sessions = [row[0] for row in connection.execute("SELECT token_hash FROM sessions")]
    assert password_hash.startswith("scrypt$") and "admin123" not in password_hash
    assert token not in sessions and len(sessions[0]) == 64


def test_expired_session_is_rejected(client: TestClient):
    token = login(client, "admin", "admin123").json()["token"]
    with transaction() as connection:
        connection.execute("UPDATE sessions SET expires_at = '2000-01-01T00:00:00+08:00'")
    assert client.get("/api/me", headers=bearer(token)).status_code == 401


def test_five_wrong_passwords_lock_the_account(client: TestClient):
    admin = admin_headers(client)
    make_user(client, admin, "bob", "user")
    for _ in range(5):
        assert client.post("/api/auth/login", json={"account": "bob", "password": "wrong-pass"}).status_code == 401
    locked = client.post("/api/auth/login", json={"account": "bob", "password": PASSWORD})
    assert locked.status_code == 429 and "锁定" in locked.json()["detail"]


def test_only_admin_manages_users(client: TestClient):
    admin = admin_headers(client)
    dev = make_user(client, admin, "dev", "developer")
    assert client.get("/api/users", headers=dev["headers"]).status_code == 403
    assert client.post("/api/users", headers=dev["headers"], json={"account": "x", "name": "x", "password": PASSWORD}).status_code == 403
    users = client.get("/api/users", headers=admin).json()
    assert {item["account"] for item in users} == {"admin", "dev"}
    assert all("password" not in item and "passwordHash" not in item for item in users)


def test_user_validation_and_duplicates(client: TestClient):
    admin = admin_headers(client)
    base = {"account": "carol", "name": "卡罗", "password": PASSWORD, "role": "user"}
    assert client.post("/api/users", headers=admin, json=base).status_code == 200
    assert client.post("/api/users", headers=admin, json=base).status_code == 409
    assert client.post("/api/users", headers=admin, json={**base, "account": "d1", "password": "short"}).status_code == 400
    assert client.post("/api/users", headers=admin, json={**base, "account": "d2", "role": "boss"}).status_code == 400
    assert client.post("/api/users", headers=admin, json={**base, "account": "d3", "deptId": "missing"}).status_code == 400


def test_disabled_user_cannot_login_and_old_token_dies(client: TestClient):
    admin = admin_headers(client)
    user = make_user(client, admin, "erin", "user")
    assert client.patch(f"/api/users/{user['id']}", headers=admin, json={"status": "disabled"}).status_code == 200
    assert client.get("/api/me", headers=user["headers"]).status_code == 401
    assert login(client, "erin").status_code == 403
    client.patch(f"/api/users/{user['id']}", headers=admin, json={"status": "active"})
    assert login(client, "erin").status_code == 200


def test_cannot_remove_the_last_admin(client: TestClient):
    admin = admin_headers(client)
    me = client.get("/api/me", headers=admin).json()
    assert client.patch(f"/api/users/{me['id']}", headers=admin, json={"role": "user"}).status_code == 409
    assert client.patch(f"/api/users/{me['id']}", headers=admin, json={"status": "disabled"}).status_code == 409


def test_admin_resets_password(client: TestClient):
    admin = admin_headers(client)
    user = make_user(client, admin, "fay", "user")
    client.patch(f"/api/users/{user['id']}", headers=admin, json={"password": "brand-new-pass"})
    assert client.get("/api/me", headers=user["headers"]).status_code == 401
    assert login(client, "fay", PASSWORD).status_code == 401
    assert login(client, "fay", "brand-new-pass").status_code == 200


def test_change_own_password(client: TestClient):
    admin = admin_headers(client)
    user = make_user(client, admin, "gus", "user")
    other_session = bearer(login(client, "gus").json()["token"])
    bad = client.post("/api/me/password", headers=user["headers"], json={"oldPassword": "wrong", "newPassword": "another-pass1"})
    assert bad.status_code == 400
    ok = client.post("/api/me/password", headers=user["headers"], json={"oldPassword": PASSWORD, "newPassword": "another-pass1"})
    assert ok.status_code == 200
    assert client.get("/api/me", headers=user["headers"]).status_code == 200
    assert client.get("/api/me", headers=other_session).status_code == 401
    assert login(client, "gus", "another-pass1").status_code == 200


def test_departments_tree_rules(client: TestClient):
    admin = admin_headers(client)
    parent = make_department(client, admin, "客服中心")
    child = make_department(client, admin, "客服一组", parent["id"])
    assert client.post("/api/departments", headers=admin, json={"name": "客服中心"}).status_code == 409
    # 不能把上级挂到自己的下级下面
    assert client.patch(f"/api/departments/{parent['id']}", headers=admin, json={"parentId": child["id"]}).status_code == 400
    make_user(client, admin, "hana", "user", child["id"])
    assert client.delete(f"/api/departments/{child['id']}", headers=admin).status_code == 409
    assert client.delete(f"/api/departments/{parent['id']}", headers=admin).status_code == 409
    counts = {item["name"]: item["memberCount"] for item in client.get("/api/departments", headers=admin).json()}
    assert counts == {"客服中心": 0, "客服一组": 1}


def test_directory_is_available_to_everyone_without_secrets(client: TestClient):
    admin = admin_headers(client)
    dept = make_department(client, admin, "法务部")
    user = make_user(client, admin, "ivy", "user", dept["id"])
    directory = client.get("/api/directory", headers=user["headers"]).json()
    assert directory["departments"][0]["name"] == "法务部"
    assert {"id", "name", "deptId", "deptName"} == set(directory["users"][0])
    assert client.post("/api/departments", headers=user["headers"], json={"name": "x"}).status_code == 403


def test_workspace_reset_is_admin_only_and_keeps_accounts(client: TestClient):
    admin = admin_headers(client)
    manager = make_user(client, admin, "jon", "manager")
    assert client.delete("/api/workspace?confirm=true", headers=manager["headers"]).status_code == 403
    assert client.delete("/api/workspace?confirm=true", headers=admin).status_code == 200
    assert login(client, "jon").status_code == 200


def test_audit_log_records_actions_for_admin_only(client: TestClient):
    admin = admin_headers(client)
    user = make_user(client, admin, "kim", "user")
    # B4 起登录成功也会记审计，所以按动作筛出「创建成员」再看
    logs = client.get("/api/audit-logs?action=创建成员", headers=admin).json()
    assert logs[0]["action"] == "创建成员" and logs[0]["targetName"] == "kim" and logs[0]["userName"] == "管理员"
    assert client.get("/api/audit-logs", headers=user["headers"]).status_code == 403
    assert client.get("/api/audit-logs?q=kim", headers=admin).json()


def test_session_endpoint_answers_200_even_when_logged_out(client: TestClient):
    # 页面启动时用它确认登录状态：没登录不能报 401（浏览器控制台会出现红色错误）
    assert client.get("/api/auth/session").json() == {"user": None}
    token = login(client, "admin", "admin123").json()["token"]
    assert client.get("/api/auth/session", headers=bearer(token)).json()["user"]["account"] == "admin"
    client.post("/api/auth/logout", headers=bearer(token))
    assert client.get("/api/auth/session", headers=bearer(token)).json() == {"user": None}
