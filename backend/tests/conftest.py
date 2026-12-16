import pytest
from starlette.testclient import TestClient

from app.config import data_dir

TEST_PASSWORD = "test-pass-123"
# 旧测试用 {"X-Role": "..."} 表示「以某个角色身份请求」。登录替换了 X-Role 之后，
# 这里把它翻译成真实登录：用对应角色的测试账号登录，换成 Authorization 令牌再发请求。
# 这只是测试辅助，应用本身已经不认 X-Role 了（test_auth.py 里有专门的测试）。
ROLE_ACCOUNTS = {"admin": "admin", "developer": "t-developer", "manager": "t-manager", "user": "t-user"}


@pytest.fixture(autouse=True)
def isolate_data(tmp_path, monkeypatch):
    monkeypatch.setenv("KNOWLEDGE_HUB_DATA", str(tmp_path))
    assert data_dir() == tmp_path
    # 旧测试大量直接用 admin/admin123 登录；「首次必须改密码」默认关掉，专门的测试（test_password_change.py）再打开。
    monkeypatch.setenv("HUB_FORCE_PASSWORD_CHANGE", "0")
    # 测试里不起「过期扫描」后台线程（测试直接调用 run_expiry.sweep）。
    monkeypatch.setenv("HUB_SWEEP_SECONDS", "0")
    # 测试里不起定时触发的后台线程（测试直接调用 fire_due）。
    monkeypatch.setenv("HUB_SCHEDULE_SECONDS", "0")


@pytest.fixture(autouse=True)
def reset_process_state():
    # 限流计数和向量缓存都存在进程内存里，每个测试开始前清空，免得互相影响。
    from app import rate_limit, vector_cache

    rate_limit.reset()
    vector_cache.clear()
    yield


@pytest.fixture(autouse=True)
def role_header_login(monkeypatch, request):
    # 测试文件里写 USE_ROLE_SHIM = False 就不做翻译，完全走真实登录（M3 的新测试都是这样）。
    if getattr(request.module, "USE_ROLE_SHIM", True) is False:
        return
    original = TestClient.request
    tokens: dict[tuple[int, str], str] = {}

    def login(client, account: str, password: str) -> str:
        response = original(client, "POST", "/api/auth/login", json={"account": account, "password": password})
        assert response.status_code == 200, response.text
        client.cookies.clear()
        return response.json()["token"]

    def token_for(client, role: str) -> str:
        key = (id(client), role)
        if key not in tokens:
            if role == "admin":
                tokens[key] = login(client, "admin", "admin123")
            else:
                admin = token_for(client, "admin")
                original(
                    client,
                    "POST",
                    "/api/users",
                    headers={"Authorization": f"Bearer {admin}"},
                    json={"account": ROLE_ACCOUNTS[role], "name": f"测试{role}", "password": TEST_PASSWORD, "role": role},
                )
                tokens[key] = login(client, ROLE_ACCOUNTS[role], TEST_PASSWORD)
        return tokens[key]

    def request(self, method, url, **kwargs):
        headers = kwargs.get("headers")
        if headers and "X-Role" in headers and headers["X-Role"] in ROLE_ACCOUNTS:
            role = headers["X-Role"]
            headers = {key: value for key, value in headers.items() if key != "X-Role"}
            headers["Authorization"] = f"Bearer {token_for(self, role)}"
            kwargs["headers"] = headers
        return original(self, method, url, **kwargs)

    monkeypatch.setattr(TestClient, "request", request)
