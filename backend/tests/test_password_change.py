"""M4：默认密码首次登录后必须改密码。这里把「强制改密码」打开，走真实登录。"""


import pytest
from fastapi.testclient import TestClient

from app.main import create_app

USE_ROLE_SHIM = False

from helpers import PASSWORD, bearer, login


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("HUB_FORCE_PASSWORD_CHANGE", "1")
    with TestClient(create_app()) as test_client:
        yield test_client


def test_default_admin_must_change_password_before_anything_else(client: TestClient):
    response = login(client, "admin", "admin123")
    assert response.status_code == 200
    assert response.json()["user"]["mustChangePassword"] is True
    headers = bearer(response.json()["token"])
    # 看自己是谁可以，其他接口全部被挡住
    assert client.get("/api/me", headers=headers).json()["mustChangePassword"] is True
    blocked = client.get("/api/apps", headers=headers)
    assert blocked.status_code == 403 and "修改初始密码" in blocked.json()["detail"]
    assert client.get("/api/users", headers=headers).status_code == 403


def test_changing_password_unlocks_and_old_password_stops_working(client: TestClient):
    token = login(client, "admin", "admin123").json()["token"]
    headers = bearer(token)
    same = client.post("/api/me/password", headers=headers, json={"oldPassword": "admin123", "newPassword": "admin123"})
    assert same.status_code == 400 and "不能和原密码一样" in same.json()["detail"]
    short = client.post("/api/me/password", headers=headers, json={"oldPassword": "admin123", "newPassword": "abc"})
    assert short.status_code == 400
    ok = client.post("/api/me/password", headers=headers, json={"oldPassword": "admin123", "newPassword": "Brand-new-2026"})
    assert ok.status_code == 200
    assert client.get("/api/apps", headers=headers).status_code == 200
    assert client.get("/api/me", headers=headers).json()["mustChangePassword"] is False
    assert login(client, "admin", "admin123").status_code == 401
    again = login(client, "admin", "Brand-new-2026")
    assert again.status_code == 200 and again.json()["user"]["mustChangePassword"] is False


def test_custom_admin_password_from_env_is_not_forced(monkeypatch):
    monkeypatch.setenv("HUB_FORCE_PASSWORD_CHANGE", "1")
    monkeypatch.setenv("HUB_ADMIN_PASSWORD", "my-own-secret-1")
    with TestClient(create_app()) as client:
        response = login(client, "admin", "my-own-secret-1")
        assert response.json()["user"]["mustChangePassword"] is False
        assert client.get("/api/apps", headers=bearer(response.json()["token"])).status_code == 200


def test_upgraded_database_with_default_password_gets_flagged(monkeypatch):
    # 升级前建好的库：admin 还在用 admin123，但没有这个标记。启动后应当补上。
    monkeypatch.setenv("HUB_FORCE_PASSWORD_CHANGE", "0")
    with TestClient(create_app()):
        pass
    monkeypatch.setenv("HUB_FORCE_PASSWORD_CHANGE", "1")
    with TestClient(create_app()) as client:
        assert login(client, "admin", "admin123").json()["user"]["mustChangePassword"] is True


def test_admin_can_require_a_new_member_to_change_password(client: TestClient):
    token = login(client, "admin", "admin123").json()["token"]
    client.post("/api/me/password", headers=bearer(token), json={"oldPassword": "admin123", "newPassword": "Brand-new-2026"})
    admin = bearer(login(client, "admin", "Brand-new-2026").json()["token"])
    created = client.post(
        "/api/users", headers=admin,
        json={"account": "newbie", "name": "新人", "password": PASSWORD, "role": "user", "mustChangePassword": True},
    )
    assert created.status_code == 200 and created.json()["mustChangePassword"] is True
    newbie = login(client, "newbie", PASSWORD)
    assert newbie.json()["user"]["mustChangePassword"] is True
    assert client.get("/api/apps", headers=bearer(newbie.json()["token"])).status_code == 403
    # 管理员重置密码时可以再次要求，也可以取消要求
    uid = created.json()["id"]
    cleared = client.patch(f"/api/users/{uid}", headers=admin, json={"mustChangePassword": False})
    assert cleared.json()["mustChangePassword"] is False
    assert client.get("/api/apps", headers=bearer(login(client, "newbie", PASSWORD).json()["token"])).status_code == 200
