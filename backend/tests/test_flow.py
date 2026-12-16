"""Chat Flow（M6a）：流程格式、校验、草稿/发布/版本对比/回滚、权限。执行器的测试在 test_flow_run.py。"""

import copy

import pytest
from fastapi.testclient import TestClient

from app.flow_schema import normalize_flow
from app.flow_templates import blank_flow, contract_flow, report_flow
from app.flow_validate import validate_flow
from app.main import create_app

USE_ROLE_SHIM = False

from helpers import admin_headers, make_department, make_user, make_world


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def team(client):
    admin = admin_headers(client)
    dept = make_department(client, admin, "法务部")
    return {
        "admin": admin,
        "dev": make_user(client, admin, "dev", "developer", dept["id"])["headers"],
        "user": make_user(client, admin, "user", "user", dept["id"])["headers"],
    }


def messages(flow: dict) -> list[str]:
    return [item["message"] for item in validate_flow(normalize_flow(flow)) if item["level"] == "error"]


def filled(flow: dict, world) -> dict:
    """给流程里所有需要选模型/知识库的节点填上测试用的。"""
    flow = normalize_flow(flow)
    for node in flow["nodes"]:
        if "modelConfigId" in node["config"]:
            node["config"]["modelConfigId"] = world.llm_id
        if node["type"] == "knowledge":
            node["config"]["knowledgeBaseIds"] = [world.kb_id]
    return flow


def node(flow: dict, title: str) -> dict:
    return next(item for item in flow["nodes"] if item["title"] == title)


# ---------- 格式 ----------

def test_blank_flow_has_default_config_and_version():
    flow = normalize_flow(blank_flow())
    assert flow["schemaVersion"] == 1
    assert [item["type"] for item in flow["nodes"]] == ["start", "knowledge", "llm", "reply", "end"]
    assert flow["nodes"][2]["config"]["completionParams"]["temperature"] == 0.7
    assert "{{知识库检索.引用内容}}" in flow["nodes"][2]["config"]["messages"][1]["text"]


def test_format_rejects_unknown_node_type_and_bad_config():
    bad = blank_flow()
    bad["nodes"][1]["type"] = "magic"
    with pytest.raises(ValueError, match="流程格式有误"):
        normalize_flow(bad)
    bad = blank_flow()
    bad["nodes"][2]["config"]["temperature"] = 9
    with pytest.raises(ValueError, match="AI 对话"):
        normalize_flow(bad)
    bad = blank_flow()
    bad["nodes"].append(copy.deepcopy(bad["nodes"][0]))
    with pytest.raises(ValueError, match="节点编号重复"):
        normalize_flow(bad)


# ---------- 校验 ----------

def test_template_flows_are_structurally_valid_but_need_model_and_kb():
    for factory in (blank_flow, report_flow, contract_flow):
        problems = messages(factory())
        assert problems, "没选知识库/模型时应该有提示"
        assert all("还没选" in item for item in problems), problems


def test_filled_templates_have_no_errors(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    for factory in (blank_flow, report_flow, contract_flow):
        assert messages(filled(factory(), world)) == []


def test_missing_start_end_and_empty_flow():
    assert "还没有节点" in messages({"nodes": [], "edges": []})[0]
    flow = blank_flow()
    flow["nodes"] = [item for item in flow["nodes"] if item["type"] not in ("start", "end")]
    flow["edges"] = []
    problems = " ".join(messages(flow))
    assert "还没选择开始方式" in problems and "缺少「结束」" in problems


def test_orphan_and_unreachable_nodes():
    flow = blank_flow()
    flow["nodes"].append({"id": "lonely", "type": "text_join", "title": "孤零零", "config": {"template": "x"}})
    flow["nodes"].append({"id": "island", "type": "end", "title": "孤岛结束"})
    flow["nodes"].append({"id": "island2", "type": "text_join", "title": "岛上", "config": {"template": "x"}})
    flow["edges"].append({"id": "e-island", "source": "island2", "target": "island"})
    problems = messages(flow)
    assert any("「孤零零」是孤立的" in item for item in problems)
    assert any("走不到「岛上」" in item for item in problems)


def test_dead_end_branch_outputs_must_be_connected():
    flow = report_flow()
    flow["edges"] = [item for item in flow["edges"] if item["sourceHandle"] != "go"]
    assert any("「确认，开始撰写」出口还没有接下一个节点" in item for item in messages(flow))
    flow = blank_flow()
    flow["edges"] = [item for item in flow["edges"] if item["id"] != "reply-out-end"]
    assert any("后面还没有接下一个节点" in item for item in messages(flow))


def test_cycle_is_rejected_unless_user_choice_loops_back():
    flow = blank_flow()
    flow["edges"].append({"id": "back", "source": "reply", "target": "kb"})
    assert any("绕圈" in item and "死循环" in item for item in messages(flow))
    # 老师原型里「修改后重新生成」那种由用户选择触发的回头路是允许的。
    assert not any("绕圈" in item for item in messages(report_flow()))


def test_variable_references_are_checked():
    flow = blank_flow()
    node(flow, "AI 对话")["config"]["prompt"] = "{{不存在.回答}} 和 {{开始.不存在的字段}} 和 {{指定回复.内容}} 和 {{全局.没定义}}"
    problems = " ".join(messages(flow))
    assert "没有叫「不存在」的节点" in problems
    assert "「开始」没有「不存在的字段」这个输出" in problems
    assert "「指定回复」不在它前面" in problems
    assert "没有定义全局变量「没定义」" in problems


def test_form_fields_and_global_variables_are_valid_references():
    flow = report_flow()
    flow["settings"] = {"variables": [{"key": "公司名", "label": "公司", "defaultValue": "知枢"}]}
    node(flow, "输出报告")["config"]["content"] = "{{收集报告需求.报告主题}} {{全局.公司名}} {{系统.当前日期}}"
    assert not any("输出报告" in item for item in messages(flow))


def test_duplicate_title_and_forbidden_chars():
    flow = blank_flow()
    node(flow, "指定回复")["title"] = "AI 对话"
    assert any("名称要唯一" in item for item in messages(flow))
    flow = blank_flow()
    node(flow, "指定回复")["title"] = "回复.一"
    assert any("不能包含" in item for item in messages(flow))


def test_edge_rules():
    flow = blank_flow()
    flow["edges"].append({"id": "e1", "source": "kb", "target": "start"})
    flow["edges"].append({"id": "e2", "source": "end", "target": "kb"})
    flow["edges"].append({"id": "e3", "source": "kb", "target": "kb"})
    flow["edges"].append({"id": "e4", "source": "kb", "target": "ghost"})
    flow["edges"].append({"id": "e5", "source": "kb", "sourceHandle": "nope", "target": "llm"})
    problems = " ".join(messages(flow))
    for text in ("不能有连线连进来", "是流程的终点", "不能连到它自己", "不存在的节点", "出口已经不存在"):
        assert text in problems


# ---------- 接口：创建、保存、校验 ----------

def create_flow_app(client, headers, name="审校流程") -> dict:
    response = client.post("/api/apps", headers=headers, json={"name": name, "scene": "report", "type": "chatflow"})
    assert response.status_code == 200, response.text
    return response.json()


def test_create_chatflow_app_with_default_flow(client, team):
    app = create_flow_app(client, team["dev"])
    assert app["type"] == "chatflow"
    draft = client.get(f"/api/apps/{app['id']}/draft", headers=team["dev"]).json()["draft"]
    assert [item["type"] for item in draft["flow"]["nodes"]] == ["start", "knowledge", "llm", "reply", "end"]


def test_save_draft_keeps_flow_and_syncs_start_form(client, team):
    app = create_flow_app(client, team["dev"])
    draft = client.get(f"/api/apps/{app['id']}/draft", headers=team["dev"]).json()["draft"]
    start = node(draft["flow"], "开始")
    start["config"]["fields"] = [{"key": "主题", "label": "主题", "type": "text", "required": True}]
    start["config"]["allowUpload"] = True
    saved = client.put(f"/api/apps/{app['id']}/draft", headers=team["dev"], json=draft)
    assert saved.status_code == 200, saved.text
    again = client.get(f"/api/apps/{app['id']}/draft", headers=team["dev"]).json()["draft"]
    assert [item["key"] for item in again["fields"]] == ["主题"]
    assert again["experience"]["allowUpload"] is True
    assert node(again["flow"], "开始")["config"]["fields"][0]["key"] == "主题"


def test_save_draft_rejects_broken_format_but_accepts_unfinished_flow(client, team):
    app = create_flow_app(client, team["dev"])
    draft = client.get(f"/api/apps/{app['id']}/draft", headers=team["dev"]).json()["draft"]
    draft["flow"]["nodes"][0]["type"] = "magic"
    assert client.put(f"/api/apps/{app['id']}/draft", headers=team["dev"], json=draft).status_code == 400
    draft["flow"] = {"nodes": [], "edges": []}
    assert client.put(f"/api/apps/{app['id']}/draft", headers=team["dev"], json=draft).status_code == 200


def test_validate_endpoint(client, team):
    app = create_flow_app(client, team["dev"])
    draft = client.get(f"/api/apps/{app['id']}/draft", headers=team["dev"]).json()["draft"]
    result = client.post(f"/api/apps/{app['id']}/flow/validate", headers=team["dev"], json={"flow": draft["flow"]}).json()
    assert result["ok"] is False
    assert any("还没选知识库" in item["message"] for item in result["issues"])
    assert all(item["level"] in ("error", "warning") for item in result["issues"])
    bad = client.post(f"/api/apps/{app['id']}/flow/validate", headers=team["dev"], json={"flow": {"nodes": "x"}})
    assert bad.status_code == 400
    simple = client.post("/api/apps", headers=team["dev"], json={"name": "简易", "scene": "office"}).json()
    assert client.post(f"/api/apps/{simple['id']}/flow/validate", headers=team["dev"], json={"flow": {}}).status_code == 400


def test_validate_checks_deleted_references(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app = create_flow_app(client, team["dev"])
    flow = filled(blank_flow(), world)
    assert client.post(f"/api/apps/{app['id']}/flow/validate", headers=team["dev"], json={"flow": flow}).json()["ok"] is True
    node(flow, "知识库检索")["config"]["knowledgeBaseIds"] = ["不存在的库"]
    result = client.post(f"/api/apps/{app['id']}/flow/validate", headers=team["dev"], json={"flow": flow}).json()
    assert any("知识库已被删除" in item["message"] for item in result["issues"])


def test_permissions(client, team):
    app = create_flow_app(client, team["dev"])
    flow = client.get(f"/api/apps/{app['id']}/draft", headers=team["dev"]).json()["draft"]["flow"]
    assert client.post(f"/api/apps/{app['id']}/flow/validate", headers=team["user"], json={"flow": flow}).status_code == 403
    assert client.get(f"/api/apps/{app['id']}/draft", headers=team["user"]).status_code == 403
    other = make_user(client, team["admin"], "dev2", "developer", None)["headers"]
    assert client.post(f"/api/apps/{app['id']}/flow/validate", headers=other, json={"flow": flow}).status_code == 403


# ---------- 发布、版本对比、回滚 ----------

def publish(client, headers, app_id, note="v"):
    return client.post(f"/api/apps/{app_id}/publish", headers=headers, json={"note": note})


def test_publish_blocked_until_flow_is_valid(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app = create_flow_app(client, team["dev"])
    blocked = publish(client, team["dev"], app["id"])
    assert blocked.status_code == 409 and "流程还有问题" in blocked.json()["detail"]
    draft = client.get(f"/api/apps/{app['id']}/draft", headers=team["dev"]).json()["draft"]
    draft["flow"] = filled(draft["flow"], world)
    assert client.put(f"/api/apps/{app['id']}/draft", headers=team["dev"], json=draft).status_code == 200
    ok = publish(client, team["dev"], app["id"], "第一版")
    assert ok.status_code == 200, ok.text
    assert ok.json()["version"]["versionNo"] == 1


def test_graph_diff_rollback_and_moves_are_not_changes(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app = create_flow_app(client, team["dev"])
    draft = client.get(f"/api/apps/{app['id']}/draft", headers=team["dev"]).json()["draft"]
    draft["flow"] = filled(draft["flow"], world)
    client.put(f"/api/apps/{app['id']}/draft", headers=team["dev"], json=draft)
    assert publish(client, team["dev"], app["id"], "第一版").status_code == 200

    # 第二版：只挪位置 → 对比里没有变化
    moved = copy.deepcopy(draft)
    moved["flow"]["nodes"][1]["position"] = {"x": 999, "y": 999}
    client.put(f"/api/apps/{app['id']}/draft", headers=team["dev"], json=moved)
    assert publish(client, team["dev"], app["id"], "只挪位置").status_code == 200
    diff = client.get(f"/api/apps/{app['id']}/versions/2/diff", headers=team["dev"]).json()
    assert diff["changes"] == []

    # 第三版：改提示词、加一个节点和连线、删一条旧连线
    changed = copy.deepcopy(draft)
    user_message = next(item for item in changed["flow"]["nodes"][2]["config"]["messages"] if item["role"] == "user")
    user_message["text"] = "新的提示词 {{知识库检索.引用内容}}"
    changed["flow"]["nodes"].append(
        {"id": "extra", "type": "text_join", "title": "加签名", "config": {"template": "{{AI 对话.text}}\n—— 法务部"}}
    )
    changed["flow"]["edges"] = [item for item in changed["flow"]["edges"] if item["id"] != "llm-out-reply"]
    changed["flow"]["edges"] += [
        {"id": "a", "source": "llm", "target": "extra"},
        {"id": "b", "source": "extra", "target": "reply"},
    ]
    node(changed["flow"], "指定回复")["config"]["content"] = "{{加签名.文本}}"
    assert client.put(f"/api/apps/{app['id']}/draft", headers=team["dev"], json=changed).status_code == 200
    assert publish(client, team["dev"], app["id"], "加签名").status_code == 200
    changes = client.get(f"/api/apps/{app['id']}/versions/3/diff", headers=team["dev"]).json()["changes"]
    labels = {(item["label"], item["kind"]) for item in changes if "kind" in item}
    assert ("节点「加签名」", "added") in labels
    assert ("节点「AI 对话」· 提示词", "changed") in labels
    assert ("连线", "added") in labels and ("连线", "removed") in labels
    texts = " ".join(f"{item['before']} {item['after']}" for item in changes)
    assert "新增 AI 对话 → 加签名" in texts and "AI 对话 → 指定回复" in texts

    # 回滚到 v1：线上配置回到旧流程
    assert client.post(f"/api/apps/{app['id']}/versions/1/rollback", headers=team["dev"]).status_code == 200
    from app.app_versions import live_config

    live = live_config(app["id"])
    assert [item["id"] for item in live["flow"]["nodes"]] == ["start", "kb", "llm", "reply", "end"]


def test_chatflow_stateless_run_stays_closed(client, team, monkeypatch):
    """登录用户的无状态运行（/run）仍不开放 Chat Flow；分享链接和对外 API 从 B1 起开放（见 test_guest_run.py）。"""
    world = make_world(client, monkeypatch)
    app = create_flow_app(client, team["dev"])
    draft = client.get(f"/api/apps/{app['id']}/draft", headers=team["dev"]).json()["draft"]
    draft["flow"] = filled(draft["flow"], world)
    client.put(f"/api/apps/{app['id']}/draft", headers=team["dev"], json=draft)
    publish(client, team["dev"], app["id"])
    run = client.post(f"/api/apps/{app['id']}/run", headers=team["dev"], json={"fields": {}, "question": "你好"})
    assert "请在对话里使用" in run.text
    share = client.post(f"/api/apps/{app['id']}/share-links", headers=team["dev"], json={"name": "x"})
    assert share.status_code == 200 and share.json()["writeTools"] == "off"
    key = client.post(f"/api/apps/{app['id']}/api-keys", headers=team["dev"], json={"name": "x"})
    assert key.status_code == 200


def test_flow_templates_create_chatflow_apps(client, team):
    keys = {item["key"]: item for item in client.get("/api/app-templates", headers=team["dev"]).json()}
    assert keys["flow-report"]["type"] == "chatflow" and keys["flow-contract"]["type"] == "chatflow"
    created = client.post("/api/apps/from-template/flow-contract", headers=team["dev"], json={})
    assert created.status_code == 200, created.text
    draft = client.get(f"/api/apps/{created.json()['id']}/draft", headers=team["dev"]).json()["draft"]
    assert len(draft["flow"]["nodes"]) == 13 and draft["experience"]["allowUpload"] is True
