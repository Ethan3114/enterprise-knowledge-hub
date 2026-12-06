"""B1：分享链接 / 对外 API 运行 Chat Flow 和 Agent——续答凭证、暂停恢复、匿名写操作策略、限流与过期。

模型是假的（沿用 M6b / M4 测试里的剧本式假模型），不联网。
"""

import json
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.db import transaction
from app.main import create_app

USE_ROLE_SHIM = False

from helpers import admin_headers, bearer, make_department, make_user, make_world, read_events
from test_agent import Script, make_agent, tickets
from test_flow_run import FakeModel, answer_of, kinds, make_app, tool_flow


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def team(client):
    admin = admin_headers(client)
    dept = make_department(client, admin, "法务部")
    return {"admin": admin, "dev": make_user(client, admin, "dev", "developer", dept["id"])["headers"]}


def new_link(client, headers, app_id, **body) -> dict:
    response = client.post(f"/api/apps/{app_id}/share-links", headers=headers, json=body)
    assert response.status_code == 200, response.text
    return response.json()


def new_key(client, headers, app_id, **body) -> dict:
    response = client.post(f"/api/apps/{app_id}/api-keys", headers=headers, json={"name": "测试", **body})
    assert response.status_code == 200, response.text
    return response.json()


def ask(client, token, question="开始", **extra):
    response = client.post(f"/api/share/{token}/ask", json={"question": question, **extra})
    assert response.status_code == 200, response.text
    return read_events(response)


def share_resume(client, token, run_id, resume_token, **body):
    return client.post(f"/api/share/{token}/resume", json={"runId": run_id, "resumeToken": resume_token, **body})


def paused_of(events) -> dict:
    assert kinds(events)[-1] == "paused", kinds(events)
    return events[-1]


def pending_of(events) -> dict:
    return next(event for event in events if event["type"] in ("input_required", "confirm_required"))


def guest_row(run_id) -> dict:
    with transaction() as connection:
        return dict(connection.execute("SELECT * FROM guest_runs WHERE id = ?", (run_id,)).fetchone())


def channel_logs(app_id) -> list[dict]:
    with transaction() as connection:
        return [dict(row) for row in connection.execute("SELECT * FROM query_logs WHERE app_id = ? ORDER BY created_at", (app_id,))]


REPORT_ANSWER = {"报告主题": "储能行业竞争格局", "读者": "公司管理层", "篇幅": "3000 字"}


# ---------- Chat Flow：分享链接 ----------


def test_share_link_runs_flow_pauses_and_resumes_with_credential(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    link = new_link(client, team["dev"], app_id)
    token = link["token"]

    events = ask(client, token, "帮我写一份储能行业报告")
    paused = paused_of(events)
    form = pending_of(events)
    assert form["kind"] == "form" and paused["resumeToken"].startswith("zs-run-") and paused["expiresAt"]
    run_id, credential = paused["runId"], paused["resumeToken"]
    # 库里只存凭证的哈希，查不到明文
    assert guest_row(run_id)["token_hash"] and credential not in json.dumps(guest_row(run_id))

    resumed = share_resume(client, token, run_id, credential, answer=REPORT_ANSWER)
    assert resumed.status_code == 200
    events = read_events(resumed)
    choice = pending_of(events)
    assert choice["kind"] == "choice"
    # 再次暂停沿用同一张凭证，不会换新的
    assert paused_of(events)["resumeToken"] == credential

    events = read_events(share_resume(client, token, run_id, credential, choice="go"))
    assert kinds(events)[-1] == "done" and answer_of(events).startswith("报告正文")
    assert guest_row(run_id)["status"] == "done"
    [entry] = channel_logs(app_id)
    assert entry["status"] == "success" and entry["channel"] == "share"

    # 结束后凭证作废
    assert share_resume(client, token, run_id, credential, choice="go").status_code == 409


def test_credential_is_bound_to_its_own_run_and_link(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    first, second = new_link(client, team["dev"], app_id), new_link(client, team["dev"], app_id)
    one = paused_of(ask(client, first["token"]))
    two = paused_of(ask(client, first["token"]))
    other_link = paused_of(ask(client, second["token"]))

    # 正确的 runId 配别人的凭证 / 乱写的凭证 / 空凭证
    for bad in (two["resumeToken"], "zs-run-乱写", ""):
        assert share_resume(client, first["token"], one["runId"], bad, answer=REPORT_ANSWER).status_code == 403
    # 别的链接的凭证、拿到别的链接上用，都不行
    assert share_resume(client, second["token"], one["runId"], one["resumeToken"], answer=REPORT_ANSWER).status_code == 403
    assert share_resume(client, first["token"], other_link["runId"], other_link["resumeToken"], answer=REPORT_ANSWER).status_code == 403
    # 不存在的运行
    assert share_resume(client, first["token"], "不存在", one["resumeToken"], answer=REPORT_ANSWER).status_code == 403
    # 登录用户的续答接口不认匿名运行
    mine = client.post(f"/api/runs/{one['runId']}/resume", headers=team["dev"], json={"answer": REPORT_ANSWER})
    assert read_events(mine)[0]["type"] == "error" and guest_row(one["runId"])["status"] == "waiting"
    # 自己的凭证仍然可用
    assert share_resume(client, first["token"], one["runId"], one["resumeToken"], answer=REPORT_ANSWER).status_code == 200


def test_invalid_answer_does_not_kill_the_run(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    token = new_link(client, team["dev"], app_id)["token"]
    paused = paused_of(ask(client, token))
    bad = share_resume(client, token, paused["runId"], paused["resumeToken"], answer={"报告主题": ""})
    assert bad.status_code == 400 and "请填写报告主题" in bad.json()["detail"]
    assert guest_row(paused["runId"])["status"] == "waiting"
    ok = share_resume(client, token, paused["runId"], paused["resumeToken"], answer=REPORT_ANSWER)
    assert kinds(read_events(ok))[-1] == "paused"


def test_expired_credential_is_rejected_and_run_cancelled(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    token = new_link(client, team["dev"], app_id)["token"]
    paused = paused_of(ask(client, token))
    past = (datetime.now().astimezone() - timedelta(minutes=1)).isoformat(timespec="seconds")
    with transaction() as connection:
        connection.execute("UPDATE guest_runs SET expires_at = ? WHERE id = ?", (past, paused["runId"]))
    assert share_resume(client, token, paused["runId"], paused["resumeToken"], answer=REPORT_ANSWER).status_code == 410
    assert guest_row(paused["runId"])["status"] == "expired"
    with transaction() as connection:
        run = connection.execute("SELECT status FROM flow_runs WHERE id = ?", (paused["runId"],)).fetchone()
    assert run["status"] == "cancelled"


def test_revoked_link_cannot_resume_but_used_up_link_can(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    once = new_link(client, team["dev"], app_id, maxUses=1)
    paused = paused_of(ask(client, once["token"]))
    # 次数用完：不能再开始新的，但已经开始的那次可以继续（续答不占次数）
    assert client.post(f"/api/share/{once['token']}/ask", json={"question": "再来"}).status_code == 410
    assert share_resume(client, once["token"], paused["runId"], paused["resumeToken"], answer=REPORT_ANSWER).status_code == 200
    # 撤销后一律不能续答
    assert client.delete(f"/api/apps/{app_id}/share-links/{once['id']}", headers=team["dev"]).status_code == 200
    assert share_resume(client, once["token"], paused["runId"], paused["resumeToken"], choice="go").status_code == 410


def test_resume_rate_limit_and_waiting_cap(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    token = new_link(client, team["dev"], app_id)["token"]
    monkeypatch.setenv("HUB_SHARE_RESUME_PER_MIN", "2")
    paused = paused_of(ask(client, token))
    statuses = [share_resume(client, token, paused["runId"], "zs-run-x", answer={}).status_code for _ in range(3)]
    assert statuses == [403, 403, 429]

    monkeypatch.setenv("HUB_GUEST_MAX_WAITING", "2")
    paused_of(ask(client, token))  # 现在有 2 个在等
    response = client.post(f"/api/share/{token}/ask", json={"question": "第三个"})
    assert response.status_code == 429 or "太多" in response.text


def test_share_flow_tool_write_policy(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    # 流程里的工具节点自己没要求确认（confirm=False），匿名策略仍然生效
    app_id = tool_flow(client, team["dev"], world, confirm=False)

    off = new_link(client, team["dev"], app_id)["token"]  # 默认 off
    events = ask(client, off, "快递没到")
    assert kinds(events)[-1] == "done" and tickets() == [] and "匿名访问不能执行" in answer_of(events)

    confirm = new_link(client, team["dev"], app_id, writeTools="confirm")["token"]
    events = ask(client, confirm, "快递没到")
    paused, pending = paused_of(events), pending_of(events)
    assert pending["kind"] == "confirm" and pending["args"]["description"] == "快递没到" and tickets() == []
    # 访客拒绝：什么都不会发生
    denied = read_events(share_resume(client, confirm, paused["runId"], paused["resumeToken"], approve=False))
    assert kinds(denied)[-1] == "done" and tickets() == []
    # 访客确认：才真正执行
    paused = paused_of(ask(client, confirm, "再来一次"))
    approved = read_events(share_resume(client, confirm, paused["runId"], paused["resumeToken"], approve=True))
    assert kinds(approved)[-1] == "done" and len(tickets()) == 1


# ---------- Agent：分享链接 ----------

TICKET_CALL = {"name": "ticket_create", "args": {"order_no": "SO20261003", "issue_type": "物流延迟", "description": "迟迟不发货"}}


def test_share_agent_default_hides_write_tools_from_the_model(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = make_agent(client, team["admin"], world, tools=("order_query", "ticket_create"), confirm=())
    script = Script(monkeypatch, [{"text": "我来建工单。", "calls": [TICKET_CALL]}, {"text": "没能创建。"}])
    token = new_link(client, team["admin"], app_id)["token"]
    events = ask(client, token, "帮我建工单")
    assert kinds(events)[-1] == "done" and tickets() == []
    assert script.calls[0]["tools"] == ["order_query", "转人工"] or "ticket_create" not in script.calls[0]["tools"]
    assert "order_query" in script.calls[0]["tools"]
    assert channel_logs(app_id)[0]["channel"] == "share"


def test_share_agent_confirm_policy_pauses_and_resumes(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    # 应用里没给这个工具设「需确认」，匿名策略强制要访客确认
    app_id = make_agent(client, team["admin"], world, tools=("order_query", "ticket_create"), confirm=())
    Script(monkeypatch, [{"text": "好的。", "calls": [TICKET_CALL]}, {"text": "好的。", "calls": [TICKET_CALL]}, {"text": "工单已创建。"}])
    token = new_link(client, team["admin"], app_id, writeTools="confirm")["token"]

    events = ask(client, token, "帮我建工单")
    paused, pending = paused_of(events), pending_of(events)
    assert pending["type"] == "confirm_required" and pending["toolName"] == "创建售后工单" and tickets() == []
    row = guest_row(paused["runId"])
    assert row["kind"] == "agent" and row["state"] and paused["resumeToken"] not in row["state"]

    # 别人的凭证不行
    other = paused_of(ask(client, token, "另一个人"))
    assert share_resume(client, token, paused["runId"], other["resumeToken"], approve=True).status_code == 403
    # 缺少 approve
    assert share_resume(client, token, paused["runId"], paused["resumeToken"]).status_code == 400
    assert guest_row(paused["runId"])["status"] == "waiting"

    events = read_events(share_resume(client, token, paused["runId"], paused["resumeToken"], approve=True))
    assert kinds(events)[-1] == "done" and len(tickets()) == 1 and "工单已创建" in answer_of(events)
    row = guest_row(paused["runId"])
    assert row["status"] == "done" and row["state"] == ""
    assert share_resume(client, token, paused["runId"], paused["resumeToken"], approve=True).status_code == 409


def test_share_agent_deny_does_not_execute(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = make_agent(client, team["admin"], world, tools=("ticket_create",), confirm=())
    Script(monkeypatch, [{"text": "好的。", "calls": [TICKET_CALL]}, {"text": "好的，已取消。"}])
    token = new_link(client, team["admin"], app_id, writeTools="confirm")["token"]
    paused = paused_of(ask(client, token, "帮我建工单"))
    events = read_events(share_resume(client, token, paused["runId"], paused["resumeToken"], approve=False))
    assert kinds(events)[-1] == "done" and tickets() == []


# ---------- 对外 API ----------


def completions(client, secret, question="开始", **extra):
    return client.post(
        "/v1/chat/completions", headers=bearer(secret),
        json={"model": "x", "messages": [{"role": "user", "content": question}], **extra},
    )


def stream_chunks(response) -> list:
    lines = [part[6:] for part in response.text.split("\n\n") if part.startswith("data: ")]
    return [line if line == "[DONE]" else json.loads(line) for line in lines]


def test_api_flow_maps_pause_to_requires_action_and_resumes(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    secret = new_key(client, team["dev"], app_id)["secret"]

    body = completions(client, secret, "帮我写一份储能行业报告").json()
    assert body["choices"][0]["finish_reason"] == "stop" and body["choices"][0]["message"]["content"]
    action = body["requires_action"]
    assert action["type"] == "form" and [item["key"] for item in action["fields"]] == ["报告主题", "读者", "篇幅"]
    assert action["resume_token"].startswith("zs-run-") and action["expires_at"]
    assert action["resume_url"] == f"/v1/runs/{action['run_id']}/resume"

    url = action["resume_url"]
    # 没带密钥 / 凭证不对 / 别的密钥的凭证
    assert client.post(url, json={"resume_token": action["resume_token"]}).status_code == 401
    assert client.post(url, headers=bearer(secret), json={"resume_token": "zs-run-x", "answer": REPORT_ANSWER}).status_code == 403
    other_secret = new_key(client, team["dev"], app_id)["secret"]
    assert client.post(url, headers=bearer(other_secret), json={"resume_token": action["resume_token"], "answer": REPORT_ANSWER}).status_code == 403

    second = client.post(url, headers=bearer(secret), json={"resume_token": action["resume_token"], "answer": REPORT_ANSWER}).json()
    assert second["requires_action"]["type"] == "choice" and second["requires_action"]["allow_note"] is True
    assert {item["id"] for item in second["requires_action"]["options"]} == {"go", "redo"}
    assert second["requires_action"]["run_id"] == action["run_id"] and second["requires_action"]["resume_token"] == action["resume_token"]

    final = client.post(url, headers=bearer(secret), json={"resume_token": action["resume_token"], "choice": "go"}).json()
    assert "requires_action" not in final and final["choices"][0]["message"]["content"].startswith("报告正文")
    assert final["usage"]["total_tokens"] > 0
    assert client.post(url, headers=bearer(secret), json={"resume_token": action["resume_token"], "choice": "go"}).status_code == 409
    assert all(item["channel"] == "api" for item in channel_logs(app_id))


def test_api_stream_sends_requires_action_chunk_before_done(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    secret = new_key(client, team["dev"], app_id)["secret"]
    chunks = stream_chunks(completions(client, secret, "写报告", stream=True))
    assert chunks[-1] == "[DONE]"
    extra = chunks[-2]
    assert extra["choices"] == [] and extra["requires_action"]["type"] == "form"
    assert chunks[-3]["choices"][0]["finish_reason"] == "stop"
    action = extra["requires_action"]

    response = client.post(
        action["resume_url"], headers=bearer(secret),
        json={"resume_token": action["resume_token"], "answer": REPORT_ANSWER, "stream": True},
    )
    resumed = stream_chunks(response)
    assert resumed[-2]["requires_action"]["type"] == "choice"


def test_api_agent_write_tool_policy_and_confirm(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = make_agent(client, team["admin"], world, tools=("order_query", "ticket_create"), confirm=())
    Script(monkeypatch, [{"text": "我来建工单。", "calls": [TICKET_CALL]}, {"text": "工单已创建。"}])
    secret = new_key(client, team["admin"], app_id, writeTools="confirm")["secret"]
    body = completions(client, secret, "帮我建工单").json()
    action = body["requires_action"]
    assert action["type"] == "confirm" and action["tool"]["name"] == "创建售后工单" and tickets() == []
    assert body["choices"][0]["message"]["content"].startswith("我来建工单")
    final = client.post(action["resume_url"], headers=bearer(secret), json={"resume_token": action["resume_token"], "approve": True}).json()
    assert "requires_action" not in final and len(tickets()) == 1


def test_api_waiting_cap_is_per_key(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    secret = new_key(client, team["dev"], app_id)["secret"]
    monkeypatch.setenv("HUB_GUEST_MAX_WAITING", "1")
    assert completions(client, secret).status_code == 200
    limited = completions(client, secret)
    assert limited.status_code == 429


def test_app_deletion_clears_guest_runs(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    token = new_link(client, team["dev"], app_id)["token"]
    paused = paused_of(ask(client, token))
    assert client.delete(f"/api/apps/{app_id}", headers=team["dev"]).status_code in (200, 204)
    with transaction() as connection:
        assert connection.execute("SELECT COUNT(*) AS n FROM guest_runs WHERE id = ?", (paused["runId"],)).fetchone()["n"] == 0
