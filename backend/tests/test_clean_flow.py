"""资料清洗工作流：超过 200 页要拆开提交，取回时再合并成「列名：内容」。"""

import zipfile

import pymupdf
import pytest
from fastapi.testclient import TestClient

from app import hubclean, mineru_api
from app.clean_pdf import page_slices
from app.main import create_app

from helpers import admin_headers, make_department, make_user, read_events


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def team(client):
    admin = admin_headers(client)
    dept = make_department(client, admin, "质量部")
    return {"admin": admin, "dev": make_user(client, admin, "cleaner", "developer", dept["id"])["headers"]}


def test_page_slices_follow_the_200_page_cap():
    assert page_slices(308, 200) == [(1, 200), (201, 308)]
    assert page_slices(200, 200) == [(1, 200)]
    assert page_slices(1, 1) == [(1, 1)]
    with pytest.raises(Exception, match="200"):
        page_slices(10, 201)


def test_password_pdf_is_refused_at_upload(client, team):
    document = pymupdf.open()
    document.new_page()
    data = document.tobytes(encryption=pymupdf.PDF_ENCRYPT_AES_256, owner_pw="owner-pass", user_pw="user-pass")
    document.close()
    response = client.post(
        "/api/uploads", headers=team["dev"], files={"file": ("上锁.pdf", data, "application/pdf")}
    )
    assert response.status_code == 400
    assert "密码" in response.json()["detail"]


def test_workflow_splits_submits_and_merges(client, team, monkeypatch):
    submitted: list[str] = []

    def submit(path, *, model_version, data_id):
        submitted.append(data_id)
        assert model_version == "vlm" and path.is_file() and path.stat().st_size > 0
        return f"batch-{data_id}"

    def poll(batch_id, data_id):
        assert batch_id == f"batch-{data_id}"
        return {"state": "done", "zipUrl": "https://example.test/result.zip", "extracted": 1, "total": 1, "err": ""}

    def download(url, dest):
        dest.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(dest, "w") as package:
            package.writestr("full.md", "| 序号 | 相关内容 |\n| --- | --- |\n| 1 | 划分原则 |\n")

    monkeypatch.setattr(mineru_api, "submit_pdf", submit)
    monkeypatch.setattr(mineru_api, "poll_pdf", poll)
    monkeypatch.setattr(mineru_api, "download_zip", download)
    monkeypatch.setattr(hubclean, "PART_PAGES", 1)

    created = client.post("/api/apps/from-template/clean-pdf", headers=team["dev"], json={})
    assert created.status_code == 200, created.text
    app_id = created.json()["id"]
    published = client.post(f"/api/apps/{app_id}/publish", headers=team["dev"], json={"note": "清洗"})
    assert published.status_code == 200, published.text

    document = pymupdf.open()
    for text in ("第一页检验批", "第二页验收"):
        page = document.new_page()
        page.insert_text((72, 72), text)
    data = document.tobytes()
    document.close()
    uploaded = client.post("/api/uploads", headers=team["dev"], files={"file": ("手册.pdf", data, "application/pdf")})
    assert uploaded.status_code == 200, uploaded.text
    upload_id = uploaded.json()["id"]

    conversation_id = client.post(f"/api/apps/{app_id}/conversations", headers=team["dev"]).json()["id"]
    first = client.post(
        f"/api/conversations/{conversation_id}/messages",
        headers=team["dev"],
        json={"content": "开始清洗", "uploadIds": [upload_id]},
    )
    assert first.status_code == 200, first.text
    first_events = read_events(first)
    errors = [event for event in first_events if event["type"] == "error"]
    assert not errors, errors
    first_answer = "".join(event["text"] for event in first_events if event["type"] == "token")
    assert "拆成 2 片" in first_answer and "查看结果" in first_answer
    assert submitted == ["p1", "p2"]

    second = client.post(
        f"/api/conversations/{conversation_id}/messages",
        headers=team["dev"],
        json={"content": "查看结果"},
    )
    assert second.status_code == 200, second.text
    second_events = read_events(second)
    assert not any(event["type"] == "error" for event in second_events), second_events
    second_answer = "".join(event["text"] for event in second_events if event["type"] == "token")
    assert "序号：1" in second_answer and "相关内容：划分原则" in second_answer
    link = next(part for part in second_answer.split() if part.startswith("/api/clean-results/") and part.endswith("/retrieval.md"))
    downloaded = client.get(link, headers=team["dev"])
    assert downloaded.status_code == 200 and "划分原则" in downloaded.text
    outsider = make_user(client, team["admin"], "outsider", "user")["headers"]
    assert client.get(link, headers=outsider).status_code == 404
