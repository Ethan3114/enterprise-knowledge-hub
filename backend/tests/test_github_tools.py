"""GitHub 溯源工具体系与资料清洗原子工具测试：清单预检、注册、防篡改、同步与零代码工作流串联执行。"""

from __future__ import annotations

import json
import zipfile
from io import BytesIO

import httpx
import pymupdf
import pytest
from fastapi.testclient import TestClient

from app import github_tools
from app.main import create_app

from helpers import admin_headers, make_department, make_user, read_events


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def actors(client):
    admin = admin_headers(client)
    dept = make_department(client, admin, "数据平台部")
    dev = make_user(client, admin, "tooldev", "developer", dept["id"])["headers"]
    outsider = make_user(client, admin, "outsider", "user", dept["id"])["headers"]
    return {"admin": admin, "dev": dev, "outsider": outsider}


def _make_watermarked_pdf(pages: int = 3) -> bytes:
    doc = pymupdf.open()
    for i in range(pages):
        page = doc.new_page()
        page.insert_text((72, 100), f"Main Body Page {i + 1}")
        # 插入 45° 斜向水印
        page.insert_text((180, 400), "INTERNAL WATERMARK", morph=(pymupdf.Point(180, 400), pymupdf.Matrix(45)))
    data = doc.tobytes()
    doc.close()
    return data


def test_github_catalog_and_remote_fetch():
    catalog = github_tools.list_local_catalog()
    keys = {item["key"] for item in catalog}
    assert {
        "pdf_strip_watermark",
        "pdf_split",
        "mineru_parse_pdf",
        "markdown_merge_assets",
        "markdown_table_normalize",
    }.issubset(keys)

    # 模拟 GitHub API 远程拉取并锁定 commit SHA
    manifest_yaml = (github_tools.REPO_ROOT / "tools/pdf_strip_watermark/tool.yaml").read_text(encoding="utf-8")
    run_py = (github_tools.REPO_ROOT / "tools/pdf_strip_watermark/run.py").read_text(encoding="utf-8")
    fake_sha = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678"

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if url.endswith("/commits/v1.0.0"):
            return httpx.Response(200, json={"sha": fake_sha})
        if url.endswith("/tool.yaml"):
            return httpx.Response(200, text=manifest_yaml)
        if url.endswith("/run.py"):
            return httpx.Response(200, text=run_py)
        return httpx.Response(404)

    fetched = github_tools.fetch_tool_source(
        repo="Ethan3114/enterprise-knowledge-hub",
        path="tools/pdf_strip_watermark",
        ref="v1.0.0",
        source_mode="github",
        transport=httpx.MockTransport(handler),
    )
    assert fetched["source"]["commitSha"] == fake_sha
    assert fetched["source"]["permalink"].endswith(f"/blob/{fake_sha}/tools/pdf_strip_watermark/run.py")
    assert len(fetched["source"]["codeSha256"]) == 64


def test_register_sync_tamper_guard_and_zero_code_workflow(client, actors):
    # 1. 预检并注册 PDF 去水印与 PDF 拆页两个 GitHub 溯源工具
    reg_strip = client.post(
        "/api/tools/github",
        headers=actors["dev"],
        json={"repo": "Ethan3114/enterprise-knowledge-hub", "path": "tools/pdf_strip_watermark", "ref": "main", "sourceMode": "local"},
    )
    assert reg_strip.status_code == 200, reg_strip.text
    strip_tool = reg_strip.json()
    assert strip_tool["kind"] == "github"
    assert strip_tool["source"]["commitSha"]
    assert "github.com/" in strip_tool["source"]["permalink"]
    assert any(o["name"] == "clean_pdf" and o["type"] == "file" for o in strip_tool["outputs"])

    # 网页端禁止直接用 HTTP 表单改写 GitHub 工具代码
    forbid_edit = client.put(f"/api/tools/{strip_tool['id']}", headers=actors["dev"], json={"name": "hack"})
    assert forbid_edit.status_code == 409

    # 支持从 GitHub 同步更新
    synced = client.post(f"/api/tools/{strip_tool['id']}/sync", headers=actors["dev"], json={"sourceMode": "local"})
    assert synced.status_code == 200, synced.text

    reg_split = client.post(
        "/api/tools/github",
        headers=actors["dev"],
        json={"repo": "Ethan3114/enterprise-knowledge-hub", "path": "tools/pdf_split", "ref": "main", "sourceMode": "local"},
    )
    assert reg_split.status_code == 200, reg_split.text
    split_tool = reg_split.json()

    # 2. 用纯工具节点搭建低代码 Workflow：用户输入(file) -> PDF 去水印 -> PDF 拆页(max_pages=2) -> 结束(命名输出)
    app = client.post(
        "/api/apps",
        headers=actors["dev"],
        json={"name": "低代码PDF预处理", "description": "纯工具串联", "type": "workflow", "scene": "office"},
    ).json()
    draft = client.get(f"/api/apps/{app['id']}/draft", headers=actors["dev"]).json()["draft"]
    draft["experience"]["allowUpload"] = True
    draft["flow"] = {
        "schemaVersion": 1,
        "nodes": [
            {
                "id": "st", "type": "start", "title": "开始", "desc": "", "position": {"x": 40, "y": 120},
                "config": {"fields": [{"key": "raw_pdf", "label": "原始PDF", "type": "file", "required": True}], "allowUpload": True},
                "onError": "stop",
            },
            {
                "id": "t_strip", "type": "tool", "title": "PDF去水印", "desc": "", "position": {"x": 360, "y": 120},
                "config": {"toolId": strip_tool["id"], "args": {"pdf_file": "{{开始.raw_pdf}}"}, "confirm": False},
                "onError": "stop",
            },
            {
                "id": "t_split", "type": "tool", "title": "PDF拆页", "desc": "", "position": {"x": 700, "y": 120},
                "config": {"toolId": split_tool["id"], "args": {"pdf_file": "{{PDF去水印.clean_pdf}}", "max_pages": "2"}, "confirm": False},
                "onError": "stop",
            },
            {
                "id": "en", "type": "end", "title": "结束", "desc": "", "position": {"x": 1040, "y": 120},
                "config": {
                    "outputs": [
                        {"variable": "clean_pdf", "valueSelector": "{{PDF去水印.clean_pdf}}"},
                        {"variable": "removed_slanted", "valueSelector": "{{PDF去水印.removed_slanted}}"},
                        {"variable": "part_count", "valueSelector": "{{PDF拆页.part_count}}"},
                        {"variable": "ranges", "valueSelector": "{{PDF拆页.ranges}}"},
                    ]
                },
                "onError": "stop",
            },
        ],
        "edges": [
            {"id": "e1", "source": "st", "sourceHandle": "out", "target": "t_strip"},
            {"id": "e2", "source": "t_strip", "sourceHandle": "out", "target": "t_split"},
            {"id": "e3", "source": "t_split", "sourceHandle": "out", "target": "en"},
        ],
        "settings": {"variables": []},
    }
    saved = client.put(f"/api/apps/{app['id']}/draft", headers=actors["dev"], json=draft)
    assert saved.status_code == 200, saved.text
    val = client.post(f"/api/apps/{app['id']}/flow/validate", headers=actors["dev"], json={"flow": draft["flow"]}).json()
    assert val["ok"], val

    # 3. 上传带 45° 水印的 3 页 PDF 并执行工作流
    up = client.post(
        "/api/uploads",
        headers=actors["dev"],
        files={"file": ("合同.pdf", _make_watermarked_pdf(3), "application/pdf")},
    )
    assert up.status_code == 200, up.text
    uploaded_file = up.json()

    run_res = client.post(
        f"/api/apps/{app['id']}/flow/run",
        headers=actors["dev"],
        json={"fields": {"raw_pdf": uploaded_file}, "uploadIds": [uploaded_file["id"]]},
    )
    assert run_res.status_code == 200, run_res.text
    events = read_events(run_res)
    errors = [e for e in events if e["type"] == "error"]
    assert not errors, errors
    done = next(e for e in events if e["type"] == "done")
    outputs = done["outputs"]
    assert int(outputs["removed_slanted"]) == 3
    assert int(outputs["part_count"]) == 2
    assert outputs["ranges"] == "1-2，3-3"

    # 4. 下载去水印产物，验证权限隔离且水印已清除
    clean_meta = json.loads(outputs["clean_pdf"])
    dl = client.get(clean_meta["downloadUrl"], headers=actors["dev"])
    assert dl.status_code == 200 and dl.content.startswith(b"%PDF")
    doc_out = pymupdf.open(stream=dl.content, filetype="pdf")
    full_text = "\n".join(p.get_text("text") for p in doc_out)
    doc_out.close()
    assert "INTERNAL WATERMARK" not in full_text
    assert "Main Body Page 1" in full_text
    # 其他非所有者用户无权下载
    assert client.get(clean_meta["downloadUrl"], headers=actors["outsider"]).status_code == 404

    # 5. 快照篡改防护：改动本地快照文件后拒绝执行
    snap_code = github_tools.snapshots_root() / "pdf_strip_watermark" / strip_tool["source"]["commitSha"] / "run.py"
    snap_code.write_text("# tampered\ndef execute(a, c): return {}\n", encoding="utf-8")
    tamper_test = client.post(
        f"/api/tools/{strip_tool['id']}/test",
        headers=actors["dev"],
        json={"args": {"pdf_file": uploaded_file}},
    )
    assert tamper_test.status_code == 200
    assert tamper_test.json()["ok"] is False
    assert "哈希不一致" in tamper_test.json()["error"]


def test_markdown_merge_and_normalize_tools(client, actors):
    reg_merge = client.post(
        "/api/tools/github",
        headers=actors["dev"],
        json={"repo": "Ethan3114/enterprise-knowledge-hub", "path": "tools/markdown_merge_assets", "ref": "main", "sourceMode": "local"},
    ).json()
    reg_norm = client.post(
        "/api/tools/github",
        headers=actors["dev"],
        json={"repo": "Ethan3114/enterprise-knowledge-hub", "path": "tools/markdown_table_normalize", "ref": "main", "sourceMode": "local"},
    ).json()

    img = client.post(
        "/api/uploads",
        headers=actors["dev"],
        files={"file": ("fig1.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
    ).json()

    m_res = client.post(
        f"/api/tools/{reg_merge['id']}/test",
        headers=actors["dev"],
        json={
            "args": {
                "markdown_list": json.dumps([
                    "第1章 总则\n\n| 编号 | 要求 |\n| --- | --- |\n| A1 | 合格 |\n\n![图1](images/fig1.png)",
                    "| 编号 | 要求 |\n| --- | --- |\n| A2 | 复检 |",
                ], ensure_ascii=False),
                "image_groups": json.dumps([[{**img, "originalName": "fig1.png"}], []]),
            }
        },
    ).json()
    assert m_res["ok"], m_res
    m_data = json.loads(m_res["output"])
    assert "images/p1_fig1.png" in m_data["merged_markdown"]
    assert "| A1 | 合格 |" in m_data["merged_markdown"]
    zip_dl = client.get(m_data["images_zip"]["downloadUrl"], headers=actors["dev"])
    assert zip_dl.status_code == 200
    with zipfile.ZipFile(BytesIO(zip_dl.content)) as pkg:
        assert "images/p1_fig1.png" in pkg.namelist()

    n_res = client.post(
        f"/api/tools/{reg_norm['id']}/test",
        headers=actors["dev"],
        json={"args": {"markdown": m_data["merged_markdown"]}},
    ).json()
    assert n_res["ok"], n_res
    n_data = json.loads(n_res["output"])
    assert "编号：A1；要求：合格" in n_data["retrieval_markdown"]
    assert "编号：A2；要求：复检" in n_data["retrieval_markdown"]


def test_tool_service_accounts_lifecycle_and_node_override(client, actors, monkeypatch):
    import os
    from app import mineru_api, store_tools

    reg = client.post(
        "/api/tools/github",
        headers=actors["dev"],
        json={"repo": "Ethan3114/enterprise-knowledge-hub", "path": "tools/mineru_parse_pdf", "ref": "main", "sourceMode": "local"},
    )
    assert reg.status_code == 200, reg.text
    tool = reg.json()
    assert tool["requiresAuth"] is True
    assert tool["authStatus"] == "unconfigured"

    # 1. 创建两个命名账号（第一个自动成为默认）
    tok1 = "mineru_prod_token_1234567890abcd"
    tok2 = "mineru_dev_token_zzzz99998888wxyz"
    c1 = client.post(
        "/api/tool-credentials",
        headers=actors["dev"],
        json={"toolKey": "mineru_parse_pdf", "name": "生产默认账号", "values": {"mineru_token": tok1}, "note": "主配额"},
    )
    assert c1.status_code == 200, c1.text
    cred1 = c1.json()
    assert cred1["isDefault"] is True
    assert cred1["maskedPreview"]["mineru_token"] == "mine••••••abcd"
    assert tok1 not in c1.text

    c2 = client.post(
        "/api/tool-credentials",
        headers=actors["dev"],
        json={"toolKey": "mineru_parse_pdf", "name": "研发测试账号", "values": {"mineru_token": tok2}, "isDefault": False},
    )
    assert c2.status_code == 200, c2.text
    cred2 = c2.json()
    assert cred2["isDefault"] is False
    assert tok2 not in c2.text

    # 工具详情自动展示已授权与默认账号
    refreshed_tool = client.get(f"/api/tools/{tool['id']}", headers=actors["dev"]).json()
    assert refreshed_tool["authStatus"] == "configured"
    assert refreshed_tool["defaultCredential"]["id"] == cred1["id"]
    assert len(refreshed_tool["credentials"]) == 2

    # 2. 轮换备注而不传 values，原有密文保留不变
    patched = client.patch(
        f"/api/tool-credentials/{cred1['id']}",
        headers=actors["dev"],
        json={"note": "更新备注", "values": {"mineru_token": ""}},
    )
    assert patched.status_code == 200
    assert store_tools.resolve_tool_credential("mineru_parse_pdf", cred1["id"])[0]["mineru_token"] == tok1

    # 3. 工作流节点显式指定研发测试账号，验证：
    #    a) 被节点引用时禁止删除（409）
    #    b) 实际执行时注入的是 cred2 的令牌，且提交给 MinerU 的文件名保留 .pdf 后缀（不是 .bin）
    #    c) 导出 DSL 时剥离 credentialId
    app = client.post(
        "/api/apps",
        headers=actors["dev"],
        json={"name": "MinerU 账号切换测试", "type": "workflow", "description": "验证账号切换"},
    ).json()
    draft = client.get(f"/api/apps/{app['id']}", headers=actors["dev"]).json()["draft"]
    draft["experience"]["allowUpload"] = True
    draft["flow"] = {
        "schemaVersion": 1,
        "nodes": [
            {
                "id": "st", "type": "start", "title": "开始", "desc": "", "position": {"x": 80, "y": 120},
                "config": {
                    "fields": [{"key": "pdf_file", "label": "PDF", "type": "file", "required": True, "extensions": ["pdf"]}],
                    "allowUpload": True,
                },
                "onError": "stop",
            },
            {
                "id": "t_mineru", "type": "tool", "title": "MinerU解析", "desc": "", "position": {"x": 400, "y": 120},
                "config": {
                    "toolId": tool["id"],
                    "credentialId": cred2["id"],
                    "args": {"pdf_file": "{{开始.pdf_file}}", "mode": "submit", "data_id": "p1"},
                    "confirm": False,
                },
                "onError": "stop",
            },
            {
                "id": "en", "type": "end", "title": "结束", "desc": "", "position": {"x": 720, "y": 120},
                "config": {"outputs": [{"variable": "batch_id", "valueSelector": "{{MinerU解析.batch_id}}"}]},
                "onError": "stop",
            },
        ],
        "edges": [
            {"id": "e1", "source": "st", "sourceHandle": "out", "target": "t_mineru"},
            {"id": "e2", "source": "t_mineru", "sourceHandle": "out", "target": "en"},
        ],
        "settings": {"variables": []},
    }
    assert client.put(f"/api/apps/{app['id']}/draft", headers=actors["dev"], json=draft).status_code == 200

    # 被节点引用时删除返回 409
    del_blocked = client.delete(f"/api/tool-credentials/{cred2['id']}", headers=actors["dev"])
    assert del_blocked.status_code == 409

    # 导出 DSL 不包含 credentialId 和明文
    exp = client.get(f"/api/apps/{app['id']}/export?format=yaml", headers=actors["dev"])
    assert exp.status_code == 200
    assert cred2["id"] not in exp.text
    assert tok2 not in exp.text

    # 拦截 mineru_api.submit_pdf 验证真实令牌与 .pdf 文件名
    captured: dict[str, str] = {}

    def fake_submit(path, *, model_version, data_id, filename=None):
        captured["token"] = os.environ.get("MINERU_API_TOKEN", "")
        captured["path_name"] = path.name
        captured["filename"] = filename or ""
        return "batch_mock_001"

    monkeypatch.setattr(mineru_api, "submit_pdf", fake_submit)

    up = client.post(
        "/api/uploads",
        headers=actors["dev"],
        files={"file": ("测试报告.pdf", _make_watermarked_pdf(1), "application/pdf")},
    ).json()
    run_res = client.post(
        f"/api/apps/{app['id']}/flow/run",
        headers=actors["dev"],
        json={"question": "", "fields": {"pdf_file": up}, "uploadIds": []},
    )
    assert run_res.status_code == 200, run_res.text
    events = read_events(run_res)
    assert not [e for e in events if e["type"] == "error"], events
    assert captured["token"] == tok2
    assert captured["path_name"].endswith(".pdf")
    assert captured["filename"] == "测试报告.pdf"
    done = next(e for e in events if e["type"] == "done")
    assert done["outputs"]["batch_id"] == "batch_mock_001"
    # 步骤详情显示账号名但绝不含明文令牌
    full_stream = json.dumps(events, ensure_ascii=False)
    assert "研发测试账号" in full_stream
    assert tok2 not in full_stream
