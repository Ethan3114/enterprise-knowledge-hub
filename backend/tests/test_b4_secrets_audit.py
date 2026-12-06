"""B4：密钥库与审计。

覆盖三件事：
  1. 加密换成 cryptography 的 Fernet（enc:v2:），旧格式（enc:v1:）仍能解密，启动时自动换成新格式。
  2. 模型服务商的 API Key 放进密钥库（不能被 HTTP 工具借用、可以轮换、随服务商删除、老数据自动搬家）。
  3. 审计日志：登录成功 / 失败记录、按日期筛选、CSV 导出（仅管理员、防 CSV 注入、导出本身也被记录）。
"""

import csv
import io
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app import external_store, migrate_secrets, secret_box
from app.db import transaction
from app.errors import AppError
from app.main import create_app
from app.store import get_model_bundle, get_provider_row, insert_model, insert_provider
from app.store_tools import secret_value

USE_ROLE_SHIM = False

from helpers import PASSWORD, admin_headers, login, make_user


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


def stored(sql: str, *params):
    with transaction() as connection:
        return connection.execute(sql, params).fetchone()


# ---------- 1. Fernet 加密与旧格式兼容 ----------


def test_new_ciphertext_is_fernet_v2_and_roundtrips():
    token = secret_box.encrypt("sk-new-123")
    assert token.startswith("enc:v2:") and "sk-new-123" not in token
    # Fernet 令牌都以 gAAAA 开头（版本号 + 时间戳），说明确实走的是 cryptography 库
    assert token[len("enc:v2:"):].startswith("gAAAA")
    assert secret_box.decrypt(token) == "sk-new-123"
    assert secret_box.encrypt(token) == token


def test_old_v1_ciphertext_is_still_readable_and_not_double_encrypted():
    old = secret_box.encrypt_v1("sk-old-456")
    assert old.startswith("enc:v1:") and secret_box.is_legacy(old)
    assert secret_box.decrypt(old) == "sk-old-456"
    assert secret_box.encrypt(old) == old


def test_tampered_v2_and_wrong_master_key_are_rejected(monkeypatch):
    monkeypatch.setenv("HUB_SECRET_KEY", "key-one")
    token = secret_box.encrypt("sk-abc")
    broken = token[:-4] + ("AAAA" if not token.endswith("AAAA") else "BBBB")
    with pytest.raises(AppError):
        secret_box.decrypt(broken)
    monkeypatch.setenv("HUB_SECRET_KEY", "key-two")
    with pytest.raises(AppError) as error:
        secret_box.decrypt(token)
    assert "无法解密" in error.value.message
    # 旧格式换了主密钥同样报错，而不是返回乱码
    monkeypatch.setenv("HUB_SECRET_KEY", "key-one")
    old = secret_box.encrypt_v1("sk-abc")
    monkeypatch.setenv("HUB_SECRET_KEY", "key-two")
    with pytest.raises(AppError):
        secret_box.decrypt(old)


def test_startup_migration_upgrades_every_encrypted_column(client):
    admin = admin_headers(client)
    # 密钥库里的工具密钥、分享链接码、服务商密钥各造一条「升级前」的 v1 密文
    tool_secret = client.post("/api/secrets", headers=admin, json={"name": "旧令牌", "value": "tok-legacy"}).json()
    app_id = client.post("/api/apps", headers=admin, json={"name": "分享用应用", "scene": "service"}).json()["id"]
    link = external_store.create_link(app_id, "旧链接", None, None, SimpleNamespace(id=None, name="管理员"))
    plain_link_token = secret_box.decrypt(stored("SELECT token_enc FROM share_links WHERE id = ?", link["id"])[0])
    provider = insert_provider("local", "本机模型", "http://127.0.0.1:11434/v1", "not-needed")
    with transaction() as connection:
        connection.execute("UPDATE secrets SET value = ? WHERE id = ?", (secret_box.encrypt_v1("tok-legacy"), tool_secret["id"]))
        connection.execute("UPDATE share_links SET token_enc = ? WHERE id = ?", (secret_box.encrypt_v1(plain_link_token), link["id"]))
        connection.execute("UPDATE providers SET api_key = ? WHERE id = ?", (secret_box.encrypt_v1("not-needed"), provider["id"]))

    result = migrate_secrets.run()
    assert result["upgradedCiphertext"] == 3

    assert stored("SELECT value FROM secrets WHERE id = ?", tool_secret["id"])[0].startswith("enc:v2:")
    assert stored("SELECT token_enc FROM share_links WHERE id = ?", link["id"])[0].startswith("enc:v2:")
    assert stored("SELECT api_key FROM providers WHERE id = ?", provider["id"])[0].startswith("enc:v2:")
    # 换格式不改变内容：密钥取出来还是原值，分享链接还能复制出同一个码
    assert secret_value(tool_secret["id"]) == "tok-legacy"
    assert get_provider_row(provider["id"])["api_key"] == "not-needed"
    assert client.get(f"/api/apps/{app_id}/share-links", headers=admin).json()["items"][0]["token"] == plain_link_token
    # 可以重复运行，第二次什么都不用做
    again = migrate_secrets.run()
    assert again == {"encryptedPlain": 0, "movedToVault": 0, "upgradedCiphertext": 0, "purgedOrphans": 0}


def test_migration_keeps_undecryptable_old_data_and_does_not_crash(client, monkeypatch):
    admin = admin_headers(client)
    created = client.post("/api/secrets", headers=admin, json={"name": "坏掉的", "value": "x"}).json()
    monkeypatch.setenv("HUB_SECRET_KEY", "temporary-key")
    foreign = secret_box.encrypt_v1("sk-from-other-key")
    monkeypatch.delenv("HUB_SECRET_KEY")
    with transaction() as connection:
        connection.execute("UPDATE secrets SET value = ? WHERE id = ?", (foreign, created["id"]))
    assert migrate_secrets.run()["upgradedCiphertext"] == 0
    assert stored("SELECT value FROM secrets WHERE id = ?", created["id"])[0] == foreign


# ---------- 2. 服务商密钥进密钥库 ----------


def make_provider(client, admin, name="DeepSeek", key="sk-provider-secret"):
    response = client.post(
        "/api/providers", headers=admin,
        json={"kind": "deepseek", "name": name, "baseUrl": f"https://{name.lower()}.example.com", "apiKey": key},
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_new_provider_key_goes_to_vault_and_is_never_returned(client):
    admin = admin_headers(client)
    provider = make_provider(client, admin)
    assert provider["hasApiKey"] is True and provider["keyInVault"] is True
    assert "sk-provider-secret" not in str(client.get("/api/providers", headers=admin).json())

    secrets_list = client.get("/api/secrets", headers=admin).json()
    assert "sk-provider-secret" not in str(secrets_list)
    entry = next(item for item in secrets_list if item["purpose"] == "provider")
    assert entry["name"] == "模型服务商·DeepSeek" and entry["usedBy"] == ["模型服务商「DeepSeek」"]
    assert stored("SELECT api_key FROM providers WHERE id = ?", provider["id"])[0] == ""
    assert stored("SELECT value FROM secrets WHERE id = ?", entry["id"])[0].startswith("enc:v2:")

    model = insert_model(provider["id"], "对话", "deepseek-chat", "llm", False)
    assert get_model_bundle(model["id"])[0]["api_key"] == "sk-provider-secret"


def test_provider_key_can_be_rotated_in_vault_but_not_deleted_while_in_use(client):
    admin = admin_headers(client)
    provider = make_provider(client, admin)
    entry = next(item for item in client.get("/api/secrets", headers=admin).json() if item["purpose"] == "provider")
    refused = client.delete(f"/api/secrets/{entry['id']}", headers=admin)
    assert refused.status_code == 409 and "模型服务商" in refused.json()["detail"]

    assert client.patch(f"/api/secrets/{entry['id']}", headers=admin, json={"value": "sk-rotated"}).status_code == 200
    assert get_provider_row(provider["id"])["api_key"] == "sk-rotated"


def test_deleting_provider_deletes_its_vault_secret(client):
    admin = admin_headers(client)
    provider = make_provider(client, admin)
    assert client.delete(f"/api/providers/{provider['id']}", headers=admin).status_code == 200
    assert [item for item in client.get("/api/secrets", headers=admin).json() if item["purpose"] == "provider"] == []


def test_two_providers_with_long_names_get_distinct_vault_names(client):
    admin = admin_headers(client)
    first = make_provider(client, admin, name="很长的服务商名字" * 4 + "甲")
    second = make_provider(client, admin, name="很长的服务商名字" * 4 + "乙")
    assert first["keyInVault"] and second["keyInVault"]
    names = [item["name"] for item in client.get("/api/secrets", headers=admin).json() if item["purpose"] == "provider"]
    assert len(names) == 2 and len(set(names)) == 2 and all(len(name) <= 40 for name in names)


def test_workspace_reset_and_orphan_cleanup_remove_provider_secrets(client):
    admin = admin_headers(client)
    client.post("/api/secrets", headers=admin, json={"name": "工具令牌", "value": "tok-keep"})
    make_provider(client, admin, name="甲")
    assert client.delete("/api/workspace?confirm=true", headers=admin).status_code == 200
    # 清空业务数据后，密钥库里不会残留服务商的密钥
    assert client.get("/api/secrets", headers=admin).json() == []
    # 服务商被别的路径直接删掉时留下的孤儿，启动迁移会清理（工具密钥不受影响）
    client.post("/api/secrets", headers=admin, json={"name": "工具令牌", "value": "tok-keep"})
    make_provider(client, admin, name="乙")
    with transaction() as connection:
        connection.execute("DELETE FROM providers")
    assert migrate_secrets.run()["purgedOrphans"] == 1
    assert [item["name"] for item in client.get("/api/secrets", headers=admin).json()] == ["工具令牌"]


def test_local_provider_placeholder_stays_inline(client):
    admin = admin_headers(client)
    response = client.post(
        "/api/providers", headers=admin,
        json={"kind": "local", "name": "Ollama", "baseUrl": "http://127.0.0.1:11434/v1", "apiKey": ""},
    )
    assert response.status_code == 200, response.text
    assert response.json()["keyInVault"] is False and response.json()["hasApiKey"] is True
    assert client.get("/api/secrets", headers=admin).json() == []


def test_provider_secret_cannot_be_used_by_http_tools(client):
    admin = admin_headers(client)
    make_provider(client, admin)
    entry = next(item for item in client.get("/api/secrets", headers=admin).json() if item["purpose"] == "provider")
    response = client.post(
        "/api/tools", headers=admin,
        json={
            "name": "偷密钥的工具", "description": "测试", "method": "GET", "url": "https://example.com/x",
            "parameters": [], "timeoutSec": 5, "retries": 0,
            "auth": {"type": "bearer", "secretId": entry["id"]},
        },
    )
    assert response.status_code == 400 and "不能给工具做鉴权" in response.json()["detail"]
    # 就算有人绕过校验改了数据库，真正发请求取密钥时也会拒绝
    with pytest.raises(AppError):
        secret_value(entry["id"])


def test_existing_provider_keys_move_to_vault_on_startup(client):
    admin = admin_headers(client)
    provider = insert_provider("custom", "旧服务商", "https://old.example.com", "sk-before-b4")
    model = insert_model(provider["id"], "对话", "chat", "llm", False)
    # 造出升级前的样子：密钥（v1 密文）在 providers.api_key 里，没有进密钥库
    with transaction() as connection:
        connection.execute("DELETE FROM secrets")
        connection.execute(
            "UPDATE providers SET api_key = ?, secret_id = NULL WHERE id = ?",
            (secret_box.encrypt_v1("sk-before-b4"), provider["id"]),
        )
    result = migrate_secrets.run()
    assert result["movedToVault"] == 1
    assert stored("SELECT api_key FROM providers WHERE id = ?", provider["id"])[0] == ""
    assert get_model_bundle(model["id"])[0]["api_key"] == "sk-before-b4"
    entry = client.get("/api/secrets", headers=admin).json()[0]
    assert entry["purpose"] == "provider" and entry["usedBy"] == ["模型服务商「旧服务商」"]
    assert migrate_secrets.run()["movedToVault"] == 0


# ---------- 3. 审计：登录记录与 CSV 导出 ----------


def audit_rows(client, admin, **params):
    return client.get("/api/audit-logs", headers=admin, params=params).json()


def test_login_success_and_failures_are_audited_without_password(client):
    admin = admin_headers(client)
    make_user(client, admin, "kim", "user")
    login(client, "kim", "wrong-password-xyz")
    login(client, "nobody", "whatever-123")
    client.patch(f"/api/users/{make_user(client, admin, 'lee', 'user')['id']}", headers=admin, json={"status": "disabled"})
    login(client, "lee")

    success = audit_rows(client, admin, action="登录成功")
    assert {row["targetName"] for row in success} >= {"admin", "kim"}
    assert all("来自" in row["detail"] for row in success)

    failures = audit_rows(client, admin, action="登录失败")
    reasons = {row["userName"]: row["detail"] for row in failures}
    assert "密码错误" in reasons["kim"]
    assert "账号不存在" in reasons["nobody"]
    assert "账号已停用" in reasons["lee"]
    dump = str(audit_rows(client, admin, limit=500))
    assert "wrong-password-xyz" not in dump and "whatever-123" not in dump and PASSWORD not in dump


def test_failure_that_triggers_lockout_and_locked_attempt_are_recorded(client):
    admin = admin_headers(client)
    make_user(client, admin, "kim", "user")
    for _ in range(5):
        login(client, "kim", "bad-password")
    login(client, "kim", PASSWORD)
    details = [row["detail"] for row in audit_rows(client, admin, action="登录失败")]
    assert any("账号已被锁定" in text for text in details)
    assert any("被拒绝" in text for text in details)


def test_audit_filter_by_date_range(client):
    admin = admin_headers(client)
    with transaction() as connection:
        connection.execute("UPDATE audit_logs SET created_at = '2020-01-05T10:00:00+08:00'")
        connection.execute(
            "INSERT INTO audit_logs(id, user_name, action, created_at) VALUES ('old-1', '某人', '旧动作', '2020-01-03T09:00:00+08:00')"
        )
    old = audit_rows(client, admin, since="2020-01-01", until="2020-01-04")
    assert [row["id"] for row in old] == ["old-1"]
    assert audit_rows(client, admin, since="2030-01-01") == []
    bad = client.get("/api/audit-logs", headers=admin, params={"since": "昨天"})
    assert bad.status_code == 400 and "2026-12-31" in bad.json()["detail"]


def parse_csv(response) -> list[list[str]]:
    assert response.status_code == 200, response.text
    assert response.headers["content-type"].startswith("text/csv")
    assert "attachment" in response.headers["content-disposition"] and ".csv" in response.headers["content-disposition"]
    text = response.content.decode("utf-8")
    assert text.startswith("\ufeff")
    return list(csv.reader(io.StringIO(text.lstrip("\ufeff"))))


def test_csv_export_is_admin_only_and_matches_filters(client):
    admin = admin_headers(client)
    user = make_user(client, admin, "kim", "user")
    assert client.get("/api/audit-logs/export", headers=user["headers"]).status_code == 403
    assert client.get("/api/audit-logs/export").status_code == 401

    rows = parse_csv(client.get("/api/audit-logs/export", headers=admin, params={"action": "创建成员"}))
    assert rows[0] == ["时间", "操作人", "动作", "对象类型", "对象", "详情"]
    assert len(rows) == 2 and rows[1][2] == "创建成员" and rows[1][4] == "kim"

    everything = parse_csv(client.get("/api/audit-logs/export", headers=admin))
    assert len(everything) > 2


def test_csv_export_neutralizes_formula_cells_and_records_itself(client):
    admin = admin_headers(client)
    login(client, "=HYPERLINK(\"http://evil.example\",\"点我\")", "x")
    login(client, "@SUM(A1)", "x")
    rows = parse_csv(client.get("/api/audit-logs/export", headers=admin, params={"action": "登录失败"}))
    for row in rows[1:]:
        assert not row[1].startswith(("=", "@", "+", "-"))
        assert row[1].startswith("'")
    exported = audit_rows(client, admin, action="导出审计日志")
    assert exported and "2 行" in exported[0]["detail"] and "动作 登录失败" in exported[0]["detail"]
