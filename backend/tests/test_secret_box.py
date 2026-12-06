"""API 密钥加密存储的测试。"""

import pytest
from fastapi.testclient import TestClient

from app import secret_box
from app.config import data_dir
from app.db import transaction
from app.errors import AppError
from app.main import create_app
from app.migrate_enterprise import encrypt_plain_api_keys
from app.store import get_model_bundle, get_provider_row, insert_model, insert_provider

USE_ROLE_SHIM = False

from helpers import admin_headers


def test_roundtrip_and_empty_value():
    token = secret_box.encrypt("sk-abc-123")
    assert token.startswith("enc:v2:") and "sk-abc-123" not in token
    assert secret_box.decrypt(token) == "sk-abc-123"
    assert secret_box.encrypt("") == "" and secret_box.decrypt("") == ""
    # 已经加密过的不会再加密一次；没加密的旧数据原样读出
    assert secret_box.encrypt(token) == token
    assert secret_box.decrypt("plain-old-key") == "plain-old-key"


def test_same_text_encrypts_differently_each_time():
    assert secret_box.encrypt("same") != secret_box.encrypt("same")


def test_tampered_data_is_rejected():
    token = secret_box.encrypt("sk-abc-123")
    broken = token[:-4] + ("AAAA" if not token.endswith("AAAA") else "BBBB")
    with pytest.raises(AppError):
        secret_box.decrypt(broken)


def test_master_key_is_generated_and_saved_locally():
    assert not (data_dir() / "secret.key").exists()
    secret_box.encrypt("x")
    key_file = data_dir() / "secret.key"
    assert key_file.exists() and oct(key_file.stat().st_mode)[-3:] == "600"
    saved = key_file.read_text()
    secret_box.encrypt("y")
    assert key_file.read_text() == saved


def test_environment_variable_key_is_used_and_wrong_key_fails(monkeypatch):
    monkeypatch.setenv("HUB_SECRET_KEY", "my-own-master-key")
    token = secret_box.encrypt("sk-env")
    assert not (data_dir() / "secret.key").exists()
    assert secret_box.decrypt(token) == "sk-env"
    monkeypatch.setenv("HUB_SECRET_KEY", "another-key")
    with pytest.raises(AppError) as error:
        secret_box.decrypt(token)
    assert "无法解密" in error.value.message


def test_provider_key_is_stored_encrypted_and_never_returned():
    with TestClient(create_app()) as client:
        admin = admin_headers(client)
        created = client.post(
            "/api/providers",
            headers=admin,
            json={"kind": "deepseek", "name": "DS", "baseUrl": "https://api.deepseek.com", "apiKey": "sk-secret-value"},
        ).json()
        assert created["hasApiKey"] is True and "sk-secret-value" not in str(client.get("/api/providers", headers=admin).json())
        # B4：密钥放进密钥库，providers.api_key 留空，密钥库里存的是密文
        with transaction() as connection:
            assert connection.execute("SELECT api_key FROM providers").fetchone()[0] == ""
            stored = connection.execute("SELECT value FROM secrets WHERE purpose = 'provider'").fetchone()[0]
        assert stored.startswith("enc:v2:") and "sk-secret-value" not in stored
        assert get_provider_row(created["id"])["api_key"] == "sk-secret-value"
        model = insert_model(created["id"], "对话", "deepseek-chat", "llm", False)
        assert get_model_bundle(model["id"])[0]["api_key"] == "sk-secret-value"


def test_plaintext_keys_from_before_are_encrypted_on_startup():
    with TestClient(create_app()):
        provider = insert_provider("custom", "旧服务商", "https://old.example.com", "sk-old")
        # 造一条「升级前」的老数据：明文密钥直接放在 providers.api_key，没有进密钥库
        with transaction() as connection:
            connection.execute("DELETE FROM secrets")
            connection.execute(
                "UPDATE providers SET api_key = 'sk-legacy-plain', secret_id = NULL WHERE id = ?", (provider["id"],)
            )
        assert encrypt_plain_api_keys() == 1
        with transaction() as connection:
            stored = connection.execute("SELECT api_key FROM providers").fetchone()[0]
        assert stored.startswith("enc:v2:")
        assert get_provider_row(provider["id"])["api_key"] == "sk-legacy-plain"
        assert encrypt_plain_api_keys() == 0
