"""M4：工具库、密钥库、HTTP 工具执行和防内网（SSRF）。

HTTP 工具用 tool_server.py 在本机开的假业务系统来测——不是模拟函数，而是真的发请求，
所以连「白名单」「重定向到内网」这些行为都是真实验证的。
"""

import json

import pytest
from fastapi.testclient import TestClient

from app import ssrf
from app.db import transaction
from app.errors import AppError
from app.main import create_app
from app.store_tools import secret_value, tools_by_ids
from app.tool_runner import build_request, run_tool

USE_ROLE_SHIM = False

from helpers import admin_headers, make_user
from tool_server import FakeSystem


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def fake():
    with FakeSystem() as system:
        yield system


def http_tool(url: str, **extra) -> dict:
    payload = {
        "name": "查订单接口",
        "description": "按订单号查询订单状态",
        "method": "GET",
        "url": url,
        "parameters": [{"name": "order_no", "type": "string", "required": True, "description": "订单号"}],
        "timeoutSec": 5,
        "retries": 0,
    }
    payload.update(extra)
    return payload


# ---------- 防内网（SSRF）：纯函数 ----------


@pytest.mark.parametrize(
    "ip, public",
    [
        ("93.184.216.34", True),
        ("127.0.0.1", False),
        ("10.1.2.3", False),
        ("172.16.0.9", False),
        ("192.168.1.8", False),
        ("169.254.169.254", False),
        ("100.64.0.1", False),
        ("0.0.0.0", False),
        ("::1", False),
        ("fe80::1", False),
        ("fc00::1", False),
        ("::ffff:127.0.0.1", False),
        ("224.0.0.1", False),
    ],
)
def test_public_ip_rules(ip, public):
    assert ssrf.is_public_ip(ip) is public


def test_check_url_blocks_internal_targets(monkeypatch):
    table = {
        "evil.example": ["10.0.0.5"],
        "mixed.example": ["93.184.216.34", "127.0.0.1"],
        "localhost": ["127.0.0.1"],
        "ok.example": ["93.184.216.34"],
    }
    # 域名查表；IP 地址本身原样返回（和真实解析的行为一致）
    monkeypatch.setattr(ssrf, "resolve_host", lambda host, port: table.get(host, [host]))
    for url in ["http://127.0.0.1:8000/api/users", "http://localhost/x", "http://[::1]/x", "http://169.254.169.254/latest",
                "http://evil.example/a", "http://mixed.example/a"]:
        with pytest.raises(AppError) as error:
            ssrf.check_url(url)
        assert "不能访问内网或本机地址" in error.value.message, url
    assert ssrf.check_url("https://ok.example/a?b=1").ip == "93.184.216.34"


def test_check_url_rejects_bad_scheme_and_credentials(monkeypatch):
    monkeypatch.setattr(ssrf, "resolve_host", lambda host, port: ["93.184.216.34"])
    for url in ["file:///etc/passwd", "ftp://ok.example/x", "http://user:pass@ok.example/x", "gopher://ok.example"]:
        with pytest.raises(AppError):
            ssrf.check_url(url)


def test_allow_list_opens_exactly_the_listed_host_and_port(monkeypatch):
    monkeypatch.setattr(ssrf, "resolve_host", lambda host, port: ["10.0.0.5"])
    monkeypatch.setenv(ssrf.ALLOW_ENV, "erp.internal:8080")
    assert ssrf.check_url("http://erp.internal:8080/orders").ip == "10.0.0.5"
    with pytest.raises(AppError):
        ssrf.check_url("http://erp.internal:9090/orders")
    with pytest.raises(AppError):
        ssrf.check_url("http://other.internal:8080/orders")


# ---------- HTTP 工具：真的发请求 ----------


def test_http_tool_creation_blocks_localhost_unless_allow_listed(client, fake, monkeypatch):
    admin = admin_headers(client)
    blocked = client.post("/api/tools", headers=admin, json=http_tool(f"{fake.base}/orders/{{{{order_no}}}}"))
    assert blocked.status_code == 400 and "不能访问内网或本机地址" in blocked.json()["detail"]
    monkeypatch.setenv(ssrf.ALLOW_ENV, fake.allow)
    ok = client.post("/api/tools", headers=admin, json=http_tool(f"{fake.base}/orders/{{{{order_no}}}}"))
    assert ok.status_code == 200, ok.text
    assert ok.json()["kind"] == "http" and ok.json()["key"].startswith("http_")


def test_http_tool_cannot_put_parameters_in_the_host(client):
    admin = admin_headers(client)
    response = client.post("/api/tools", headers=admin, json=http_tool("http://{{order_no}}.example.com/x"))
    assert response.status_code == 400 and "域名部分不能使用参数" in response.json()["detail"]


def test_http_tool_runs_with_path_parameter_and_encrypted_secret(client, fake, monkeypatch):
    monkeypatch.setenv(ssrf.ALLOW_ENV, fake.allow)
    admin = admin_headers(client)
    secret = client.post("/api/secrets", headers=admin, json={"name": "ERP 令牌", "value": "tok-SECRET-123456", "note": "测试"}).json()
    created = client.post(
        "/api/tools",
        headers=admin,
        json=http_tool(
            f"{fake.base}/orders/{{{{order_no}}}}",
            auth={"type": "bearer", "secretId": secret["id"]},
        ),
    ).json()
    result = client.post(f"/api/tools/{created['id']}/test", headers=admin, json={"args": {"order_no": "SO 1/2"}})
    assert result.status_code == 200, result.text
    body = result.json()
    assert body["ok"] is True and "已发货" in body["output"] and body["durationMs"] >= 0
    request = fake.requests[-1]
    # 路径参数被 URL 编码，防止「SO 1/2」变成另一个路径；密钥放进了 Authorization 头
    assert request["path"] == "/orders/SO%201%2F2"
    assert request["headers"]["Authorization"] == "Bearer tok-SECRET-123456"
    # 密钥的值：库里是密文，接口里没有明文
    with transaction() as connection:
        stored = connection.execute("SELECT value FROM secrets").fetchone()["value"]
    assert stored.startswith("enc:v1:") and "SECRET" not in stored
    assert secret_value(secret["id"]) == "tok-SECRET-123456"
    for response in (client.get("/api/secrets", headers=admin), client.get("/api/tools", headers=admin),
                     client.get(f"/api/tools/{created['id']}", headers=admin)):
        assert "tok-SECRET" not in response.text
    listed = client.get("/api/tools", headers=admin).json()
    mine = next(item for item in listed if item["id"] == created["id"])
    assert mine["config"]["secretName"] == "ERP 令牌"


def test_secret_echoed_by_remote_is_masked_in_output(client, fake, monkeypatch):
    monkeypatch.setenv(ssrf.ALLOW_ENV, fake.allow)
    admin = admin_headers(client)
    secret = client.post("/api/secrets", headers=admin, json={"name": "回显令牌", "value": "tok-ECHO-9999"}).json()
    created = client.post(
        "/api/tools", headers=admin,
        json=http_tool(f"{fake.base}/echo-secret", parameters=[], auth={"type": "bearer", "secretId": secret["id"]}),
    ).json()
    result = client.post(f"/api/tools/{created['id']}/test", headers=admin, json={"args": {}}).json()
    assert result["ok"] is True
    assert "tok-ECHO-9999" not in result["output"] and "***" in result["output"]


def test_custom_header_secret_and_post_body_template(client, fake, monkeypatch):
    monkeypatch.setenv(ssrf.ALLOW_ENV, fake.allow)
    admin = admin_headers(client)
    secret = client.post("/api/secrets", headers=admin, json={"name": "Key", "value": "k-1"}).json()
    created = client.post(
        "/api/tools", headers=admin,
        json={
            "name": "建工单接口", "description": "创建工单", "method": "POST", "url": f"{fake.base}/tickets",
            "body": '{"order": "{{order_no}}", "level": "{{level}}", "note": "客户说：{{note}}"}',
            "auth": {"type": "header", "headerName": "X-Api-Key", "secretId": secret["id"]},
            "parameters": [
                {"name": "order_no", "type": "string", "required": True},
                {"name": "level", "type": "integer", "required": True},
                {"name": "note", "type": "string"},
            ],
        },
    ).json()
    assert created["sideEffect"] is True
    result = client.post(f"/api/tools/{created['id']}/test", headers=admin,
                         json={"args": {"order_no": "A1", "level": "3", "note": '他说"急"'}}).json()
    assert result["ok"] is True, result
    request = fake.requests[-1]
    assert request["method"] == "POST" and request["headers"]["X-Api-Key"] == "k-1"
    sent = json.loads(request["body"])
    # "{{level}}" 整个是占位符 → 保留整数类型；嵌在文字里的引号被正确转义
    assert sent == {"order": "A1", "level": 3, "note": '客户说：他说"急"'}


def test_get_extra_arguments_become_query_string():
    config = {"method": "GET", "url": "https://api.example.com/search", "headers": [], "body": ""}
    method, url, _headers, body = build_request(config, {"q": "年假 天数", "page": 2})
    assert method == "GET" and body is None
    assert url == "https://api.example.com/search?q=%E5%B9%B4%E5%81%87%20%E5%A4%A9%E6%95%B0&page=2"


def test_failures_are_results_not_crashes(client, fake, monkeypatch):
    monkeypatch.setenv(ssrf.ALLOW_ENV, fake.allow)
    admin = admin_headers(client)
    tool = client.post("/api/tools", headers=admin, json=http_tool(f"{fake.base}/boom", parameters=[])).json()
    failed = client.post(f"/api/tools/{tool['id']}/test", headers=admin, json={"args": {}}).json()
    assert failed["ok"] is False and "HTTP 500" in failed["error"]
    slow = client.post("/api/tools", headers=admin, json=http_tool(f"{fake.base}/slow", name="慢接口", parameters=[], timeoutSec=1)).json()
    timeout = client.post(f"/api/tools/{slow['id']}/test", headers=admin, json={"args": {}}).json()
    assert timeout["ok"] is False and "超时" in timeout["error"]
    big = client.post("/api/tools", headers=admin, json=http_tool(f"{fake.base}/big", name="大响应", parameters=[])).json()
    long_output = client.post(f"/api/tools/{big['id']}/test", headers=admin, json={"args": {}}).json()["output"]
    assert len(long_output) < 3100 and "已截断" in long_output


def test_missing_required_parameter_is_reported_back(client, fake, monkeypatch):
    monkeypatch.setenv(ssrf.ALLOW_ENV, fake.allow)
    admin = admin_headers(client)
    tool = client.post("/api/tools", headers=admin, json=http_tool(f"{fake.base}/orders/{{{{order_no}}}}")).json()
    result = client.post(f"/api/tools/{tool['id']}/test", headers=admin, json={"args": {}}).json()
    assert result["ok"] is False and "缺少必填参数 order_no" in result["error"]
    assert fake.requests == []


def test_redirect_to_internal_address_is_blocked(client, fake, monkeypatch):
    monkeypatch.setenv(ssrf.ALLOW_ENV, fake.allow)
    admin = admin_headers(client)
    tool = client.post("/api/tools", headers=admin, json=http_tool(f"{fake.base}/redirect-internal", parameters=[])).json()
    result = client.post(f"/api/tools/{tool['id']}/test", headers=admin, json={"args": {}}).json()
    assert result["ok"] is False and "不能访问内网或本机地址" in result["error"]


def test_dns_rebinding_is_pinned_to_checked_ip(client, fake, monkeypatch):
    # 域名解析到公网 → 检查通过后，请求必须连「检查过的 IP」，而不是再解析一次
    seen: list[str] = []

    def resolve(host, port):
        seen.append(host)
        return ["127.0.0.1"] if len(seen) > 1 else ["93.184.216.34"]

    monkeypatch.setattr(ssrf, "resolve_host", resolve)
    target = ssrf.check_url(f"http://rebind.example:{fake.port}/x")
    url, _ext = ssrf._pinned(target)
    assert url.startswith("http://93.184.216.34:")
    assert len(seen) == 1


# ---------- 权限 ----------


def test_only_editors_can_see_tools_and_secrets(client):
    admin = admin_headers(client)
    users = {role: make_user(client, admin, f"u-{role}", role) for role in ("developer", "manager", "user")}
    for role in ("manager", "user"):
        assert client.get("/api/tools", headers=users[role]["headers"]).status_code == 403
        assert client.get("/api/secrets", headers=users[role]["headers"]).status_code == 403
        assert client.post("/api/tools", headers=users[role]["headers"], json=http_tool("https://x.example.com")).status_code == 403
    assert client.get("/api/tools", headers=users["developer"]["headers"]).status_code == 200
    assert client.get("/api/secrets", headers=users["developer"]["headers"]).status_code == 200
    # 开发者能用密钥，但不能新增、换值、删除
    dev = users["developer"]["headers"]
    assert client.post("/api/secrets", headers=dev, json={"name": "x", "value": "y"}).status_code == 403
    created = client.post("/api/secrets", headers=admin, json={"name": "共用令牌", "value": "v-1"}).json()
    assert client.patch(f"/api/secrets/{created['id']}", headers=dev, json={"value": "v-2"}).status_code == 403
    assert client.delete(f"/api/secrets/{created['id']}", headers=dev).status_code == 403


def test_developer_can_only_change_own_tools(client, monkeypatch):
    monkeypatch.setenv(ssrf.ALLOW_ENV, "api.example.com:443")
    monkeypatch.setattr(ssrf, "resolve_host", lambda host, port: ["93.184.216.34"])
    admin = admin_headers(client)
    first = make_user(client, admin, "dev-a", "developer")["headers"]
    second = make_user(client, admin, "dev-b", "developer")["headers"]
    tool = client.post("/api/tools", headers=first, json=http_tool("https://api.example.com/orders/{{order_no}}")).json()
    assert client.put(f"/api/tools/{tool['id']}", headers=second, json=http_tool("https://api.example.com/x")).status_code == 403
    assert client.delete(f"/api/tools/{tool['id']}", headers=second).status_code == 403
    assert client.put(f"/api/tools/{tool['id']}", headers=first, json=http_tool("https://api.example.com/y/{{order_no}}")).status_code == 200
    assert client.delete(f"/api/tools/{tool['id']}", headers=admin).status_code == 200


def test_builtin_tools_exist_and_are_protected(client):
    admin = admin_headers(client)
    tools = client.get("/api/tools", headers=admin).json()
    builtin = {item["key"]: item for item in tools if item["builtin"]}
    assert {"order_query", "customer_lookup", "ticket_create"} <= set(builtin)
    assert builtin["ticket_create"]["sideEffect"] is True and builtin["order_query"]["sideEffect"] is False
    assert client.delete(f"/api/tools/{builtin['order_query']['id']}", headers=admin).status_code == 409
    off = client.patch(f"/api/tools/{builtin['order_query']['id']}/enabled", headers=admin, json={"enabled": False})
    assert off.status_code == 200 and off.json()["enabled"] is False
    disabled_test = client.post(f"/api/tools/{builtin['order_query']['id']}/test", headers=admin, json={"args": {"order_no": "SO20261001"}})
    assert disabled_test.status_code == 409
    dev = make_user(client, admin, "dev-x", "developer")["headers"]
    assert client.patch(f"/api/tools/{builtin['order_query']['id']}/enabled", headers=dev, json={"enabled": True}).status_code == 403


def test_builtin_demo_tools_work_on_local_mock_data(client):
    admin = admin_headers(client)
    builtin = {item["key"]: item for item in client.get("/api/tools", headers=admin).json() if item["builtin"]}
    order = client.post(f"/api/tools/{builtin['order_query']['id']}/test", headers=admin, json={"args": {"order_no": "so20261001"}}).json()
    assert order["ok"] and "顺丰速运" in order["output"] and "已发货" in order["summary"]
    unknown = client.post(f"/api/tools/{builtin['order_query']['id']}/test", headers=admin, json={"args": {"order_no": "NOPE"}}).json()
    assert unknown["ok"] is False and "没有找到订单" in unknown["error"]
    customer = client.post(f"/api/tools/{builtin['customer_lookup']['id']}/test", headers=admin, json={"args": {"phone": "13800000001"}}).json()
    assert customer["ok"] and "张三" in customer["output"]
    ticket = client.post(
        f"/api/tools/{builtin['ticket_create']['id']}/test", headers=admin,
        json={"args": {"order_no": "SO20261001", "issue_type": "物流延迟", "description": "超过预计时间"}},
    ).json()
    assert ticket["ok"] and "TK" in ticket["output"]
    bad_enum = client.post(
        f"/api/tools/{builtin['ticket_create']['id']}/test", headers=admin,
        json={"args": {"order_no": "SO20261001", "issue_type": "乱写", "description": "x"}},
    ).json()
    assert bad_enum["ok"] is False and "只能是" in bad_enum["error"]


def test_tool_call_log_has_no_arguments_or_results(client):
    admin = admin_headers(client)
    builtin = next(item for item in client.get("/api/tools", headers=admin).json() if item["key"] == "order_query")
    client.post(f"/api/tools/{builtin['id']}/test", headers=admin, json={"args": {"order_no": "SO20261001"}})
    with transaction() as connection:
        row = connection.execute("SELECT * FROM tool_calls").fetchone()
    assert row["ok"] == 1 and row["source"] == "test"
    assert "SO20261001" not in json.dumps(dict(row), ensure_ascii=False)


def test_secret_lifecycle_and_in_use_protection(client, monkeypatch):
    monkeypatch.setenv(ssrf.ALLOW_ENV, "api.example.com:443")
    monkeypatch.setattr(ssrf, "resolve_host", lambda host, port: ["93.184.216.34"])
    admin = admin_headers(client)
    secret = client.post("/api/secrets", headers=admin, json={"name": "订单系统", "value": "v1"}).json()
    assert "value" not in secret and secret["usedBy"] == []
    assert client.post("/api/secrets", headers=admin, json={"name": "订单系统", "value": "v1"}).status_code == 409
    assert client.post("/api/secrets", headers=admin, json={"name": "空的", "value": "  "}).status_code == 400
    tool = client.post(
        "/api/tools", headers=admin,
        json=http_tool("https://api.example.com/o/{{order_no}}", auth={"type": "bearer", "secretId": secret["id"]}),
    ).json()
    blocked = client.delete(f"/api/secrets/{secret['id']}", headers=admin)
    assert blocked.status_code == 409 and "查订单接口" in blocked.json()["detail"]
    rotated = client.patch(f"/api/secrets/{secret['id']}", headers=admin, json={"value": "v2"}).json()
    assert secret_value(secret["id"]) == "v2" and rotated["usedBy"] == ["查订单接口"]
    client.delete(f"/api/tools/{tool['id']}", headers=admin)
    assert client.delete(f"/api/secrets/{secret['id']}", headers=admin).status_code == 200
    actions = [item["action"] for item in client.get("/api/audit-logs", headers=admin).json()]
    assert {"新增密钥", "更新密钥", "删除密钥", "创建工具", "删除工具"} <= set(actions)
    log_text = json.dumps(client.get("/api/audit-logs", headers=admin).json(), ensure_ascii=False)
    assert '"v1"' not in log_text and '"v2"' not in log_text


def test_auth_secret_must_exist(client, monkeypatch):
    monkeypatch.setattr(ssrf, "resolve_host", lambda host, port: ["93.184.216.34"])
    admin = admin_headers(client)
    response = client.post("/api/tools", headers=admin, json=http_tool("https://api.example.com/x", auth={"type": "bearer", "secretId": "nope"}))
    assert response.status_code == 400 and "密钥" in response.json()["detail"]


def test_openapi_preview_builds_tool_drafts(client):
    admin = admin_headers(client)
    spec = {
        "openapi": "3.0.0",
        "servers": [{"url": "https://erp.example.com/v1"}],
        "paths": {
            "/orders/{order_no}": {"get": {"summary": "查询订单", "operationId": "getOrder",
                "parameters": [{"name": "order_no", "in": "path", "required": True, "schema": {"type": "string"}}]}},
            "/tickets": {"post": {"summary": "创建工单", "operationId": "createTicket",
                "requestBody": {"content": {"application/json": {"schema": {"type": "object", "required": ["order_no"],
                    "properties": {"order_no": {"type": "string"}, "level": {"type": "integer"}}}}}}}},
        },
    }
    drafts = client.post("/api/tools/openapi/preview", headers=admin, json={"spec": spec}).json()
    assert [item["key"] for item in drafts] == ["getorder", "createticket"]
    assert drafts[0]["url"] == "https://erp.example.com/v1/orders/{{order_no}}" and drafts[0]["sideEffect"] is False
    assert drafts[1]["method"] == "POST" and drafts[1]["sideEffect"] is True
    assert json.loads(drafts[1]["body"].replace("{{order_no}}", "x").replace("{{level}}", "1")) == {"order_no": "x", "level": "1"}
    assert client.post("/api/tools/openapi/preview", headers=admin, json={"spec": {"swagger": "2.0"}}).status_code == 400


def test_run_tool_never_raises_even_for_unknown_system_tool(client):
    tool = {"id": "x", "kind": "system", "config": {"systemKey": "gone"}, "name": "不存在", "key": "gone"}
    result = run_tool(tool, {}, app_id=None, user_id=None, actor="t")
    assert result.ok is False
