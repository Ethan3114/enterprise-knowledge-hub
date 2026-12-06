"""M5：评测。模型全部用假的（假回答 + 假裁判），不联网，所以结果可预测。

覆盖：评测集增删改和 CSV 导入、规则指标、模型裁判、版本评测摘要、和上一版对比、
发布前拦截开关、从点踩日志加入评测集、评测日志不混进业务数据、后台线程跑评测。
"""

import time

import pytest
from fastapi.testclient import TestClient

from app import clients
from app.main import create_app

USE_ROLE_SHIM = False

from helpers import admin_headers, ask, make_department, make_user, make_world, publish_simple_app


@pytest.fixture(autouse=True)
def sync_eval(monkeypatch):
    # 评测默认在后台线程里跑；测试里让它在请求里同步跑完，结果才确定。
    monkeypatch.setenv("HUB_EVAL_SYNC", "1")


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def judge(monkeypatch):
    """假裁判：回答里有「错误」就打 2 分，否则 5 分；记录被问了几次。"""
    state = {"calls": 0, "fail": False}

    def fake_invoke(provider, model, messages, *, temperature=0.0, max_tokens=None, usage_box=None):
        state["calls"] += 1
        if state["fail"]:
            raise RuntimeError("裁判模型连不上 sk-secret-judge-key")
        if usage_box is not None:
            usage_box.update({"input_tokens": 7, "output_tokens": 3})
        text = messages[-1].content
        return '{"score": 2, "reason": "答非所问"}' if "错误" in text else '好的：{"score": 5, "reason": "覆盖要点"}'

    monkeypatch.setattr(clients, "invoke_text", fake_invoke)
    return state


@pytest.fixture
def team(client):
    admin = admin_headers(client)
    service = make_department(client, admin, "客服中心")
    legal = make_department(client, admin, "法务部")
    return {
        "admin": admin,
        "dev": make_user(client, admin, "dev", "developer", service["id"])["headers"],
        "other_dev": make_user(client, admin, "other-dev", "developer", legal["id"])["headers"],
        "user": make_user(client, admin, "user1", "user", service["id"]),
    }


def add_case(client, headers, app_id, **body):
    response = client.post(f"/api/apps/{app_id}/eval-cases", headers=headers, json={"input": "年假几天", **body})
    assert response.status_code == 200, response.text
    return response.json()


def run_eval(client, headers, app_id, **body):
    response = client.post(f"/api/apps/{app_id}/eval-runs", headers=headers, json=body)
    assert response.status_code == 200, response.text
    return response.json()


def report(client, headers, run_id):
    response = client.get(f"/api/eval-runs/{run_id}", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def setup_app(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    return world, publish_simple_app(client, team["dev"], world)


# ---------- 评测集 ----------


def test_case_crud_validation_and_permissions(client, team, monkeypatch):
    _, app_id = setup_app(client, team, monkeypatch)
    dev = team["dev"]
    case = add_case(client, dev, app_id, name="年假", expected="十个工作日",
                    assertions=[{"type": "contains", "value": "资料"}, {"type": "has_citation"}])
    assert case["name"] == "年假" and case["source"] == "manual"
    assert [item["type"] for item in case["assertions"]] == ["contains", "has_citation"]

    bad = client.post(f"/api/apps/{app_id}/eval-cases", headers=dev, json={"input": ""})
    assert bad.status_code == 400
    bad = client.post(f"/api/apps/{app_id}/eval-cases", headers=dev, json={"input": "x", "assertions": [{"type": "nope"}]})
    assert bad.status_code == 400
    bad = client.post(f"/api/apps/{app_id}/eval-cases", headers=dev, json={"input": "x", "assertions": [{"type": "contains"}]})
    assert bad.status_code == 400

    updated = client.put(f"/api/apps/{app_id}/eval-cases/{case['id']}", headers=dev, json={"input": "病假几天", "expected": ""})
    assert updated.status_code == 200 and updated.json()["input"] == "病假几天" and updated.json()["assertions"] == []
    assert len(client.get(f"/api/apps/{app_id}/eval-cases", headers=dev).json()["items"]) == 1

    # 普通用户、别的部门的开发者都不能碰
    assert client.get(f"/api/apps/{app_id}/eval-cases", headers=team["user"]["headers"]).status_code == 403
    assert client.get(f"/api/apps/{app_id}/eval-cases", headers=team["other_dev"]).status_code == 403
    assert client.post(f"/api/apps/{app_id}/eval-runs", headers=team["other_dev"], json={}).status_code == 403

    assert client.delete(f"/api/apps/{app_id}/eval-cases/{case['id']}", headers=dev).status_code == 200
    assert client.delete(f"/api/apps/{app_id}/eval-cases/{case['id']}", headers=dev).status_code == 404


def test_csv_import_accepts_chinese_headers_and_reports_bad_rows(client, team, monkeypatch):
    _, app_id = setup_app(client, team, monkeypatch)
    csv_text = (
        "\ufeff名称,问题,期望要点,必须包含,期望来源,必须有引用,转人工\n"
        "年假,年假几天,十个工作日,资料|年假,handbook,是,否\n"
        ",,没有问题的一行,,,,\n"
        "病假,病假怎么请,,,,,\n"
    )
    response = client.post(f"/api/apps/{app_id}/eval-cases/import", headers=team["dev"], json={"csv": csv_text})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["created"] == 2 and len(body["errors"]) == 1 and "第 3 行" in body["errors"][0]
    first = body["items"][0]
    assert first["source"] == "csv" and first["expected"] == "十个工作日"
    assert [(a["type"], a["value"]) for a in first["assertions"]] == [
        ("contains", "资料"), ("contains", "年假"), ("source_hit", "handbook"), ("has_citation", ""), ("no_handoff", ""),
    ]
    # 缺少「问题」列，整份文件都不收
    assert client.post(
        f"/api/apps/{app_id}/eval-cases/import", headers=team["dev"], json={"csv": "名称,期望要点\na,b"}
    ).status_code == 400


# ---------- 跑评测与打分 ----------


def test_run_scores_rules_and_judge_and_writes_version_summary(client, team, monkeypatch, judge):
    _, app_id = setup_app(client, team, monkeypatch)
    dev = team["dev"]
    add_case(client, dev, app_id, name="通过", expected="十个工作日",
             assertions=[{"type": "contains", "value": "资料"}, {"type": "has_citation"},
                         {"type": "source_hit", "value": "handbook"}, {"type": "no_handoff"}])
    add_case(client, dev, app_id, name="关键词不对", assertions=[{"type": "contains", "value": "不存在的词"}])
    add_case(client, dev, app_id, name="来源不对", assertions=[{"type": "source_hit", "value": "报销"}])
    add_case(client, dev, app_id, name="期望错误", expected="错误的期望")  # 裁判看到「错误」打 2 分

    run = run_eval(client, dev, app_id, versionNo=1)
    assert run["status"] == "done" and run["total"] == 4 and run["passed"] == 1 and run["passRate"] == 25
    detail = report(client, dev, run["id"])
    by_name = {item["caseName"]: item for item in detail["results"]}
    ok = by_name["通过"]
    assert ok["passed"] and ok["score"] == 5 and ok["judge"]["reason"] == "覆盖要点"
    assert all(check["passed"] for check in ok["checks"]) and ok["citations"][0]["documentName"] == "handbook.md"
    assert not by_name["关键词不对"]["passed"] and by_name["关键词不对"]["checks"][0]["detail"].startswith("回答里没有")
    assert "报销" not in by_name["来源不对"]["checks"][0]["detail"] and "handbook.md" in by_name["来源不对"]["checks"][0]["detail"]
    bad_judge = by_name["期望错误"]
    assert bad_judge["score"] == 2 and not bad_judge["passed"] and bad_judge["judge"]["passed"] is False
    # 模型平均分只算打了分的两题：(5 + 2) / 2
    assert detail["run"]["score"] == 3.5 and detail["run"]["judged"] == 2 and judge["calls"] == 2
    assert detail["run"]["tokens"] > 0

    # 评的是已发布版本 → 摘要写到了版本上
    versions = client.get(f"/api/apps/{app_id}/versions", headers=dev).json()
    summary = versions[0]["evalSummary"]
    assert summary["runId"] == run["id"] and summary["passed"] == 1 and summary["total"] == 4 and summary["passRate"] == 25


def test_judge_off_and_judge_failure_do_not_break_the_run(client, team, monkeypatch, judge):
    _, app_id = setup_app(client, team, monkeypatch)
    dev = team["dev"]
    add_case(client, dev, app_id, expected="要点", assertions=[{"type": "contains", "value": "资料"}])

    off = run_eval(client, dev, app_id, versionNo=1, judge="off")
    assert off["passed"] == 1 and off["score"] is None and judge["calls"] == 0

    judge["fail"] = True
    failed = run_eval(client, dev, app_id, versionNo=1)
    result = report(client, dev, failed["id"])["results"][0]
    # 裁判出错：这题按规则指标算（通过），但没有模型分，并写明原因，且错误里不带密钥
    assert result["passed"] and result["score"] is None
    assert result["judge"]["error"] and "sk-secret-judge-key" not in result["judge"]["error"]


def test_failed_answer_marks_case_failed_and_empty_set_is_rejected(client, team, monkeypatch):
    world, app_id = setup_app(client, team, monkeypatch)
    dev = team["dev"]
    assert client.post(f"/api/apps/{app_id}/eval-runs", headers=dev, json={}).status_code == 400  # 评测集空

    def broken(*args, **kwargs):
        raise RuntimeError("模型挂了")
        yield  # pragma: no cover

    monkeypatch.setattr(clients, "stream_answer", broken)
    add_case(client, dev, app_id)
    run = run_eval(client, dev, app_id, versionNo=1)
    result = report(client, dev, run["id"])["results"][0]
    assert run["status"] == "done" and run["passed"] == 0 and result["error"] == "模型挂了"


def test_compare_with_previous_version(client, team, monkeypatch):
    world, app_id = setup_app(client, team, monkeypatch)
    dev = team["dev"]
    add_case(client, dev, app_id, name="甲", assertions=[{"type": "contains", "value": "根据"}])
    add_case(client, dev, app_id, name="乙", assertions=[{"type": "contains", "value": "新版词"}])
    first = run_eval(client, dev, app_id, versionNo=1)
    assert first["passed"] == 1
    assert report(client, dev, first["id"])["previous"] is None

    # v2 的回答变了：甲不再出现「根据」，乙出现了「新版词」
    def new_stream(provider, model, messages, usage, *, temperature=0.2, max_tokens=None):
        usage.update({"input_tokens": 1, "output_tokens": 1})
        yield "新版词回答"

    monkeypatch.setattr(clients, "stream_answer", new_stream)
    assert client.post(f"/api/apps/{app_id}/publish", headers=dev, json={"note": "第二版"}).status_code == 200
    second = run_eval(client, dev, app_id, versionNo=2)
    detail = report(client, dev, second["id"])
    previous = detail["previous"]
    assert previous["run"]["id"] == first["id"] and previous["run"]["versionNo"] == 1
    ids = {item["caseName"]: item["caseId"] for item in detail["results"]}
    assert previous["fixed"] == [ids["乙"]] and previous["regressed"] == [ids["甲"]]


def test_eval_logs_stay_out_of_business_logs(client, team, monkeypatch):
    _, app_id = setup_app(client, team, monkeypatch)
    dev = team["dev"]
    add_case(client, dev, app_id)
    run_eval(client, dev, app_id, versionNo=1, judge="off")
    assert client.get(f"/api/apps/{app_id}/logs", headers=dev).json()["items"] == []
    items = client.get(f"/api/apps/{app_id}/logs?channel=eval", headers=dev).json()["items"]
    assert len(items) == 1 and items[0]["channelLabel"] == "评测"
    assert client.get("/api/workbench", headers=dev).json()["month"]["runs"] == 0


def test_run_in_background_thread_can_be_polled(client, team, monkeypatch):
    monkeypatch.delenv("HUB_EVAL_SYNC")
    _, app_id = setup_app(client, team, monkeypatch)
    dev = team["dev"]
    add_case(client, dev, app_id)
    run = run_eval(client, dev, app_id, versionNo=1, judge="off")
    assert run["status"] in {"running", "done"}
    for _ in range(100):
        run = report(client, dev, run["id"])["run"]
        if run["status"] != "running":
            break
        time.sleep(0.1)
    assert run["status"] == "done" and run["passed"] == 1


def test_only_one_run_at_a_time(client, team, monkeypatch):
    from app import eval_store

    _, app_id = setup_app(client, team, monkeypatch)
    add_case(client, team["dev"], app_id)
    eval_store.create_run(app_id, 1, "x", 1, "auto", None)
    response = client.post(f"/api/apps/{app_id}/eval-runs", headers=team["dev"], json={"versionNo": 1})
    assert response.status_code == 409


# ---------- 发布拦截 ----------


def test_publish_gate_blocks_until_draft_passes_eval(client, team, monkeypatch):
    world, app_id = setup_app(client, team, monkeypatch)
    dev, admin = team["dev"], team["admin"]
    add_case(client, dev, app_id, name="通过", assertions=[{"type": "contains", "value": "资料"}])
    add_case(client, dev, app_id, name="不过", assertions=[{"type": "contains", "value": "不存在的词"}])

    gate = client.put(f"/api/apps/{app_id}/eval-settings", headers=dev, json={"enabled": True, "minPassRate": 100})
    assert gate.json() == {"enabled": True, "minPassRate": 100}
    check = client.get(f"/api/apps/{app_id}/publish-check", headers=dev).json()
    assert check["ok"] is False and "还没有评测结果" in check["reason"] and check["caseCount"] == 2

    blocked = client.post(f"/api/apps/{app_id}/publish", headers=dev, json={"note": "试试"})
    assert blocked.status_code == 409 and "还没有评测结果" in blocked.json()["detail"]

    run_eval(client, dev, app_id, versionNo=0)  # 评当前草稿：2 题过 1 题 = 50%
    check = client.get(f"/api/apps/{app_id}/publish-check", headers=dev).json()
    assert check["run"]["passRate"] == 50 and "低于达标线 100%" in check["reason"]
    assert client.post(f"/api/apps/{app_id}/publish", headers=dev, json={"note": "试试"}).status_code == 409
    # 开发者不能强行发布，管理员可以（并记审计）
    assert client.post(f"/api/apps/{app_id}/publish", headers=dev, json={"note": "强发", "force": True}).status_code == 409
    forced = client.post(f"/api/apps/{app_id}/publish", headers=admin, json={"note": "强发", "force": True})
    assert forced.status_code == 200 and forced.json()["version"]["evalSummary"]["passRate"] == 50
    audit = client.get("/api/audit-logs", headers=admin).json()
    assert any("强制发布" in str(item) for item in (audit["items"] if isinstance(audit, dict) else audit))

    # 把不过的题删掉，重新评测达标后可以正常发布；摘要自动记到新版本上
    cases = client.get(f"/api/apps/{app_id}/eval-cases", headers=dev).json()["items"]
    client.delete(f"/api/apps/{app_id}/eval-cases/{next(c['id'] for c in cases if c['name'] == '不过')}", headers=dev)
    run = run_eval(client, dev, app_id, versionNo=0)
    assert run["passRate"] == 100
    published = client.post(f"/api/apps/{app_id}/publish", headers=dev, json={"note": "达标"})
    assert published.status_code == 200
    assert published.json()["version"]["evalSummary"]["runId"] == run["id"]

    # 草稿一改，之前的评测就不算数了
    draft = client.get(f"/api/apps/{app_id}/draft", headers=dev).json()["draft"]
    draft["prompt"] = "改过的提示词"
    client.put(f"/api/apps/{app_id}/draft", headers=dev, json=draft)
    assert client.post(f"/api/apps/{app_id}/publish", headers=dev, json={"note": "又改"}).status_code == 409


def test_gate_off_still_attaches_matching_eval_and_empty_set_blocks_when_on(client, team, monkeypatch):
    world, app_id = setup_app(client, team, monkeypatch)
    dev = team["dev"]
    client.put(f"/api/apps/{app_id}/eval-settings", headers=dev, json={"enabled": True, "minPassRate": 80})
    blocked = client.post(f"/api/apps/{app_id}/publish", headers=dev, json={"note": "x"})
    assert blocked.status_code == 409 and "评测集还是空的" in blocked.json()["detail"]
    client.put(f"/api/apps/{app_id}/eval-settings", headers=dev, json={"enabled": False, "minPassRate": 80})
    assert client.post(f"/api/apps/{app_id}/publish", headers=dev, json={"note": "x"}).json()["version"]["evalSummary"] is None
    add_case(client, dev, app_id, assertions=[{"type": "contains", "value": "资料"}])
    run = run_eval(client, dev, app_id, versionNo=0, judge="off")
    version = client.post(f"/api/apps/{app_id}/publish", headers=dev, json={"note": "y"}).json()["version"]
    assert version["evalSummary"]["runId"] == run["id"] and version["evalSummary"]["passed"] == 1
    assert client.put(
        f"/api/apps/{app_id}/eval-settings", headers=dev, json={"enabled": True, "minPassRate": 0}
    ).status_code == 400


# ---------- 从点踩日志加入 ----------


def test_add_thumbs_down_question_to_eval_set(client, team, monkeypatch):
    world, app_id = setup_app(client, team, monkeypatch)
    dev = team["dev"]
    events = ask(client, team["user"]["headers"], app_id, "年假能不能折现")
    message_id = next(event["messageId"] for event in events if event["type"] == "done")
    assert client.post(
        f"/api/messages/{message_id}/feedback", headers=team["user"]["headers"], json={"value": "down", "reason": "没答到点上"}
    ).status_code == 200
    [log] = client.get(f"/api/apps/{app_id}/logs?filter=bad", headers=dev).json()["items"]

    assert client.post(f"/api/logs/{log['id']}/add-to-eval", headers=team["other_dev"], json={}).status_code == 403
    added = client.post(f"/api/logs/{log['id']}/add-to-eval", headers=dev, json={"expected": "不能折现"})
    assert added.status_code == 200 and added.json()["created"] is True
    case = added.json()["case"]
    assert case["input"] == "年假能不能折现" and case["source"] == "feedback" and case["expected"] == "不能折现"
    assert case["sourceLogId"] == log["id"]
    again = client.post(f"/api/logs/{log['id']}/add-to-eval", headers=dev, json={})
    assert again.json()["created"] is False and again.json()["case"]["id"] == case["id"]
    assert len(client.get(f"/api/apps/{app_id}/eval-cases", headers=dev).json()["items"]) == 1


def test_fields_are_restored_from_form_app_log_text():
    from app.routes_eval import fields_from_request_text

    draft = {"fields": [{"label": "主题", "key": "topic"}, {"label": "字数", "key": "words"}]}
    fields, question = fields_from_request_text(draft, "主题：年会\n字数：300\n补充说明：活泼一点")
    assert fields == {"topic": "年会", "words": "300"} and question == "活泼一点"


# ---------- Agent 评测 ----------


def test_agent_eval_checks_tool_called_and_never_runs_confirm_tools(client, team, monkeypatch):
    from test_agent import Script, make_agent
    from app.db import transaction

    # 假模型的剧本是按顺序读的，所以这个测试里题目一道一道跑。
    monkeypatch.setenv("HUB_EVAL_CONCURRENCY", "1")
    admin = team["admin"]
    world = make_world(client, monkeypatch)
    app_id = make_agent(client, admin, world, tools=("order_query", "ticket_create"))
    Script(monkeypatch, [
        {"text": "我来建单。", "calls": [{"name": "ticket_create", "args": {"order_no": "SO20261001", "issue_type": "物流延迟", "description": "迟迟不发货"}}]},
        {"text": "已为你处理。"},
    ])
    add_case(client, admin, app_id, input="帮我建个工单", name="建单",
             assertions=[{"type": "tool_called", "value": "创建售后工单"}, {"type": "no_handoff"}])
    add_case(client, admin, app_id, input="再来", name="没调工具", assertions=[{"type": "tool_called", "value": "订单查询"}])
    run = run_eval(client, admin, app_id, versionNo=1, judge="off")
    results = {item["caseName"]: item for item in report(client, admin, run["id"])["results"]}
    assert results["建单"]["passed"] and "创建售后工单" in results["建单"]["tools"]
    assert not results["没调工具"]["passed"]
    with transaction() as connection:
        assert connection.execute("SELECT COUNT(*) AS n FROM demo_tickets").fetchone()["n"] == 0
