"""原生应用 DSL、自动排版、资源解析、安全打包、并发导入与路径断言的后端测试。"""

from __future__ import annotations

import base64
import io
import zipfile

from fastapi.testclient import TestClient

from app.dsl_layout import auto_layout_flow
from app.dsl_package import build_package_bytes, read_package_bytes
from app.dsl_schema import parse_dsl_yaml
from app.eval_scoring import CaseRun, check_rules
from app.main import create_app


def _login(client: TestClient, username: str, password: str) -> None:
    resp = client.post("/api/auth/login", json={"account": username, "password": password})
    assert resp.status_code == 200, resp.text


SIMPLE_CHATFLOW_YAML = """
formatVersion: zhishu.app/v1
app:
  name: 测试分流对话流
  type: chatflow
  description: 用于单元测试的分支流程
  scene: service
draft:
  flow:
    schemaVersion: 1
    nodes:
      - id: start
        type: start
        title: 开始
        config:
          fields: []
          allowUpload: false
      - id: branch_1
        type: branch
        title: 分流
        config:
          conditions:
            - id: refund
              label: 退款
              match: all
              rules:
                - left: "{{开始.用户问题}}"
                  op: contains
                  right: 退款
      - id: r_refund
        type: reply
        title: 售后回复
        config:
          content: "进入售后"
      - id: r_else
        type: reply
        title: 其他回复
        config:
          content: "进入其他"
      - id: end
        type: end
        title: 结束
        config: {}
    edges:
      - id: e1
        source: start
        sourceHandle: out
        target: branch_1
      - id: e2
        source: branch_1
        sourceHandle: refund
        target: r_refund
      - id: e3
        source: branch_1
        sourceHandle: else
        target: r_else
      - id: e4
        source: r_refund
        sourceHandle: out
        target: end
      - id: e5
        source: r_else
        sourceHandle: out
        target: end
    settings:
      variables: []
"""


def test_strict_yaml_rejects_duplicate_keys_unknown_version_and_extra_fields():
    dup_yaml = """
formatVersion: zhishu.app/v1
app:
  name: 重复键
  name: 重复键2
  type: chatflow
draft: {}
"""
    _, _, diags = parse_dsl_yaml(dup_yaml)
    assert any(d["code"] == "duplicate_key" and d["path"] == "app.name" for d in diags)

    bad_ver = """
formatVersion: dify.dsl/v9
app:
  name: 第三方格式
  type: chatflow
draft: {}
"""
    _, _, diags = parse_dsl_yaml(bad_ver)
    assert any("formatVersion" in d["path"] for d in diags)

    extra_field = """
formatVersion: zhishu.app/v1
app:
  name: 多余字段
  type: chatflow
  unknownKey: 123
draft: {}
"""
    _, _, diags = parse_dsl_yaml(extra_field)
    assert any("app.unknownKey" in d["path"] for d in diags)


def test_auto_layout_arranges_missing_positions_and_preserves_manual_ones():
    doc, missing, diags = parse_dsl_yaml(SIMPLE_CHATFLOW_YAML)
    assert not diags
    assert len(missing) == 5

    # 给 start 手工设定坐标，其余省略
    flow = doc["draft"]["flow"]
    flow["nodes"][0]["position"] = {"x": 123.0, "y": 456.0}
    missing.remove("start")

    laid, applied, laid_ids = auto_layout_flow(flow, missing)
    assert applied is True
    assert "start" not in laid_ids
    by_id = {n["id"]: n["position"] for n in laid["nodes"]}
    assert by_id["start"] == {"x": 123.0, "y": 456.0}
    # 其余节点已被排列且不重叠
    assert by_id["branch_1"]["x"] > 0
    assert by_id["r_refund"]["y"] != by_id["r_else"]["y"]


def test_zip_package_security_blocks_traversal_symlink_and_unreferenced_assets():
    # 1. 路径穿越
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("app.yaml", SIMPLE_CHATFLOW_YAML)
        zf.writestr("../escape.txt", "boom")
    _, _, diags = read_package_bytes(buf.getvalue())
    assert any(d["code"] == "package.unsafe_path" for d in diags)

    # 2. 符号链接
    buf2 = io.BytesIO()
    with zipfile.ZipFile(buf2, "w") as zf:
        zf.writestr("app.yaml", SIMPLE_CHATFLOW_YAML)
        zi = zipfile.ZipInfo("assets/link.txt")
        zi.external_attr = (0o120777 << 16)
        zf.writestr(zi, "/etc/passwd")
    _, _, diags2 = read_package_bytes(buf2.getvalue())
    assert any(d["code"] == "package.symlink_forbidden" for d in diags2)

    # 3. 未引用的多余附件
    raw_zip = build_package_bytes(SIMPLE_CHATFLOW_YAML, {"assets/stray.txt": b"unused"})
    _, _, diags3 = read_package_bytes(raw_zip)
    assert any(d["code"] == "package.unreferenced_asset" for d in diags3)


def test_dsl_api_schema_resources_import_concurrency_and_export(monkeypatch):
    monkeypatch.setenv("HUB_ADMIN_PASSWORD", "test-pass-123")
    with TestClient(create_app()) as client:
        _login(client, "admin", "test-pass-123")

        # 1. Schema 与动态节点出口查询
        schema = client.get("/api/dsl/schema")
        assert schema.status_code == 200
        sdata = schema.json()
        assert sdata["formatVersion"] == "zhishu.app/v1"
        assert sdata["supportedAppTypes"] == ["chatflow", "workflow"]
        assert any(n["type"] == "branch" for n in sdata["nodes"])

        inspected = client.post(
            "/api/dsl/node-inspect",
            json={
                "type": "branch",
                "config": {"conditions": [{"id": "refund", "label": "退款", "match": "all", "rules": []}]},
            },
        )
        assert inspected.status_code == 200
        assert inspected.json()["handles"] == ["refund", "else"]

        # 2. 敏感明文拦截（HTTP Authorization 头）
        secret_yaml = """
formatVersion: zhishu.app/v1
app:
  name: 含明文密钥流程
  type: workflow
draft:
  flow:
    schemaVersion: 1
    nodes:
      - id: start
        type: start
        title: 开始
        config: {}
      - id: http_1
        type: http
        title: 请求外部
        config:
          method: GET
          url: https://example.com/api
          headers: "Authorization: Bearer sk-live-secret-token-1234567890"
      - id: end
        type: end
        title: 结束
        config: {}
    edges:
      - id: e1
        source: start
        sourceHandle: out
        target: http_1
      - id: e2
        source: http_1
        sourceHandle: out
        target: end
    settings:
      variables: []
"""
        val_secret = client.post("/api/dsl/validate", json={"yaml": secret_yaml})
        assert val_secret.status_code == 200
        assert val_secret.json()["ok"] is False
        assert any(d["code"] == "security.plaintext_secret" for d in val_secret.json()["diagnostics"])

        # 3. 缺失资源不得误绑定，导入失败不留残缺应用
        before_count = len(client.get("/api/apps").json())
        missing_res_yaml = """
formatVersion: zhishu.app/v1
app:
  name: 缺失知识库测试
  type: chatflow
resources:
  knowledgeBases:
    missing_kb:
      name: 不存在的知识库XYZ
draft:
  flow:
    schemaVersion: 1
    nodes:
      - id: start
        type: start
        title: 开始
        config: {}
      - id: kb_1
        type: knowledge
        title: 检索
        config:
          knowledgeBaseIds: ["@missing_kb"]
          query: "{{开始.用户问题}}"
      - id: end
        type: end
        title: 结束
        config: {}
    edges:
      - id: e1
        source: start
        sourceHandle: out
        target: kb_1
      - id: e2
        source: kb_1
        sourceHandle: out
        target: end
    settings:
      variables: []
"""
        imp_missing = client.post("/api/dsl/import", json={"yaml": missing_res_yaml})
        assert imp_missing.status_code == 422
        assert imp_missing.json()["ok"] is False
        assert any(d["code"] == "resource.missing" for d in imp_missing.json()["diagnostics"])
        assert len(client.get("/api/apps").json()) == before_count

        # 4. 正常导入新建未发布草稿 + 导出 YAML/ZIP + 乐观并发控制
        prev = client.post("/api/dsl/preview", json={"yaml": SIMPLE_CHATFLOW_YAML})
        assert prev.status_code == 200
        assert prev.json()["ok"] is True
        assert prev.json()["layout"]["applied"] is True

        imp = client.post("/api/dsl/import", json={"yaml": SIMPLE_CHATFLOW_YAML})
        assert imp.status_code == 200
        imp_data = imp.json()
        assert imp_data["ok"] is True
        app_id = imp_data["app"]["id"]
        fp1 = imp_data["draftFingerprint"]
        assert imp_data["app"]["status"] == "draft"

        # 更新时未提供指纹 -> 409
        no_fp = client.post("/api/dsl/import", json={"yaml": SIMPLE_CHATFLOW_YAML, "targetAppId": app_id})
        assert no_fp.status_code == 409

        # 更新时提供错误指纹 -> 409 且原草稿不被覆盖
        bad_fp = client.post(
            "/api/dsl/import",
            json={
                "yaml": SIMPLE_CHATFLOW_YAML.replace("测试分流对话流", "不应覆盖的名字"),
                "targetAppId": app_id,
                "expectedFingerprint": "0" * 64,
            },
        )
        assert bad_fp.status_code == 409
        assert client.get(f"/api/apps/{app_id}").json()["name"] == "测试分流对话流"

        # 正确指纹更新成功
        ok_upd = client.post(
            "/api/dsl/import",
            json={
                "yaml": SIMPLE_CHATFLOW_YAML.replace("测试分流对话流", "已更新对话流"),
                "targetAppId": app_id,
                "expectedFingerprint": fp1,
            },
        )
        assert ok_upd.status_code == 200
        assert ok_upd.json()["app"]["name"] == "已更新对话流"

        # 导出 YAML 与 ZIP 并重新预览通过
        exp_yaml = client.get(f"/api/apps/{app_id}/export", params={"format": "yaml"})
        assert exp_yaml.status_code == 200
        assert "formatVersion: zhishu.app/v1" in exp_yaml.text

        exp_zip = client.get(f"/api/apps/{app_id}/export", params={"format": "zip"})
        assert exp_zip.status_code == 200
        zip_prev = client.post(
            "/api/dsl/preview",
            json={"packageBase64": base64.b64encode(exp_zip.content).decode("ascii")},
        )
        assert zip_prev.status_code == 200
        assert zip_prev.json()["ok"] is True


def test_eval_scoring_path_assertions():
    run = CaseRun(
        answer="【售后退款指引】已进入售后通道",
        visited_nodes=["start", "route_intent", "reply_aftersales", "end"],
        branch_decisions={"route_intent": "refund"},
    )
    ok_checks = check_rules(
        [
            {"type": "must_visit", "value": "reply_aftersales"},
            {"type": "forbid_visit", "value": "reply_logistics"},
            {"type": "visit_order", "value": "start,route_intent,reply_aftersales,end"},
            {"type": "branch_taken", "value": "route_intent=refund"},
        ],
        run,
    )
    assert all(c["passed"] for c in ok_checks)

    bad_checks = check_rules(
        [
            {"type": "must_visit", "value": "reply_logistics"},
            {"type": "forbid_visit", "value": "reply_aftersales"},
            {"type": "branch_taken", "value": "route_intent=logistics"},
        ],
        run,
    )
    assert all(not c["passed"] for c in bad_checks)


def test_resource_ambiguity_permission_and_unpublished_subapp(monkeypatch):
    monkeypatch.setenv("HUB_ADMIN_PASSWORD", "test-pass-123")
    with TestClient(create_app()) as client:
        _login(client, "admin", "test-pass-123")

        # 建两个同名已发布子应用 -> 触发重名歧义
        s1 = client.post("/api/dsl/import", json={"yaml": SIMPLE_CHATFLOW_YAML.replace("测试分流对话流", "同名子应用")}).json()["app"]
        s2 = client.post("/api/dsl/import", json={"yaml": SIMPLE_CHATFLOW_YAML.replace("测试分流对话流", "同名子应用")}).json()["app"]
        assert client.post(f"/api/apps/{s1['id']}/publish", json={"note": "v1"}).status_code == 200
        assert client.post(f"/api/apps/{s2['id']}/publish", json={"note": "v1"}).status_code == 200
        amb_sub_yaml = """
formatVersion: zhishu.app/v1
app:
  name: 重名子应用测试
  type: chatflow
resources:
  subapps:
    child:
      name: 同名子应用
draft:
  flow:
    schemaVersion: 1
    nodes:
      - id: start
        type: start
        title: 开始
        config: {}
      - id: sub_1
        type: subapp
        title: 子应用
        config:
          appId: "@child"
          question: "{{开始.用户问题}}"
      - id: end
        type: end
        title: 结束
        config: {}
    edges:
      - id: e1
        source: start
        sourceHandle: out
        target: sub_1
      - id: e2
        source: sub_1
        sourceHandle: out
        target: end
    settings:
      variables: []
"""
        prev = client.post("/api/dsl/preview", json={"yaml": amb_sub_yaml}).json()
        assert prev["ok"] is False
        assert any(d["code"] == "resource.ambiguous" for d in prev["diagnostics"])

        # 显式绑定后通过
        prev_ok = client.post(
            "/api/dsl/preview",
            json={"yaml": amb_sub_yaml, "bindings": {"subapps": {"child": s1["id"]}}},
        ).json()
        assert prev_ok["ok"] is True

        # 未发布子应用被拒绝
        draft_child = client.post("/api/apps", json={"name": "草稿子应用", "type": "chatflow"}).json()
        sub_yaml = f"""
formatVersion: zhishu.app/v1
app:
  name: 调用草稿子应用
  type: chatflow
resources:
  subapps:
    child:
      id: "{draft_child['id']}"
      name: 草稿子应用
draft:
  flow:
    schemaVersion: 1
    nodes:
      - id: start
        type: start
        title: 开始
        config: {{}}
      - id: sub_1
        type: subapp
        title: 子应用
        config:
          appId: "@child"
          question: "{{{{开始.用户问题}}}}"
      - id: end
        type: end
        title: 结束
        config: {{}}
    edges:
      - id: e1
        source: start
        sourceHandle: out
        target: sub_1
      - id: e2
        source: sub_1
        sourceHandle: out
        target: end
    settings:
      variables: []
"""
        sub_prev = client.post("/api/dsl/preview", json={"yaml": sub_yaml}).json()
        assert sub_prev["ok"] is False
        assert any(d["code"] == "resource.type_mismatch" for d in sub_prev["diagnostics"])

        # 创建一个仅管理员可见的知识库 + 一个无权限开发者账号
        priv_kb = client.post("/api/knowledge-bases", json={"name": "机密财务库"}).json()
        mem_resp = client.put(f"/api/knowledge-bases/{priv_kb['id']}/members", json={"members": []})
        assert mem_resp.status_code == 200, mem_resp.text
        dev_resp = client.post(
            "/api/users",
            json={"account": "dev_test", "name": "开发者", "password": "dev-password-123", "role": "developer"},
        )
        assert dev_resp.status_code == 200, dev_resp.text

        with TestClient(create_app()) as dev_client:
            _login(dev_client, "dev_test", "dev-password-123")
            priv_yaml = """
formatVersion: zhishu.app/v1
app:
  name: 无权知识库测试
  type: chatflow
resources:
  knowledgeBases:
    policy:
      name: 机密财务库
draft:
  flow:
    schemaVersion: 1
    nodes:
      - id: start
        type: start
        title: 开始
        config: {}
      - id: kb_1
        type: knowledge
        title: 检索
        config:
          knowledgeBaseIds: ["@policy"]
          query: "{{开始.用户问题}}"
      - id: end
        type: end
        title: 结束
        config: {}
    edges:
      - id: e1
        source: start
        sourceHandle: out
        target: kb_1
      - id: e2
        source: kb_1
        sourceHandle: out
        target: end
    settings:
      variables: []
"""
            dev_prev = dev_client.post("/api/dsl/preview", json={"yaml": priv_yaml}).json()
            assert dev_prev["ok"] is False
            assert any(d["code"] == "resource.forbidden" for d in dev_prev["diagnostics"])
