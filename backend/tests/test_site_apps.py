"""工地三个窗口：资料只收公开条款和书目，打架时两本都在，不挑更严的。"""

from fastapi.testclient import TestClient

from app.main import create_app
from app.site_catalog import RECORDS
from app.site_seed import SITE_APP_IDS

USER = {"X-Role": "user"}


def _client():
    return TestClient(create_app())


def test_catalog_lists_name_number_year_and_does_not_invent_clauses():
    with _client() as client:
        body = client.get("/api/site/catalog", headers=USER).json()
    flat = [record for shelf in body["shelves"] for record in shelf["records"]]
    assert len(flat) == len(RECORDS)
    for record in flat:
        assert record["name"] and record["number"] and record["year"]
        assert record["status"] in {"现行", "已被替换", "不确定"}
        assert record["scope"] and record["source"]
    hidden = [item for item in RECORDS if not item["public_text"]]
    assert hidden
    for item in hidden:
        assert "需要单位正式文本" in item["excerpt"]
        assert "不得小于" not in item["excerpt"]
        assert "必须专家论证" not in item["excerpt"]


def test_lookup_shows_both_books_and_does_not_pick_the_stricter_one():
    with _client() as client:
        body = client.post(
            "/api/site/lookup",
            headers=USER,
            json={"question": "有限空间作业要不要专家论证"},
        ).json()
    numbers = [item["number"] for item in body["hits"]]
    assert "住建部令第37号" in numbers
    assert "沪住建规范〔2023〕15号" in numbers
    assert body["conflict"] is True
    assert body["chosen"] is None
    assert "不会自动选更严" in body["conflictNote"]
    assert "请你自己定" in body["answer"]
    for hit in body["hits"]:
        assert hit["name"] and hit["number"] and hit["year"]
        blob = body["answer"]
        assert hit["number"] in blob and hit["year"] in blob and hit["name"] in blob


def test_replaced_standard_is_not_treated_as_current():
    with _client() as client:
        body = client.post("/api/site/lookup", headers=USER, json={"question": "建质〔2009〕87号还能用吗"}).json()
    hit = next(item for item in body["hits"] if item["number"] == "建质〔2009〕87号")
    assert hit["status"] == "已被替换"
    assert "2019" not in hit["year"] or hit["year"] == "2009"


def test_log_is_a_draft_with_common_columns_and_both_books():
    with _client() as client:
        body = client.post(
            "/api/site/log",
            headers=USER,
            json={
                "date": "2026-12-09",
                "dayWeather": "晴",
                "nightWeather": "小雨",
                "place": "三层梁板",
                "work": "浇筑混凝土",
                "crew": "混凝土班 8 人",
                "machines": "泵车 1 台",
                "quality": "有限空间作业还没交底",
                "recorder": "",
            },
        ).json()
    draft = body["draft"]
    assert body["official"] is False
    assert "草稿" in draft
    assert "不是正式" in draft
    for label in ("日期", "白天天气", "夜间天气", "施工部位", "施工内容", "作业人员", "机械", "质量安全", "记录人"):
        assert label in draft
    assert "待签字" in draft
    assert "2026-12-09" in draft and "三层梁板" in draft
    numbers = [item["number"] for item in body["hits"]]
    assert "住建部令第37号" in numbers and "沪住建规范〔2023〕15号" in numbers
    assert body["chosen"] is None


def test_expense_does_not_reject_a_large_amount_and_does_not_post():
    with _client() as client:
        blocked = client.post(
            "/api/site/expense",
            headers=USER,
            json={"kind": "差旅交通", "amount": "80", "invoice": "没有发票", "buyerFilled": False, "taxIdFilled": False},
        ).json()
        unknown = client.post(
            "/api/site/expense",
            headers=USER,
            json={
                "kind": "招待",
                "amount": "100000",
                "invoice": "增值税普通发票",
                "buyerFilled": True,
                "taxIdFilled": True,
            },
        ).json()
        tax = client.post(
            "/api/site/expense",
            headers=USER,
            json={
                "kind": "办公用品",
                "amount": "200",
                "invoice": "增值税普通发票",
                "buyerFilled": True,
                "taxIdFilled": False,
            },
        ).json()
    assert blocked["verdict"] == "先别交"
    assert "发票" in "".join(blocked["missing"])
    assert blocked["noAccounting"] is True and blocked["noFeishu"] is True
    assert "超标" not in blocked["summary"]
    assert unknown["verdict"] == "还不能断定"
    assert unknown["chosen"] is None
    assert "100000" not in unknown["summary"]
    assert "不能报" not in unknown["verdict"]
    assert "更严" in unknown["summary"] or "更严" in unknown["conflictNote"]
    assert {item["number"] for item in unknown["books"]} == {"国家税务总局公告2017年第16号", "未收录"}
    assert tax["verdict"] == "先别交"
    assert any("识别号" in item for item in tax["missing"])
    assert "2017" in "".join(item["year"] for item in tax["books"])


def test_three_apps_are_published_and_knowledge_is_readable():
    with _client() as client:
        apps = client.get("/api/apps", headers=USER).json()
        ids = [item["id"] for item in apps]
        assert ids[:2] == ["article", "weekly-report"]
        for app_id in SITE_APP_IDS:
            assert app_id in ids
        names = {item["id"]: item["name"] for item in apps}
        assert names["code-lookup"] == "查规范"
        assert names["site-log"] == "施工日志"
        assert names["expense-check"] == "报销单"
        kbs = client.get("/api/knowledge-bases", headers={"X-Role": "admin"}).json()
        titles = {item["name"] for item in kbs}
        assert "施工规范（国家与行业）" in titles
        assert "公司规范（公开书目）" in titles
        assert "地区规范" in titles
        assert "报销对照" in titles
        national = next(item for item in kbs if item["name"] == "施工规范（国家与行业）")
        assert national["chunkCount"] >= 1
        company = next(item for item in kbs if item["name"] == "公司规范（公开书目）")
        company_detail = client.get(f"/api/knowledge-bases/{company['id']}", headers={"X-Role": "admin"}).json()
        document_id = company_detail["documents"][0]["id"]
        chunks = client.get(
            f"/api/knowledge-bases/{company['id']}/documents/{document_id}/chunks",
            headers={"X-Role": "admin"},
        ).json()
        assert "需要单位正式文本" in str(chunks)
        detail = client.get(f"/api/knowledge-bases/{national['id']}", headers={"X-Role": "admin"}).json()
        assert detail["documents"]


def test_chat_on_lookup_app_answers_without_a_model():
    with _client() as client:
        conversation = client.post("/api/apps/code-lookup/conversations", headers=USER).json()
        response = client.post(
            f"/api/conversations/{conversation['id']}/messages",
            headers=USER,
            json={"content": "有限空间作业要不要专家论证"},
        )
        assert response.status_code == 200
        assert "住建部令第37号" in response.text
        assert "沪住建规范〔2023〕15号" in response.text
        assert "不会自动选更严" in response.text
        assert "2018" in response.text and "2023" in response.text
