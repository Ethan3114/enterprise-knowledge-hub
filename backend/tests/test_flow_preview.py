"""B2：Chat Flow「AI 对话」节点的实时预览（preview 事件）。

约定：
  - AI 对话节点生成时，每收到一段模型文字就发一个 preview 事件；节点的第一段带 reset=True。
  - preview 只是「正在写的草稿」：不算进最终回答（token 事件），不落库，不进运行日志。
  - 分类、提取节点不发预览；配置了敏感词时不发预览（要整段替换后才能给人看）。
  - 评测（auto 模式）没有人在场，不发预览。
"""

from test_flow_run import FakeModel, answer_of, client, kinds, last_message, make_app, resume, send, team  # noqa: F401
from helpers import make_world


def previews(events):
    return [event for event in events if event["type"] == "preview"]


def run_until_outline(client, team, monkeypatch, *, edit=None):
    """跑「行业研究报告」到停在「确认大纲」，返回（运行号，对话号，填表之后的事件）。"""
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report", edit=edit)
    conversation_id, events = send(client, team["dev"], app_id, "写一份储能行业报告")
    run_id = next(event["runId"] for event in events if event["type"] == "input_required")
    events = resume(client, team["dev"], run_id, answer={"报告主题": "储能行业", "读者": "公司管理层", "篇幅": "3000 字"})
    return run_id, conversation_id, events


def test_llm_node_streams_preview_before_pausing(client, team, monkeypatch):
    run_id, conversation_id, events = run_until_outline(client, team, monkeypatch)
    drafts = previews(events)
    assert drafts, "AI 对话节点应该发出 preview 事件"
    assert drafts[0]["reset"] is True and all("reset" not in item for item in drafts[1:])
    assert {item["nodeId"] for item in drafts} == {"outline"}
    # 拼起来就是节点生成的全文；它们出现在「停下来等确认」之前
    assert "".join(item["text"] for item in drafts) == "大纲第1版"
    assert kinds(events).index("preview") < kinds(events).index("input_required")
    # 草稿不算最终回答，也不写进消息
    assert answer_of(events) == ""
    message = last_message(client, team["dev"], conversation_id)
    assert message["content"] == "" and message["status"] == "waiting"


def test_redo_restarts_the_preview_and_final_answer_is_unaffected(client, team, monkeypatch):
    run_id, conversation_id, _ = run_until_outline(client, team, monkeypatch)
    events = resume(client, team["dev"], run_id, choice="redo", note="多写一章")
    drafts = previews(events)
    assert drafts[0]["reset"] is True and "".join(item["text"] for item in drafts) == "大纲第2版"
    events = resume(client, team["dev"], run_id, choice="go")
    assert kinds(events)[-1] == "done"
    # 撰写全文节点也是 AI 对话节点，会预览；但最终回答只来自「指定回复」节点
    assert "".join(item["text"] for item in previews(events)) == "报告正文"
    final = answer_of(events)
    assert final.startswith("报告正文") and "参考资料" in final
    message = last_message(client, team["dev"], conversation_id)
    assert message["content"] == final


def test_preview_is_not_stored_in_the_run_log(client, team, monkeypatch):
    run_id, _, _ = run_until_outline(client, team, monkeypatch)
    run = client.get(f"/api/flow-runs/{run_id}", headers=team["dev"]).json()
    assert "preview" not in str(run)


def test_classify_and_extract_nodes_do_not_preview(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-contract")
    _, events = send(client, team["dev"], app_id, "审查这份采购合同：先款后货，无违约金上限")
    assert kinds(events)[-1] in ("done", "paused")
    nodes = {item["nodeId"] for item in previews(events)}
    assert nodes, "合同流程里有 AI 对话节点（风险清单），应该有预览"
    assert not nodes & {"classify", "extract"}


def test_sensitive_words_disable_preview(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    app_id = make_app(client, team["dev"], world, "flow-report")
    draft = client.get(f"/api/apps/{app_id}/draft", headers=team["dev"]).json()["draft"]
    draft["security"]["sensitiveWords"] = ["机密"]
    assert client.put(f"/api/apps/{app_id}/draft", headers=team["dev"], json=draft).status_code == 200
    assert client.post(f"/api/apps/{app_id}/publish", headers=team["dev"], json={"note": "v2"}).status_code == 200
    _, events = send(client, team["dev"], app_id, "写一份储能行业报告")
    run_id = next(event["runId"] for event in events if event["type"] == "input_required")
    events = resume(client, team["dev"], run_id, answer={"报告主题": "储能行业", "读者": "公司管理层", "篇幅": "3000 字"})
    assert kinds(events)[-1] == "paused" and previews(events) == []


def test_evaluation_runs_do_not_preview(client, team, monkeypatch):
    from app.flow_exec_common import ExecContext, stream_model

    class Ctx:
        auto = True
        state = {"settings": {"security": {"sensitiveWords": []}}, "usage": {}}

    world = make_world(client, monkeypatch)
    FakeModel(monkeypatch)
    generator = stream_model(Ctx(), world.llm_id, "", "请给出分章节的报告大纲", temperature=0.2, max_tokens=None, preview_node="outline")
    events = []
    try:
        while True:
            events.append(next(generator))
    except StopIteration as done:
        assert done.value == "大纲第1版"
    assert events == []
