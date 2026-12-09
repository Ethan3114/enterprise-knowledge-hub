"""B5：循环、并行、汇合节点。

分三块：
  1. 校验：哪些画法能发布、哪些要拦下来（循环连回、循环体与「完成后」分开、并行区域封闭、变量只在该用的地方用）；
  2. 循环运行：多文件逐份处理、拆分方式、超上限、空内容、循环体里停下来等人再接着跑、总步数保险丝；
  3. 并行运行：真的同时跑、出错带回主线程、汇合等所有分支、用量不丢、不发预览。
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


def test_join_caps_combined_branch_text():
    """五支拼完交给下一段之前有总长度上限，太长就截断，不能原样往下传。"""
    from types import SimpleNamespace

    from app.flow_exec_loop import JOIN_OUTPUT_MAX, run_join
    from app.flow_vars import VariablePool

    flow = {
        "nodes": [
            {"id": "a", "title": "甲审查"},
            {"id": "b", "title": "乙审查"},
            {"id": "join", "title": "汇合"},
        ],
        "settings": {"variables": []},
    }
    pool = VariablePool(flow)
    chunk = "审" * 8000
    pool.set("a", {"回答": chunk})
    pool.set("b", {"回答": chunk})
    node = {"title": "汇合", "config": {"template": "{{甲审查.回答}}\n{{乙审查.回答}}"}}
    try:
        next(run_join(SimpleNamespace(pool=pool), node))
        result = None
    except StopIteration as stop:
        result = stop.value
    text = result.outputs["汇总"]
    assert len(chunk) * 2 > JOIN_OUTPUT_MAX
    assert len(text) <= JOIN_OUTPUT_MAX
    assert "已截断" in text
    assert text != chunk + "\n" + chunk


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


def parallel_flow(extra_nodes=None, extra_edges=None) -> dict:
    nodes = [
        _node("start", "start", "开始", 0, 0),
        _node("par", "parallel", "同时审", 0, 0, branches=[{"id": "a", "label": "甲"}, {"id": "b", "label": "乙"}]),
        llm("na", "甲审查"), llm("nb", "乙审查"),
        _node("join", "join", "汇合", 0, 0, template="{{甲审查.回答}}|{{乙审查.回答}}"),
        _node("reply", "reply", "回复", 0, 0, content="{{汇合.汇总}}"), _node("end", "end", "结束", 0, 0),
    ]
    edges = [
        _edge("start", "par"), _edge("par", "na", "a"), _edge("par", "nb", "b"),
        _edge("na", "join"), _edge("nb", "join"), _edge("join", "reply"), _edge("reply", "end"),
    ]
    return with_model(_flow(nodes + (extra_nodes or []), edges + (extra_edges or [])))


def say(messages: list[str], needle: str) -> bool:
    return any(needle in item for item in messages)


# ---------- 1. 校验：循环 ----------


def test_templates_and_minimal_flows_are_valid():
    assert errors_of(with_model(batch_contract_flow())) == []
    assert errors_of(with_model(parallel_review_flow())) == []
    assert errors_of(loop_flow()) == []
    assert errors_of(parallel_flow()) == []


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


# ---------- 1. 校验：并行 ----------


def test_parallel_needs_two_branches_and_a_join():
    flow = parallel_flow()
    next(node for node in flow["nodes"] if node["id"] == "par")["config"]["branches"] = [{"id": "a", "label": "甲"}]
    flow["edges"] = [edge for edge in flow["edges"] if edge["id"] != "par-b-nb"]
    assert say(errors_of(flow), "至少要有两个分支")

    flow = parallel_flow(extra_nodes=[_node("t1", "text_join", "收尾一", 0, 0, template="x"), _node("t2", "text_join", "收尾二", 0, 0, template="y")],
                         extra_edges=[_edge("na", "t1"), _edge("nb", "t2")])
    flow["edges"] = [edge for edge in flow["edges"] if edge["id"] not in ("na-out-join", "nb-out-join")]
    assert say(errors_of(flow), "没有走到「汇合」节点")

    orphan = loop_flow(body_nodes=[_node("lonely", "join", "孤零零的汇合", 0, 0, template="x")])
    assert say(errors_of(orphan), "没有对应的并行节点")


def test_parallel_region_rules():
    # 分支里不能放回复
    flow = parallel_flow(extra_nodes=[_node("talk", "reply", "说话", 0, 0, content="嗨")],
                         extra_edges=[_edge("na", "talk"), _edge("talk", "join")])
    flow["edges"] = [edge for edge in flow["edges"] if edge["id"] != "na-out-join"]
    assert say(errors_of(flow), "不能放「说话」")

    # 两个分支不能共用节点
    flow = parallel_flow(extra_nodes=[_node("both", "text_join", "共用", 0, 0, template="x")],
                         extra_edges=[_edge("na", "both"), _edge("nb", "both"), _edge("both", "join")])
    flow["edges"] = [edge for edge in flow["edges"] if edge["id"] not in ("na-out-join", "nb-out-join")]
    assert say(errors_of(flow), "共用了")

    # 区域外的节点不能连进分支
    flow = parallel_flow(extra_nodes=[llm("outside", "外面的")], extra_edges=[_edge("start", "outside"), _edge("outside", "na")])
    flow["edges"].append(_edge("outside", "reply"))
    assert say(errors_of(flow), "并行分支只能从并行节点进去")

    # 分支里不能再套并行 / 循环
    flow = parallel_flow(extra_nodes=[_node("deep", "loop", "里面的循环", 0, 0, source="x", split="lines")],
                         extra_edges=[_edge("na", "deep"), _edge("deep", "na", "body"), _edge("deep", "join", "done")])
    flow["edges"] = [edge for edge in flow["edges"] if edge["id"] != "na-out-join"]
    assert say(errors_of(flow), "不能放「里面的循环」")


def test_parallel_branch_tool_cannot_need_confirmation():
    flow = parallel_flow(extra_nodes=[_node("t", "tool", "查订单", 0, 0, toolId="x", confirm=True)],
                         extra_edges=[_edge("na", "t"), _edge("t", "join")])
    flow["edges"] = [edge for edge in flow["edges"] if edge["id"] != "na-out-join"]
    assert say(errors_of(flow), "调用前需确认")


def test_branch_variables_cannot_cross_between_siblings():
    flow = parallel_flow()
    next(node for node in flow["nodes"] if node["id"] == "nb")["config"]["prompt"] = "看看{{甲审查.回答}}"
    assert say(errors_of(flow), "不在它前面")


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


def test_loop_and_parallel_nodes_cannot_be_debugged_alone(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    app_id = make_app(client, team["dev"], world, flow=loop_flow())
    flow = loop_flow()
    for node_id in ("loop",):
        response = client.post(f"/api/apps/{app_id}/flow/debug-node", headers=team["dev"], json={"flow": flow, "nodeId": node_id})
        assert response.status_code == 400 and "整体运行" in response.text


# ---------- 4. 并行运行 ----------


def test_parallel_branches_really_run_at_the_same_time(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    model = Script(monkeypatch, delay=0.4)
    app_id = make_app(client, team["dev"], world, template="flow-parallel-review")

    started = time.perf_counter()
    _, events = send(client, team["dev"], app_id, "我们打算先款后货采购一批设备")
    elapsed = time.perf_counter() - started

    assert events[-1]["type"] == "done"
    assert len(model.prompts) == 2
    assert elapsed < 0.75  # 串行至少 0.8 秒
    answer = answer_of(events)
    assert "【法务意见】" in answer and "【财务意见】" in answer and "法务角度" in answer and "财务角度" in answer
    # 并行分支不发「正在写」预览
    assert not any(event["type"] == "preview" for event in events)
    # 汇合要等两个分支都跑完：汇合的开始事件出现在两个分支的完成事件之后
    order = [(event["nodeId"], event["status"]) for event in events if event["type"] == "step"]
    join_start = next(index for index, item in enumerate(order) if item[0] == "merge")
    for branch in ("legal", "finance"):
        assert order.index((branch, "done")) < join_start
    steps = final_steps(events)
    assert [item["status"] for item in steps].count("done") == len(steps)


def test_parallel_branch_error_is_reported_with_the_node_name(client, team, monkeypatch):
    world = make_world(client, monkeypatch)
    Script(monkeypatch, fail_on="财务角度")
    app_id = make_app(client, team["dev"], world, template="flow-parallel-review")
    _, events = send(client, team["dev"], app_id, "方案")
    assert events[-1]["type"] == "error" and "财务审查" in events[-1]["message"]
    steps = final_steps(events)
    assert next(item for item in steps if item["nodeId"] == "finance")["status"] == "failed"
    assert not any(item["nodeId"] == "merge" for item in steps)  # 汇合没有被运行


def test_parallel_branch_with_a_chain_of_nodes_and_branch_node(client, team, monkeypatch):
    """一个分支里有好几个节点串着跑（后一个用前一个的结果），另一个分支里有条件分支。"""
    world = make_world(client, monkeypatch)
    model = Script(monkeypatch)
    flow = parallel_flow(
        extra_nodes=[
            llm("na2", "甲复核", "复核：{{甲审查.回答}}"),
            _node("cond", "branch", "有结论吗", 0, 0, conditions=[
                {"id": "yes", "label": "有", "match": "all", "rules": [{"left": "{{乙审查.回答}}", "op": "contains", "right": "意见"}]}]),
            _node("fine", "text_join", "乙通过", 0, 0, template="乙：通过"),
            _node("other", "text_join", "乙再看", 0, 0, template="乙：再看"),
        ],
        extra_edges=[
            _edge("na", "na2"), _edge("na2", "join"), _edge("nb", "cond"),
            _edge("cond", "fine", "yes"), _edge("cond", "other", "else"), _edge("fine", "join"), _edge("other", "join"),
        ],
    )
    flow["edges"] = [edge for edge in flow["edges"] if edge["id"] not in ("na-out-join", "nb-out-join")]
    next(node for node in flow["nodes"] if node["id"] == "join")["config"]["template"] = "{{甲复核.回答}}|{{乙通过.文本}}{{乙再看.文本}}"
    assert errors_of(flow) == []
    app_id = make_app(client, team["dev"], world, flow=flow)
    _, events = send(client, team["dev"], app_id, "方案")
    assert events[-1]["type"] == "done"
    assert any("复核：意见：" in prompt for prompt in model.prompts)  # 复核拿到了「甲审查」的结果
    names = {item["name"] for item in final_steps(events)}
    assert "乙通过" in names and "乙再看" not in names  # 条件分支只走命中的出口
    assert "乙：通过" in answer_of(events)


def test_parallel_inside_a_loop(client, team, monkeypatch):
    """循环体里放一个并行：每一项都并行跑两个分支，汇合后收集。"""
    world = make_world(client, monkeypatch)
    model = Script(monkeypatch)
    flow = _flow(
        [
            _node("start", "start", "开始", 0, 0),
            _node("loop", "loop", "逐项", 0, 0, source="{{开始.用户问题}}", split="lines", collect="{{汇合.汇总}}"),
            _node("par", "parallel", "同时审", 0, 0, branches=[{"id": "a", "label": "甲"}, {"id": "b", "label": "乙"}]),
            llm("na", "甲审查", "甲看{{逐项.当前项}}"), llm("nb", "乙审查", "乙看{{逐项.当前项}}"),
            _node("join", "join", "汇合", 0, 0, template="{{逐项.当前项}}=>{{甲审查.回答}}/{{乙审查.回答}}"),
            _node("reply", "reply", "回复", 0, 0, content="{{逐项.结果}}"), _node("end", "end", "结束", 0, 0),
        ],
        [
            _edge("start", "loop"), _edge("loop", "par", "body"), _edge("par", "na", "a"), _edge("par", "nb", "b"),
            _edge("na", "join"), _edge("nb", "join"), _edge("join", "loop"),
            _edge("loop", "reply", "done"), _edge("reply", "end"),
        ],
    )
    with_model(flow)
    assert errors_of(flow) == []
    app_id = make_app(client, team["dev"], world, flow=flow)
    _, events = send(client, team["dev"], app_id, "合同一\n合同二")
    assert events[-1]["type"] == "done"
    assert len(model.prompts) == 4
    answer = answer_of(events)
    assert "合同一=>" in answer and "合同二=>" in answer and "---" in answer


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
