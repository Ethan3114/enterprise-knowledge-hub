"""循环，以及从一个节点拉出两条线再汇合。

分三块：
  1. 校验：哪些画法能发布、哪些要拦下来（循环连回、循环体与「完成后」分开、变量只在该用的地方用）；
  2. 循环运行：多文件逐份处理、拆分方式、超上限、空内容、循环体里停下来等人再接着跑、总步数保险丝；
  3. 两条线：法务和财务都跑完，再把意见拼在一起。
"""

import threading
import time

import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import SystemMessage

from app import clients, flow_engine
from app.errors import AppError
from app.flow_diff import diff_flows
from app.flow_exec_loop import split_items
from app.flow_schema import normalize_flow
from app.flow_templates import _edge, _flow, _node
from app.flow_templates_batch import batch_contract_flow, parallel_review_flow
from app.flow_validate import validate_flow
from app.main import create_app

from helpers import admin_headers, make_department, make_user, make_world, read_events


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def team(client):
    admin = admin_headers(client)
    dept = make_department(client, admin, "法务部")
    return {"admin": admin, "dev": make_user(client, admin, "dev", "developer", dept["id"])["headers"]}


# ---------- 小工具 ----------


def errors_of(flow: dict) -> list[str]:
    return [item["message"] for item in validate_flow(normalize_flow(flow)) if item["level"] == "error"]


def with_model(flow: dict, model_id: str = "m1") -> dict:
    for node in flow["nodes"]:
        if node["type"] in ("llm", "classify", "extract"):
            node["config"]["modelConfigId"] = model_id
    return flow


def llm(node_id: str, title: str, prompt: str = "{{开始.用户问题}}") -> dict:
    return _node(node_id, "llm", title, 0, 0, prompt=prompt)


def loop_flow(body_nodes=None, body_edges=None, **overrides) -> dict:
    """最小的循环流程：开始 → 循环(体：AI 对话 → 连回；完成后：回复 → 结束)。"""
    config = {"source": "{{开始.用户问题}}", "split": "lines", "collect": "{{处理一项.回答}}", **overrides}
    nodes = [
        _node("start", "start", "开始", 0, 0), _node("loop", "loop", "逐项处理", 0, 0, **config),
        llm("work", "处理一项", "{{逐项处理.当前项}}"),
        _node("reply", "reply", "汇总", 0, 0, content="{{逐项处理.结果}}"), _node("end", "end", "结束", 0, 0),
    ]
    edges = [
        _edge("start", "loop"), _edge("loop", "work", "body"), _edge("work", "loop"),
        _edge("loop", "reply", "done"), _edge("reply", "end"),
    ]
    return with_model(_flow(nodes + (body_nodes or []), edges + (body_edges or [])))


def say(messages: list[str], needle: str) -> bool:
    return any(needle in item for item in messages)


# ---------- 1. 校验：循环 ----------


def test_templates_and_minimal_flows_are_valid():
    assert errors_of(with_model(batch_contract_flow())) == []
    assert errors_of(with_model(parallel_review_flow())) == []
    assert errors_of(loop_flow()) == []


def test_loop_body_must_connect_back_and_done_must_not(client):
    flow = loop_flow()
    flow["edges"] = [edge for edge in flow["edges"] if edge["id"] != "work-out-loop"] + [_edge("work", "reply")]
    assert say(errors_of(flow), "没有连回")

    flow = loop_flow(body_edges=[_edge("reply", "loop")])
    flow["edges"] = [edge for edge in flow["edges"] if edge["id"] != "reply-out-end"] + [_edge("reply", "end")]
    assert say(errors_of(flow), "「完成后」那边又连回了循环")


def test_loop_body_and_done_side_cannot_share_nodes_or_nest(client):
    shared = loop_flow(body_nodes=[_node("tail", "text_join", "共用", 0, 0, template="x")],
                       body_edges=[_edge("work", "tail"), _edge("tail", "loop"), _edge("reply", "tail")])
    shared["edges"] = [edge for edge in shared["edges"] if edge["id"] not in ("work-out-loop", "reply-out-end")]
    shared["edges"].append(_edge("tail", "end"))
    messages = errors_of(shared)
    assert say(messages, "既在") and say(messages, "「完成后」那边")

    nested = loop_flow(
        body_nodes=[_node("inner", "loop", "内层", 0, 0, source="{{开始.用户问题}}", split="lines")],
        body_edges=[_edge("work", "inner"), _edge("inner", "work", "body"), _edge("inner", "loop", "done")],
    )
    nested["edges"] = [edge for edge in nested["edges"] if edge["id"] != "work-out-loop"]
    assert say(errors_of(nested), "暂不支持循环套循环")


def test_loop_variables_only_where_they_make_sense():
    flow = loop_flow()
    next(node for node in flow["nodes"] if node["id"] == "reply")["config"]["content"] = "{{逐项处理.当前项}}"
    assert say(errors_of(flow), "只能在循环体里用")

    flow = loop_flow()
    next(node for node in flow["nodes"] if node["id"] == "work")["config"]["prompt"] = "{{逐项处理.结果}}"
    assert say(errors_of(flow), "要等循环全部结束后才有")

    flow = loop_flow()
    next(node for node in flow["nodes"] if node["id"] == "loop")["config"]["source"] = "{{处理一项.回答}}"
    assert say(errors_of(flow), "处理一项")  # 要处理的内容在循环开始前就要有，不能引用循环体里的节点


def test_loop_needs_source_and_separator_and_both_exits():
    assert say(errors_of(loop_flow(source="")), "还没填要处理的内容")
    assert say(errors_of(loop_flow(split="separator", separator="")), "还没填分隔符")
    flow = loop_flow()
    flow["edges"] = [edge for edge in flow["edges"] if edge["id"] != "loop-done-reply"]
    assert say(errors_of(flow), "「完成后」出口还没有接下一个节点")


def test_back_edges_from_other_nodes_still_forbidden():
    flow = _flow(
        [_node("start", "start", "开始", 0, 0), llm("a", "甲"), llm("b", "乙"), _node("end", "end", "结束", 0, 0)],
        [_edge("start", "a"), _edge("a", "b"), _edge("b", "a"), _edge("b", "end")],
    )
    assert say(errors_of(with_model(flow)), "绕圈")


# ---------- 2. 拆分 ----------


def test_split_items_modes():
    assert [item["text"] for item in split_items("甲\n\n乙 \n  \n丙", "lines", "", [])] == ["甲", "乙", "丙"]
    assert [item["text"] for item in split_items("第一段\n第二行\n\n第二段", "blocks", "", [])] == ["第一段\n第二行", "第二段"]
    assert [item["text"] for item in split_items("a;b; ;c", "separator", ";", [])] == ["a", "b", "c"]
    assert [item["text"] for item in split_items('["a", {"k": 1}, "c"]', "json", "", [])] == ["a", '{"k": 1}', "c"]
    assert split_items("", "lines", "", []) == []
    assert split_items("甲\n乙", "lines", "", [])[1]["name"] == "第 2 项"
    with pytest.raises(AppError, match="JSON"):
        split_items("不是 json", "json", "", [])
    with pytest.raises(AppError, match="JSON 数组"):
        split_items('{"a": 1}', "json", "", [])
    with pytest.raises(AppError, match="分隔符"):
        split_items("x", "separator", "", [])


def test_split_files_uses_real_file_names_not_brackets_in_the_text():
    text = "【合同甲.txt】\n【甲方】某公司\n付款：先款后货\n\n【合同乙.txt】\n乙方：某某公司"
    items = split_items(text, "files", "", ["合同甲.txt", "合同乙.txt"])
    assert [item["name"] for item in items] == ["合同甲.txt", "合同乙.txt"]
    assert items[0]["text"] == "【甲方】某公司\n付款：先款后货" and items[1]["text"] == "乙方：某某公司"
    # 没有文件名对得上（比如直接在聊天里粘贴的文字）时，整段当作一项
    assert split_items("随便一段文字", "files", "", []) == [{"name": "全文", "text": "随便一段文字"}]


# ---------- 3. 运行用的假模型和应用 ----------


class Script:
    """记录每次收到的提示词；可以让每次调用变慢、或在提示词含某个词时失败。"""

    def __init__(self, monkeypatch, *, delay: float = 0.0, fail_on: str = ""):
        self.prompts: list[str] = []
        self.lock = threading.Lock()
        self.delay, self.fail_on = delay, fail_on
        monkeypatch.setattr(clients, "stream_answer", self._stream)

    def _stream(self, provider, model, messages, usage, *, temperature=0.2, max_tokens=None):
        prompt = messages[-1].content
        with self.lock:
            self.prompts.append(prompt)
        if self.delay:
            time.sleep(self.delay)
        if self.fail_on and self.fail_on in prompt:
            raise RuntimeError("模型临时故障")
        usage.update({"input_tokens": 10, "output_tokens": 5})
        yield "意见：" + prompt.replace("\n", " ")[:24]


def make_app(client, headers, world, flow: dict | None = None, template: str | None = None) -> str:
    if template:
        app_id = client.post(f"/api/apps/from-template/{template}", headers=headers, json={}).json()["id"]
    else:
        app_id = client.post("/api/apps", headers=headers, json={"name": "B5", "scene": "report", "type": "chatflow"}).json()["id"]
    draft = client.get(f"/api/apps/{app_id}/draft", headers=headers).json()["draft"]
    if flow is not None:
        draft["flow"] = flow
    for node in draft["flow"]["nodes"]:
        if "modelConfigId" in node["config"]:
            node["config"]["modelConfigId"] = world.llm_id
    response = client.put(f"/api/apps/{app_id}/draft", headers=headers, json=draft)
    assert response.status_code == 200, response.text
    published = client.post(f"/api/apps/{app_id}/publish", headers=headers, json={"note": "v1"})
    assert published.status_code == 200, published.text
    return app_id


def send(client, headers, app_id, question="开始", **extra):
    conversation_id = client.post(f"/api/apps/{app_id}/conversations", headers=headers).json()["id"]
    response = client.post(f"/api/conversations/{conversation_id}/messages", headers=headers, json={"content": question, **extra})
    assert response.status_code == 200, response.text
    return conversation_id, read_events(response)


def upload(client, headers, name: str, text: str) -> str:
    response = client.post("/api/uploads", headers=headers, files={"file": (name, text.encode(), "text/plain")})
    assert response.status_code == 200, response.text
    return response.json()["id"]


def final_steps(events) -> list[dict]:
    latest: dict[str, dict] = {}
    for event in events:
        if event["type"] == "step":
            latest[event["id"]] = event
    return list(latest.values())


def answer_of(events) -> str:
    return "".join(event["text"] for event in events if event["type"] == "token")


# ---------- 3. 循环运行 ----------


def test_batch_contract_template_reviews_each_file_separately(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    model = Script(monkeypatch)
    app_id = make_app(client, team["dev"], world, template="flow-batch-contract")
    ids = [upload(client, team["dev"], f"合同{name}.txt", f"{name}方合同：付款条款{name}") for name in "甲乙丙"]

    _, events = send(client, team["dev"], app_id, "请审校", upload_ids=ids)

    assert events[-1]["type"] == "done"
    # 模型被叫了 3 次，每次只看到一份合同
    assert len(model.prompts) == 3
    for prompt, name in zip(model.prompts, "甲乙丙"):
        assert f"合同名称：合同{name}.txt" in prompt and f"付款条款{name}" in prompt
        assert sum(f"付款条款{other}" in prompt for other in "甲乙丙") == 1
    answer = answer_of(events)
    assert "共审校 3 份合同" in answer
    assert all(f"【合同{name}.txt】" in answer for name in "甲乙丙")
    # 步骤：循环进出 4 次（3 项 + 收尾），AI 对话 3 次，且每一轮都标了第几项
    steps = final_steps(events)
    loop_details = [item["detail"] for item in steps if item["nodeType"] == "loop"]
    assert loop_details[0].startswith("第 1/3 项：合同甲.txt") and loop_details[-1].startswith("全部处理完")
    assert sum(item["nodeType"] == "llm" for item in steps) == 3
    assert all(item["status"] == "done" for item in steps)


def test_loop_over_limit_empty_and_collect_blank(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    Script(monkeypatch)
    app_id = make_app(client, team["dev"], world, flow=loop_flow(maxItems=2))

    _, events = send(client, team["dev"], app_id, "甲\n乙\n丙")
    assert events[-1]["type"] == "error" and "超过了" in events[-1]["message"] and "上限 2 项" in events[-1]["message"]

    app_id = make_app(client, team["dev"], world, flow=loop_flow(split="separator", separator="x"))
    _, events = send(client, team["dev"], app_id, "xx")  # 拆出来全是空的 → 0 项
    assert events[-1]["type"] == "done", events[-1]
    assert any(item["nodeType"] == "loop" and "没有要处理的内容" in item["detail"] for item in final_steps(events))
    assert not any(item["nodeType"] == "llm" for item in final_steps(events))


def test_loop_pauses_for_a_person_inside_the_body_and_resumes(client, team, monkeypatch):
    """循环体里有「用户选择」：每一项都停下来问一次，答完接着处理下一项，进度存在数据库里。"""
    world = make_world(client, monkeypatch)
    Script(monkeypatch)
    flow = _flow(
        [
            _node("start", "start", "开始", 0, 0),
            _node("loop", "loop", "逐行确认", 0, 0, source="{{开始.用户问题}}", split="lines",
                  collect="{{确认这一项.选择}}：{{逐行确认.当前项}}"),
            _node("pick", "choice", "确认这一项", 0, 0, prompt="处理「{{逐行确认.当前项}}」吗？",
                  options=[{"id": "ok", "label": "通过"}, {"id": "skip", "label": "跳过"}]),
            _node("reply", "reply", "汇总", 0, 0, content="{{逐行确认.结果}}"),
            _node("end", "end", "结束", 0, 0),
        ],
        [
            _edge("start", "loop"), _edge("loop", "pick", "body"), _edge("pick", "loop", "ok"), _edge("pick", "loop", "skip"),
            _edge("loop", "reply", "done"), _edge("reply", "end"),
        ],
    )
    app_id = make_app(client, team["dev"], world, flow=flow)
    _, events = send(client, team["dev"], app_id, "甲\n乙\n丙")
    answers = ["ok", "skip", "ok"]
    for index, choice in enumerate(answers):
        asked = next(event for event in events if event["type"] == "input_required")
        assert f"处理「{'甲乙丙'[index]}」吗？" == asked["prompt"]
        response = client.post(f"/api/runs/{asked['runId']}/resume", headers=team["dev"], json={"choice": choice})
        events = read_events(response)
    assert events[-1]["type"] == "done"
    assert answer_of(events) == "通过：甲\n\n---\n\n跳过：乙\n\n---\n\n通过：丙"


def test_runaway_flow_is_stopped_by_the_step_limit(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    Script(monkeypatch)
    monkeypatch.setattr(flow_engine, "MAX_FLOW_STEPS", 6)
    app_id = make_app(client, team["dev"], world, flow=loop_flow())
    _, events = send(client, team["dev"], app_id, "\n".join(f"项{number}" for number in range(1, 9)))
    assert events[-1]["type"] == "error" and "已经跑了 6 步" in events[-1]["message"]


def test_loop_cannot_be_debugged_alone(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = make_app(client, team["dev"], world, flow=loop_flow())
    flow = loop_flow()
    response = client.post(
        f"/api/apps/{app_id}/flow/debug-node", headers=team["dev"], json={"flow": flow, "nodeId": "loop"}
    )
    assert response.status_code == 400 and "整体运行" in response.text


def test_two_reviews_both_finish_before_the_reply(client, team, monkeypatch):
    """从一个节点拉出两条线：两边都跑完，拼接节点才开始。"""
    world = make_world(client, monkeypatch)
    model = Script(monkeypatch)
    app_id = make_app(client, team["dev"], world, template="flow-parallel-review")
    _, events = send(client, team["dev"], app_id, "我们打算先款后货采购一批设备")
    assert events[-1]["type"] == "done"
    assert len(model.prompts) == 2
    answer = answer_of(events)
    assert "【法务意见】" in answer and "【财务意见】" in answer
    order = [(event["nodeId"], event["status"]) for event in events if event["type"] == "step"]
    join_start = next(index for index, item in enumerate(order) if item[0] == "merge")
    for branch in ("legal", "finance"):
        assert order.index((branch, "done")) < join_start


def test_one_review_failing_stops_before_the_merge(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    Script(monkeypatch, fail_on="财务角度")
    app_id = make_app(client, team["dev"], world, template="flow-parallel-review")
    _, events = send(client, team["dev"], app_id, "方案")
    assert events[-1]["type"] == "error" and "财务审查" in events[-1]["message"]
    steps = final_steps(events)
    assert next(item for item in steps if item["nodeId"] == "finance")["status"] == "failed"
    assert not any(item["nodeId"] == "merge" and item["status"] == "done" for item in steps)


# ---------- 5. 其它 ----------


def test_diff_and_templates_know_the_new_nodes(client, team, monkeypatch):
    before = loop_flow()
    after = loop_flow(maxItems=5, split="blocks")
    changes = diff_flows(normalize_flow(before), normalize_flow(after), {"kb": {}, "model": {}, "tool": {}})
    labels = {item["label"] for item in changes}
    assert any("最多处理几项" in label for label in labels) and any("拆分方式" in label for label in labels)
    shown = {item["label"]: item["after"] for item in changes}
    assert any(value == "每段（空行隔开）一项" for value in shown.values())

    keys = {item["key"] for item in client.get("/api/app-templates", headers=team["dev"]).json()}
    assert {"flow-batch-contract", "flow-parallel-review"} <= keys


def test_old_saved_run_state_without_loops_key_still_works(client, team, monkeypatch):
    """B5 之前存下来的运行状态没有 loops 字段，循环节点也要能接着跑。"""
    from app.flow_exec_common import ExecContext
    from app.flow_exec_loop import run_loop
    from app.flow_vars import VariablePool

    flow = normalize_flow(loop_flow())
    state = {"flow": flow, "attachmentNames": [], "pool": {}}
    ctx = ExecContext(plan=None, state=state, pool=VariablePool(flow, "", state["pool"]))
    loop = next(node for node in flow["nodes"] if node["type"] == "loop")
    loop["config"]["source"] = "甲\n乙"
    generator = run_loop(ctx, loop)
    with pytest.raises(StopIteration) as stop:
        next(generator)
    assert stop.value.value.handle == "body" and state["loops"]["loop"]["items"][0]["text"] == "甲"


def test_usage_counting_is_safe_across_threads():
    from app.flow_exec_common import ExecContext, add_usage

    state = {"usage": {"input_tokens": 0, "output_tokens": 0}}
    ctx = ExecContext(plan=None, state=state, pool=None)

    def work():
        for _ in range(500):
            add_usage(ctx, {"input_tokens": 2, "output_tokens": 1})

    threads = [threading.Thread(target=work) for _ in range(8)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert state["usage"] == {"input_tokens": 8000, "output_tokens": 4000}
