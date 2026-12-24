"""评测执行：对应用的某个版本（或当前草稿）逐题提问、收集回答、打分、汇总。

怎么「提问」：直接调用和真人使用同一套回答引擎（app_engine._iter_stateless），所以评出来的就是真实表现。
  - 日志记在 eval 渠道里，不会混进运营看板和业务日志；
  - Agent 应用走「演示模式」：需要确认的工具只演示、不真正执行，评测不会真的去建工单。
几道题并发跑（默认 3 个一起），一道题出错不影响别的题。
"""

import hashlib
import json
import os
import threading
from concurrent.futures import ThreadPoolExecutor

from . import eval_store
from .app_engine import _iter_stateless
from .app_schema import validate_draft
from .app_store import get_app
from .app_versions import get_version, set_eval_summary
from .auth import User
from .errors import AppError, redact
from .eval_scoring import CaseRun, case_passed, check_rules, run_judge
from .store import get_model_bundle



def _concurrency() -> int:
    try:
        return max(1, int(os.environ.get("HUB_EVAL_CONCURRENCY", "3")))
    except ValueError:
        return 3


# 测试里设成 "1" 让评测在请求里同步跑完，不开后台线程。
SYNC_ENV = "HUB_EVAL_SYNC"


def config_hash(config: dict) -> str:
    """配置的指纹：先补成完整格式再按固定顺序序列化，同一份配置不管怎么来的指纹都一样。"""
    canonical = json.dumps(validate_draft(config), ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:16]


def _config_for(app: dict, version_no: int) -> dict:
    """要评的配置：版本号 0 是当前草稿，其余是那个历史版本（不可变）。"""
    if version_no == 0:
        return app["draft"]
    row = get_version(app["id"], version_no)
    if row is None:
        raise AppError("版本不存在", 404)
    return validate_draft(json.loads(row["config"]))


def ask_once(app: dict, config: dict, version_no: int, case: dict, user: User) -> CaseRun:
    """用这份配置回答一道题，把过程里的结果收集成 CaseRun。出错也不抛，记在 run.error 里。"""
    run = CaseRun()
    steps: dict[str, dict] = {}
    try:
        events = _iter_stateless(
            app, config, question=case["input"], fields=case["fields"], knowledge_base_ids=None,
            model_config_id=None, previous=("", ""), user=user, log_prefix="【评测】", channel="eval",
            app_version=version_no,
        )
        pieces: list[str] = []
        for event in events:
            kind = event.get("type")
            if kind == "token":
                pieces.append(event["text"])
            elif kind == "citations":
                run.citations = event.get("items", [])
            elif kind == "step":
                steps[event["id"]] = event
            elif kind == "handoff":
                run.handoff = True
            elif kind == "error":
                run.error = event.get("message", "回答出错")
            elif kind == "done":
                run.prompt_tokens = int(event.get("promptTokens") or 0)
                run.completion_tokens = int(event.get("completionTokens") or 0)
                run.duration_ms = int(event.get("durationMs") or 0)
        run.answer = "".join(pieces).strip()
    except AppError as error:
        run.error = error.message
    except Exception as error:  # noqa: BLE001 - 一道题出错不能拖垮整次评测
        run.error = redact(str(error))
    for step in steps.values():
        if step.get("kind") == "tool" and step.get("status") != "running":
            run.tools.append(step["name"])
        if step.get("kind") == "tool" and step["name"] == "转人工":
            run.handoff = True
        if step.get("nodeId") and step.get("nodeStatus") == "succeeded":
            run.visited_nodes.append(step["nodeId"])
            if step.get("handle"):
                run.branch_decisions[step["nodeId"]] = str(step["handle"])
    return run


def judge_model(config: dict):
    """裁判用哪个模型：应用自己配置的对话模型。没有可用模型就返回 None（这次只跑规则指标）。"""
    model_id = config["model"]["modelConfigId"]
    if not model_id:
        # Chat Flow 没有应用级模型：用流程里第一个 AI 节点选的模型。
        model_id = next((node["config"].get("modelConfigId") for node in config.get("flow", {}).get("nodes", [])
                         if node["type"] in ("llm", "classify", "extract") and node["config"].get("modelConfigId")), None)
    bundle = get_model_bundle(model_id) if model_id else None
    if bundle is None or bundle[1]["capability"] != "llm" or not bundle[0]["api_key"]:
        return None
    return bundle


def evaluate_case(app: dict, config: dict, version_no: int, case: dict, user: User, judge_mode: str) -> dict:
    """跑一道题并打分，返回要存的一条结果。"""
    run = ask_once(app, config, version_no, case, user)
    checks = check_rules(case["assertions"], run)
    judge = None
    tokens = run.tokens
    if judge_mode != "off" and case["expected"] and not run.error:
        bundle = judge_model(config)
        if bundle is None:
            judge = {"score": None, "reason": "", "passed": None, "error": "没有可用的对话模型，已跳过模型打分", "tokens": 0}
        else:
            question = case["input"] or "；".join(f"{key}：{value}" for key, value in case["fields"].items())
            judge = run_judge(bundle[0], bundle[1], question, case["expected"], run)
            tokens += judge["tokens"]
    return {
        "caseId": case["id"],
        "caseName": case["name"],
        "input": case["input"] or "；".join(f"{key}：{value}" for key, value in case["fields"].items()),
        "expected": case["expected"],
        "passed": case_passed(checks, judge, run),
        "score": judge["score"] if judge else None,
        "output": run.answer,
        "citations": [
            {"documentName": item.get("documentName", ""), "location": item.get("location", "")}
            for item in run.citations
        ],
        "tools": run.tools,
        "checks": checks,
        "judge": judge,
        "handoff": run.handoff,
        "durationMs": run.duration_ms,
        "tokens": tokens,
        "error": run.error,
    }


def summarize(results: list[dict]) -> dict:
    """汇总一次评测：通过数、平均耗时、模型平均分（只算请了裁判并打出分的题）。"""
    scored = [item["score"] for item in results if item["score"] is not None]
    durations = [item["durationMs"] for item in results if item["durationMs"]]
    return {
        "passed": sum(1 for item in results if item["passed"]),
        "avgMs": round(sum(durations) / len(durations)) if durations else 0,
        "score": round(sum(scored) / len(scored), 2) if scored else None,
        "judged": len(scored),
        "tokens": sum(item["tokens"] for item in results),
    }


def summary_for_version(run: dict) -> dict:
    """写到版本上的评测摘要（版本列表和发布弹窗显示它）。"""
    return {
        "runId": run["id"],
        "total": run["total"],
        "passed": run["passed"],
        "passRate": run["passRate"],
        "score": run["score"],
        "avgMs": run["avgMs"],
        "at": run["finishedAt"],
    }


def execute_run(run_id: str, app_id: str, version_no: int, user: User, judge_mode: str) -> None:
    """跑完一次评测并落库。可以在后台线程里调用，任何错误都记到评测记录里，不往外抛。"""
    try:
        app = get_app(app_id)
        if app is None:
            raise AppError("应用不存在", 404)
        config = _config_for(app, version_no)
        cases = eval_store.list_cases(app_id)
        results: dict[int, dict] = {}

        def work(position: int, case: dict) -> None:
            result = evaluate_case(app, config, version_no, case, user, judge_mode)
            results[position] = result
            eval_store.save_result(run_id, position, result)

        with ThreadPoolExecutor(max_workers=_concurrency()) as pool:
            futures = [pool.submit(work, position, case) for position, case in enumerate(cases)]
            for future in futures:
                future.result()
        ordered = [results[index] for index in sorted(results)]
        eval_store.finish_run(run_id, status="done", summary=summarize(ordered))
        if version_no > 0:
            finished = eval_store.run_out(eval_store.get_run_row(run_id))
            set_eval_summary(app_id, version_no, summary_for_version(finished))
    except Exception as error:  # noqa: BLE001
        message = error.message if isinstance(error, AppError) else redact(str(error))
        eval_store.finish_run(run_id, status="failed", error=message)


def start_run(app_id: str, version_no: int, user: User, judge_mode: str = "auto") -> dict:
    """创建一次评测并开始跑（默认在后台线程里跑，页面轮询进度）。返回评测记录。"""
    app = get_app(app_id)
    if app is None:
        raise AppError("应用不存在", 404)
    config = _config_for(app, version_no)
    cases = eval_store.list_cases(app_id)
    if not cases:
        raise AppError("评测集还是空的，请先添加评测题")
    if eval_store.running_run(app_id) is not None:
        raise AppError("这个应用已经有一次评测正在运行，请等它跑完", 409)
    run_id = eval_store.create_run(app_id, version_no, config_hash(config), len(cases), judge_mode, user)
    if os.environ.get(SYNC_ENV) == "1":
        execute_run(run_id, app_id, version_no, user, judge_mode)
    else:
        threading.Thread(
            target=execute_run, args=(run_id, app_id, version_no, user, judge_mode), daemon=True, name=f"eval-{run_id}"
        ).start()
    return eval_store.run_out(eval_store.get_run_row(run_id))
