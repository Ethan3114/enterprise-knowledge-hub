"""评测（M5）的 HTTP 接口：评测集、跑评测、评测报告、发布前检查、从点踩日志加入评测。

  评测集    GET/POST /apps/{id}/eval-cases、PUT/DELETE /apps/{id}/eval-cases/{case_id}、POST /apps/{id}/eval-cases/import
  跑评测    POST /apps/{id}/eval-runs、GET /apps/{id}/eval-runs、GET /eval-runs/{run_id}
  拦截设置  GET/PUT /apps/{id}/eval-settings、GET /apps/{id}/publish-check
  点踩加入  POST /logs/{log_id}/add-to-eval

权限和应用的「修改」一致：平台管理员、应用负责人、同部门的应用开发者。
"""

import re

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from . import access, audit, eval_store
from .app_logs import get_log
from .app_store import get_app
from .auth import User, require_role
from .errors import AppError
from .eval_csv import parse_csv
from .eval_gate import publish_check
from .eval_runner import start_run
from .routes_apps import _editable_row

router = APIRouter(prefix="/api")
EDITORS = access.APP_EDIT_ROLES


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class CaseIn(CamelModel):
    name: str = ""
    input: str = ""
    fields: dict = Field(default_factory=dict)
    expected: str = ""
    assertions: list[dict] = Field(default_factory=list)


class ImportIn(CamelModel):
    csv: str


class RunIn(CamelModel):
    # 0 = 当前草稿；其余是历史版本号。
    version_no: int = 0
    # auto：有期望要点的题请模型当裁判；off：只跑规则指标（不花模型额度）。
    judge: str = "auto"


class GateIn(CamelModel):
    enabled: bool
    min_pass_rate: int = 80


class AddFromLogIn(CamelModel):
    expected: str = ""


@router.get("/apps/{app_id}/eval-cases")
def read_cases(app_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    _editable_row(app_id, user)
    return {"items": eval_store.list_cases(app_id), "limit": eval_store.MAX_CASES_PER_APP}


@router.post("/apps/{app_id}/eval-cases")
def create_case(app_id: str, payload: CaseIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    _editable_row(app_id, user)
    data = eval_store.clean_case(payload.model_dump())
    return eval_store.insert_case(app_id, data, user_id=user.id)


@router.put("/apps/{app_id}/eval-cases/{case_id}")
def update_case(app_id: str, case_id: str, payload: CaseIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    _editable_row(app_id, user)
    updated = eval_store.update_case(app_id, case_id, eval_store.clean_case(payload.model_dump()))
    if updated is None:
        raise AppError("评测题不存在", 404)
    return updated


@router.delete("/apps/{app_id}/eval-cases/{case_id}")
def delete_case(app_id: str, case_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    _editable_row(app_id, user)
    if not eval_store.delete_case(app_id, case_id):
        raise AppError("评测题不存在", 404)
    return {"ok": True}


@router.post("/apps/{app_id}/eval-cases/import")
def import_cases(app_id: str, payload: ImportIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    """CSV 导入：能导入的导入，有问题的行跳过并说明原因。"""
    _editable_row(app_id, user)
    cases, errors = parse_csv(payload.csv)
    created = 0
    for data in cases:
        try:
            eval_store.insert_case(app_id, data, source="csv", user_id=user.id)
            created += 1
        except AppError as error:
            errors.append(error.message)
            break
    return {"created": created, "errors": errors, "items": eval_store.list_cases(app_id)}


@router.post("/apps/{app_id}/eval-runs")
def run_eval(app_id: str, payload: RunIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = _editable_row(app_id, user)
    if payload.judge not in {"auto", "off"}:
        raise AppError("打分方式不对")
    run = start_run(app_id, payload.version_no, user, payload.judge)
    label = "草稿" if payload.version_no == 0 else f"v{payload.version_no}"
    audit.record(user, "运行评测", "app", app_id, row["name"], f"评测对象：{label}，共 {run['total']} 题")
    return run


@router.get("/apps/{app_id}/eval-runs")
def read_runs(app_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    _editable_row(app_id, user)
    return {"items": eval_store.list_runs(app_id)}


def _compare(results: list[dict], previous_results: list[dict]) -> dict:
    """逐题对比：这次比上次「修好了」「退步了」哪些题。"""
    before = {item["caseId"]: item for item in previous_results}
    fixed, regressed = [], []
    for item in results:
        old = before.get(item["caseId"])
        if old is None:
            continue
        if item["passed"] and not old["passed"]:
            fixed.append(item["caseId"])
        elif old["passed"] and not item["passed"]:
            regressed.append(item["caseId"])
    return {"fixed": fixed, "regressed": regressed, "matched": sum(1 for item in results if item["caseId"] in before)}


@router.get("/eval-runs/{run_id}")
def read_run(run_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    """评测报告：总分、逐题明细、和上一版的对比。"""
    row = eval_store.get_run_row(run_id)
    if row is None:
        raise AppError("评测记录不存在", 404)
    _editable_row(row["app_id"], user)
    run = eval_store.run_out(row)
    results = eval_store.run_results(run_id)
    previous = eval_store.previous_run(row["app_id"], run)
    comparison = None
    if previous is not None:
        comparison = {
            "run": previous,
            **_compare(results, eval_store.run_results(previous["id"])),
        }
    return {"run": run, "results": results, "previous": comparison}


@router.get("/apps/{app_id}/eval-settings")
def read_gate(app_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    _editable_row(app_id, user)
    return eval_store.get_gate(app_id)


@router.put("/apps/{app_id}/eval-settings")
def write_gate(app_id: str, payload: GateIn, user: User = Depends(require_role(*EDITORS))) -> dict:
    row = _editable_row(app_id, user)
    gate = eval_store.set_gate(app_id, payload.enabled, payload.min_pass_rate, user.id)
    audit.record(
        user, "修改评测拦截设置", "app", app_id, row["name"],
        f"{'开启' if gate['enabled'] else '关闭'}，达标线 {gate['minPassRate']}%",
    )
    return gate


@router.get("/apps/{app_id}/publish-check")
def read_publish_check(app_id: str, user: User = Depends(require_role(*EDITORS))) -> dict:
    """发布弹窗用：开关状态、当前草稿最近一次评测结果、能不能发布。"""
    _editable_row(app_id, user)
    app = get_app(app_id)
    assert app is not None
    return publish_check(app_id, app["draft"])


def fields_from_request_text(draft: dict, text: str) -> tuple[dict, str]:
    """把日志里的「请求文本」还原成表单内容：每行「标签：值」按标签找回对应的字段，「补充说明」是问题。"""
    labels = {item["label"]: item["key"] for item in draft["fields"]}
    fields: dict[str, str] = {}
    question = ""
    for line in text.splitlines():
        label, separator, value = line.partition("：")
        if not separator:
            continue
        if label == "补充说明":
            question = value.strip()
        elif label in labels:
            fields[labels[label]] = value.strip()
    return fields, question


@router.post("/logs/{log_id}/add-to-eval")
def add_log_to_eval(
    log_id: str, payload: AddFromLogIn, user: User = Depends(require_role(*EDITORS))
) -> dict:
    """把一条日志（通常是点踩的回答）里的问题一键加入这个应用的评测集。同一个问题不会重复加。"""
    log = get_log(log_id)
    if log is None or not log["appId"]:
        raise AppError("日志不存在", 404)
    row = _editable_row(log["appId"], user)
    app = get_app(log["appId"])
    assert app is not None
    question = log["question"]
    if re.fullmatch(r"\s*", question):
        raise AppError("这条日志没有可用的问题")
    if app["draft"]["fields"]:
        fields, extra = fields_from_request_text(app["draft"], question)
        data = eval_store.clean_case({"input": extra, "fields": fields, "expected": payload.expected})
    else:
        data = eval_store.clean_case({"input": question, "expected": payload.expected})
    existing = eval_store.find_case_by_input(log["appId"], data["input"]) if data["input"] else None
    if existing is not None:
        return {"created": False, "case": existing}
    case = eval_store.insert_case(log["appId"], data, source="feedback", source_log_id=log_id, user_id=user.id)
    audit.record(user, "加入评测集", "app", log["appId"], row["name"], f"来自日志 {log_id[:8]}")
    return {"created": True, "case": case}
