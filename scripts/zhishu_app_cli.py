#!/usr/bin/env python3
"""知枢原生应用命令行工具（供本机 Agent 与开发者使用）。

所有读写均通过真实 HTTP 接口完成，严格复用中台登录态与权限校验，禁止直接操作数据库。
所有命令统一输出结构化 JSON 与明确退出码：
  0  成功
  2  参数或本地文件错误
  3  DSL 语法 / Schema / 资源绑定 / 安全校验失败
  4  业务测试未通过
  5  鉴权失败 / 权限不足 / 并发指纹冲突（401 / 403 / 409）
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import re
import sys
from pathlib import Path
from typing import Any
from urllib.parse import unquote

import httpx

ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.dsl_package import pack_from_directory, read_package_bytes, unpack_to_directory  # noqa: E402
from app.dsl_schema import NATIVE_DSL_VERSION, dump_dsl_yaml, parse_dsl_yaml  # noqa: E402

EXIT_OK = 0
EXIT_USAGE = 2
EXIT_VALIDATION = 3
EXIT_TEST_FAILED = 4
EXIT_AUTH_OR_CONFLICT = 5

DEFAULT_API_URL = os.environ.get("ZHISHU_API_URL", "http://127.0.0.1:8001")
DEFAULT_SESSION_FILE = Path(
    os.environ.get("ZHISHU_SESSION_FILE", str(ROOT / ".cache" / "native-dsl" / "session.json"))
)


def emit(payload: dict[str, Any], exit_code: int) -> None:
    out = {"ok": exit_code == 0, "exitCode": exit_code, **payload}
    sys.stdout.write(json.dumps(out, ensure_ascii=False, indent=2) + "\n")
    raise SystemExit(exit_code)


def _load_session(session_file: Path) -> dict[str, Any]:
    if not session_file.is_file():
        return {}
    try:
        return json.loads(session_file.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return {}


def _save_session(session_file: Path, api_url: str, cookies: dict[str, str], user: dict[str, Any]) -> None:
    session_file.parent.mkdir(parents=True, exist_ok=True)
    data = {
        "apiUrl": api_url.rstrip("/"),
        "cookies": cookies,
        "user": {k: user.get(k) for k in ("id", "account", "name", "role", "roleLabel")},
    }
    session_file.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    try:
        os.chmod(session_file, 0o600)
    except OSError:
        pass


def _resolve_api_url(args: argparse.Namespace, session: dict[str, Any]) -> str:
    url = getattr(args, "api_url", None) or os.environ.get("ZHISHU_API_URL") or session.get("apiUrl") or DEFAULT_API_URL
    return str(url).rstrip("/")


def _make_client(args: argparse.Namespace, *, require_auth: bool = True) -> tuple[httpx.Client, str]:
    session_file = Path(getattr(args, "session_file", None) or DEFAULT_SESSION_FILE)
    session = _load_session(session_file)
    api_url = _resolve_api_url(args, session)
    cookies = dict(session.get("cookies") or {})
    client = httpx.Client(base_url=api_url, cookies=cookies, timeout=60.0)

    if require_auth and not cookies:
        username = os.environ.get("ZHISHU_USERNAME", "").strip()
        pw_file = os.environ.get("ZHISHU_PASSWORD_FILE", "").strip()
        if username and pw_file and Path(pw_file).is_file():
            password = Path(pw_file).read_text(encoding="utf-8").strip()
            resp = client.post("/api/auth/login", json={"account": username, "password": password})
            if resp.status_code == 200:
                jar = {k: v for k, v in client.cookies.items()}
                body = resp.json()
                _save_session(session_file, api_url, jar, body.get("user", body))
            else:
                emit(
                    {
                        "error": "自动登录失败，请检查账号或运行 `./zhishu-app login`",
                        "statusCode": resp.status_code,
                    },
                    EXIT_AUTH_OR_CONFLICT,
                )
        elif require_auth:
            emit(
                {
                    "error": "尚未登录中台，请先运行 `./zhishu-app login --username <账号> --password-file <密码文件>`",
                    "hint": "或设置环境变量 ZHISHU_API_URL / ZHISHU_USERNAME / ZHISHU_PASSWORD_FILE",
                },
                EXIT_AUTH_OR_CONFLICT,
            )
    return client, api_url


def _parse_bindings(raw_list: list[str] | None) -> dict[str, dict[str, str]]:
    """把 --binding models.deepseek=id1 解析成接口需要的 bindings 字典。"""
    bindings: dict[str, dict[str, str]] = {"models": {}, "knowledgeBases": {}, "tools": {}, "subapps": {}}
    aliases = {
        "model": "models",
        "models": "models",
        "kb": "knowledgeBases",
        "kbs": "knowledgeBases",
        "knowledge": "knowledgeBases",
        "knowledgeBases": "knowledgeBases",
        "tool": "tools",
        "tools": "tools",
        "subapp": "subapps",
        "subapps": "subapps",
    }
    for raw in raw_list or []:
        if "=" not in raw or "." not in raw.split("=", 1)[0]:
            emit(
                {
                    "error": f"无效的 --binding 参数：{raw}",
                    "hint": "格式应为 <models|knowledgeBases|tools|subapps>.<alias>=<realId>",
                },
                EXIT_USAGE,
            )
        lhs, rhs = raw.split("=", 1)
        kind_raw, alias_key = lhs.split(".", 1)
        kind = aliases.get(kind_raw.strip())
        if not kind or not alias_key.strip() or not rhs.strip():
            emit(
                {
                    "error": f"无法识别的资源绑定类别：{raw}",
                    "hint": "支持的类别：models、knowledgeBases、tools、subapps",
                },
                EXIT_USAGE,
            )
        bindings[kind][alias_key.strip().lstrip("@")] = rhs.strip()
    return {k: v for k, v in bindings.items() if v}


def _read_source_payload(path_str: str) -> tuple[dict[str, Any], str, dict[str, bytes], Path]:
    """读取本地 .yaml/.yml 或 .zip 文件，构造发给 /api/dsl/* 的 JSON 请求体。"""
    path = Path(path_str)
    if not path.is_file():
        emit({"error": f"找不到文件：{path}", "hint": "请检查应用 YAML 或应用包路径"}, EXIT_USAGE)
    raw = path.read_bytes()
    is_zip = path.suffix.lower() == ".zip" or raw[:2] == b"PK"
    if is_zip:
        yaml_text, assets, pkg_diags = read_package_bytes(raw)
        payload = {"packageBase64": base64.b64encode(raw).decode("ascii")}
        return payload, yaml_text, assets, path.parent
    try:
        yaml_text = raw.decode("utf-8")
    except UnicodeDecodeError:
        emit({"error": f"文件「{path}」不是 UTF-8 编码文本"}, EXIT_USAGE)
    return {"yaml": yaml_text}, yaml_text, {}, path.parent


def _handle_http_error(resp: httpx.Response) -> None:
    try:
        body = resp.json()
    except Exception:  # noqa: BLE001
        body = {"detail": resp.text[:400]}
    if resp.status_code in (401, 403, 409):
        emit({"statusCode": resp.status_code, **body}, EXIT_AUTH_OR_CONFLICT)
    if resp.status_code in (400, 422):
        emit({"statusCode": resp.status_code, **body}, EXIT_VALIDATION)
    emit({"statusCode": resp.status_code, **body}, EXIT_USAGE)


def _iter_sse_events(resp: httpx.Response):
    """解析 FastAPI StreamingResponse 输出的 data: {...} SSE 事件流。"""
    for line in resp.iter_lines():
        if not line:
            continue
        if isinstance(line, bytes):
            line = line.decode("utf-8", errors="replace")
        if line.startswith("data:"):
            raw = line[5:].strip()
            if not raw:
                continue
            try:
                yield json.loads(raw)
            except json.JSONDecodeError:
                continue


def _run_and_collect_sse(client: httpx.Client, method: str, url: str, payload: dict[str, Any]) -> tuple[str | None, list[dict[str, Any]], str | None]:
    run_id: str | None = None
    events: list[dict[str, Any]] = []
    err_msg: str | None = None
    with client.stream(method, url, json=payload) as resp:
        if resp.status_code >= 400:
            body_text = resp.read().decode("utf-8", errors="replace")
            try:
                detail = json.loads(body_text).get("detail", body_text)
            except Exception:  # noqa: BLE001
                detail = body_text[:300]
            return None, events, f"HTTP {resp.status_code}: {detail}"
        for event in _iter_sse_events(resp):
            events.append(event)
            if event.get("runId") and not run_id:
                run_id = str(event["runId"])
            if event.get("type") == "error":
                err_msg = str(event.get("message") or "流程执行出错")
    return run_id, events, err_msg


def _evaluate_test_case(
    case: dict[str, Any],
    run_detail: dict[str, Any],
    flow_nodes: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """根据 /api/flow-runs/{runId} 返回的真实执行详情核对状态、路径、分支和输出。"""
    status = str(run_detail.get("status") or "")
    steps = run_detail.get("steps") or []
    answer = str(run_detail.get("answer") or "")
    citations = run_detail.get("citations") or []
    handoff = bool(run_detail.get("handoff"))

    actual_path: list[str] = []
    branch_decisions: dict[str, str] = {}
    node_outputs_map: dict[str, Any] = {}
    tools_called: list[str] = []

    for step in steps:
        nid = step.get("nodeId")
        if step.get("kind") == "tool" and step.get("status") == "done":
            tools_called.append(str(step.get("name") or ""))
        if nid and step.get("nodeStatus") == "succeeded":
            actual_path.append(str(nid))
            if step.get("handle"):
                branch_decisions[str(nid)] = str(step["handle"])
            node_outputs_map[str(nid)] = step.get("outputs") if step.get("outputs") is not None else step.get("output")

    failures: list[dict[str, Any]] = []
    checks: list[dict[str, Any]] = []

    # 绝不把 waiting / failed / cancelled / skipped 计为通过
    if status != "done":
        failures.append(
            {
                "type": "run_status",
                "expected": "done",
                "actual": status or "unknown",
                "message": f"运行状态为「{status}」，不是已完成（done）：{run_detail.get('error') or '流程暂停或中断'}",
                "hint": "如流程包含表单/用户选择/工具确认节点，请在测试用例 resumes 中提供对应续答输入",
            }
        )

    must_visit = list(case.get("mustVisit") or [])
    forbid_visit = list(case.get("forbidVisit") or [])
    expected_order = list(case.get("expectedOrder") or [])
    expected_branches = dict(case.get("expectedBranches") or {})

    missing_nodes = [nid for nid in must_visit if nid not in actual_path]
    for nid in missing_nodes:
        failures.append(
            {
                "type": "must_visit",
                "nodeId": nid,
                "expectedPath": must_visit,
                "actualPath": actual_path,
                "message": f"未经过必须执行的节点「{nid}」",
                "hint": f"检查上游分支条件和连线目标；实际经过节点：{' -> '.join(actual_path) or '无'}",
            }
        )
    if must_visit:
        checks.append({"type": "must_visit", "expected": must_visit, "passed": not missing_nodes})

    forbidden_hit = [nid for nid in forbid_visit if nid in actual_path]
    for nid in forbidden_hit:
        failures.append(
            {
                "type": "forbid_visit",
                "nodeId": nid,
                "expectedPath": must_visit,
                "actualPath": actual_path,
                "message": f"误经过禁止执行的节点「{nid}」",
                "hint": f"上游分支或连线可能接反；实际经过节点：{' -> '.join(actual_path) or '无'}",
            }
        )
    if forbid_visit:
        checks.append({"type": "forbid_visit", "expected": forbid_visit, "passed": not forbidden_hit})

    if expected_order:
        pos = -1
        order_ok = True
        for nid in expected_order:
            try:
                nxt = actual_path.index(nid, pos + 1)
            except ValueError:
                order_ok = False
                break
            pos = nxt
        checks.append({"type": "expected_order", "expected": expected_order, "actual": actual_path, "passed": order_ok})
        if not order_ok:
            failures.append(
                {
                    "type": "expected_order",
                    "expectedPath": expected_order,
                    "actualPath": actual_path,
                    "message": f"节点执行顺序不符：期望 {' -> '.join(expected_order)}，实际 {' -> '.join(actual_path)}",
                    "hint": "检查流程连线先后顺序与分支出口",
                }
            )

    for bnid, expected_handle in expected_branches.items():
        actual_handle = branch_decisions.get(bnid)
        ok = actual_handle == expected_handle
        checks.append(
            {
                "type": "expected_branch",
                "nodeId": bnid,
                "expected": expected_handle,
                "actual": actual_handle,
                "passed": ok,
            }
        )
        if not ok:
            failures.append(
                {
                    "type": "expected_branch",
                    "nodeId": bnid,
                    "expected": expected_handle,
                    "actual": actual_handle,
                    "actualPath": actual_path,
                    "message": f"分支节点「{bnid}」期望命中出口「{expected_handle}」，实际命中「{actual_handle or '未执行'}」",
                    "hint": f"检查节点「{bnid}」的条件规则或出口连线",
                }
            )

    # 检查 assertions
    for assertion in case.get("assertions") or []:
        kind = assertion.get("type")
        val = assertion.get("value", "")
        a_nid = assertion.get("nodeId")
        a_field = assertion.get("field")
        passed = False
        detail = ""

        if kind == "contains":
            passed = str(val).lower() in answer.lower()
            detail = "输出包含期望关键词" if passed else f"输出未包含「{val}」"
        elif kind == "not_contains":
            passed = str(val).lower() not in answer.lower()
            detail = "输出未包含禁止内容" if passed else f"输出包含了禁止内容「{val}」"
        elif kind == "equals":
            passed = answer.strip() == str(val).strip()
            detail = "输出完全匹配" if passed else f"输出不匹配，期望「{val}」"
        elif kind == "regex":
            passed = bool(re.search(str(val), answer, re.MULTILINE))
            detail = "输出匹配正则" if passed else f"输出不匹配正则「{val}」"
        elif kind == "has_citation":
            passed = bool(citations)
            detail = f"带 {len(citations)} 条引用" if passed else "没有知识库引用"
        elif kind == "source_hit":
            passed = any(str(val).lower() in (c.get("documentName") or "").lower() for c in citations)
            detail = "命中期望来源" if passed else f"未命中来源「{val}」"
        elif kind == "tool_called":
            passed = str(val) in tools_called
            detail = f"已调用工具「{val}」" if passed else f"未调用工具「{val}」，实际调用：{tools_called}"
        elif kind == "handoff":
            passed = handoff
            detail = "已触发转人工" if passed else "未触发转人工"
        elif kind == "no_handoff":
            passed = not handoff
            detail = "未触发转人工" if passed else "意外触发了转人工"
        elif kind == "must_visit":
            passed = str(val) in actual_path
            detail = f"经过了节点 {val}" if passed else f"未经过节点 {val}"
        elif kind == "forbid_visit":
            passed = str(val) not in actual_path
            detail = f"未经过节点 {val}" if passed else f"误经过节点 {val}"
        elif kind == "visit_order":
            seq = [p.strip() for p in str(val).split(",") if p.strip()]
            pos = -1
            passed = True
            for item in seq:
                try:
                    pos = actual_path.index(item, pos + 1)
                except ValueError:
                    passed = False
                    break
            detail = "顺序匹配" if passed else f"期望顺序 {seq}，实际 {actual_path}"
        elif kind == "branch_taken":
            bn, sep, hd = str(val).partition("=")
            actual_h = branch_decisions.get(bn.strip())
            passed = bool(sep and actual_h == hd.strip())
            detail = f"分支 {bn.strip()} 命中 {hd.strip()}" if passed else f"分支 {bn.strip()} 实际命中 {actual_h}"
        elif kind in ("json_array_length", "json_array_equals"):
            raw_target: Any = answer
            if a_nid:
                out_obj = node_outputs_map.get(a_nid)
                if isinstance(out_obj, dict) and a_field:
                    raw_target = out_obj.get(a_field)
                else:
                    raw_target = out_obj
            parsed_arr: Any = raw_target
            if isinstance(raw_target, str):
                try:
                    parsed_arr = json.loads(raw_target)
                except json.JSONDecodeError:
                    parsed_arr = None
            if kind == "json_array_length":
                passed = isinstance(parsed_arr, list) and len(parsed_arr) == int(val)
                detail = f"数组长度为 {len(parsed_arr)}" if passed else f"期望数组长度 {val}，实际：{parsed_arr!r}"
            else:
                expected_arr = json.loads(val) if isinstance(val, str) else val
                passed = isinstance(parsed_arr, list) and parsed_arr == expected_arr
                detail = "数组内容与顺序完全一致" if passed else f"期望数组 {expected_arr!r}，实际 {parsed_arr!r}"
        elif kind == "node_output_contains":
            out_obj = node_outputs_map.get(a_nid or "")
            if isinstance(out_obj, dict) and a_field:
                text_val = json.dumps(out_obj.get(a_field), ensure_ascii=False) if not isinstance(out_obj.get(a_field), str) else str(out_obj.get(a_field))
            else:
                text_val = json.dumps(out_obj, ensure_ascii=False) if not isinstance(out_obj, str) else out_obj
            passed = str(val).lower() in text_val.lower()
            detail = f"节点 {a_nid} 输出包含「{val}」" if passed else f"节点 {a_nid} 输出未包含「{val}」，实际：{text_val[:120]}"

        checks.append({"type": kind, "value": val, "nodeId": a_nid, "field": a_field, "passed": passed, "detail": detail})
        if not passed:
            failures.append(
                {
                    "type": kind,
                    "nodeId": a_nid,
                    "expected": val,
                    "actualPath": actual_path,
                    "message": detail,
                    "hint": "核对节点提示词、表达式、代码或上游连线（请勿修改固定业务用例预期）",
                }
            )

    # 当既有 missing_nodes 又有 forbidden_hit 时，精准定位上游分叉节点提示修复
    if missing_nodes and forbidden_hit:
        for step in steps:
            nid = step.get("nodeId")
            if nid and flow_nodes.get(nid, {}).get("type") in ("branch", "classify", "choice"):
                failures.append(
                    {
                        "type": "path_diagnosis",
                        "nodeId": nid,
                        "expectedPath": must_visit,
                        "actualPath": actual_path,
                        "branchHandle": branch_decisions.get(nid),
                        "message": f"分流节点「{nid}」走向了错误分支：期望经过 {must_visit}、禁止经过 {forbidden_hit}，实际路径为 {actual_path}",
                        "hint": f"请检查节点「{nid}」出口（handle={branch_decisions.get(nid)}）对应的连线 target 是否接反",
                    }
                )
                break

    return {
        "caseId": case.get("id") or "",
        "name": case.get("name") or "",
        "passed": len(failures) == 0,
        "runId": run_detail.get("id"),
        "runStatus": status,
        "expectedPath": expected_order or must_visit,
        "actualPath": actual_path,
        "branchDecisions": branch_decisions,
        "answer": answer,
        "checks": checks,
        "failures": failures,
    }


# ---------- 子命令实现 ----------


def cmd_login(args: argparse.Namespace) -> None:
    session_file = Path(args.session_file or DEFAULT_SESSION_FILE)
    api_url = (args.api_url or os.environ.get("ZHISHU_API_URL") or DEFAULT_API_URL).rstrip("/")
    username = (args.username or os.environ.get("ZHISHU_USERNAME") or "").strip()
    pw_file = args.password_file or os.environ.get("ZHISHU_PASSWORD_FILE")
    if not username:
        emit({"error": "请提供 --username 或设置 ZHISHU_USERNAME"}, EXIT_USAGE)
    if pw_file:
        p = Path(pw_file)
        if not p.is_file():
            emit({"error": f"找不到密码文件：{pw_file}"}, EXIT_USAGE)
        password = p.read_text(encoding="utf-8").strip()
    elif args.password_stdin:
        password = sys.stdin.read().strip()
    else:
        emit({"error": "请提供 --password-file <路径> 或 --password-stdin（为防止泄露，不提供命令行明文密码参数）"}, EXIT_USAGE)

    with httpx.Client(base_url=api_url, timeout=30.0) as client:
        resp = client.post("/api/auth/login", json={"account": username, "password": password})
        if resp.status_code != 200:
            _handle_http_error(resp)
        body = resp.json()
        user = body.get("user", body)
        cookies = {k: v for k, v in client.cookies.items()}
        _save_session(session_file, api_url, cookies, user)
    emit(
        {
            "apiUrl": api_url,
            "sessionFile": str(session_file),
            "user": {k: user.get(k) for k in ("id", "account", "name", "role", "roleLabel")},
        },
        EXIT_OK,
    )


def cmd_whoami(args: argparse.Namespace) -> None:
    client, api_url = _make_client(args)
    with client:
        resp = client.get("/api/me")
        if resp.status_code != 200:
            _handle_http_error(resp)
        emit({"apiUrl": api_url, "user": resp.json()}, EXIT_OK)


def cmd_nodes(args: argparse.Namespace) -> None:
    client, _ = _make_client(args)
    with client:
        if args.type and args.config:
            try:
                cfg = json.loads(args.config)
            except json.JSONDecodeError as error:
                emit({"error": f"--config 不是合法 JSON：{error}"}, EXIT_USAGE)
            resp = client.post("/api/dsl/node-inspect", json={"type": args.type, "config": cfg})
        elif args.type:
            resp = client.get(f"/api/dsl/schema/{args.type}")
        else:
            resp = client.get("/api/dsl/schema")
        if resp.status_code != 200:
            _handle_http_error(resp)
        emit({"data": resp.json()}, EXIT_OK)


def cmd_resources(args: argparse.Namespace) -> None:
    client, _ = _make_client(args)
    with client:
        resp = client.get("/api/dsl/resources")
        if resp.status_code != 200:
            _handle_http_error(resp)
        emit({"resources": resp.json()}, EXIT_OK)


def cmd_init(args: argparse.Namespace) -> None:
    app_type = args.type
    name = args.name or ("新建对话流应用" if app_type == "chatflow" else "新建工作流应用")
    if app_type == "chatflow":
        doc: dict[str, Any] = {
            "formatVersion": NATIVE_DSL_VERSION,
            "app": {
                "name": name,
                "type": "chatflow",
                "description": "由原生应用 DSL 生成的 Chatflow 草稿",
                "scene": args.scene,
                "icon": "qa",
                "color": "#3370ff",
            },
            "draft": {
                "flow": {
                    "schemaVersion": 1,
                    "nodes": [
                        {"id": "start", "type": "start", "title": "开始", "config": {"fields": [], "allowUpload": False}},
                        {"id": "reply_1", "type": "reply", "title": "直接回复", "config": {"content": "已收到：{{开始.用户问题}}"}},
                        {"id": "end", "type": "end", "title": "结束", "config": {}},
                    ],
                    "edges": [
                        {"id": "e1", "source": "start", "sourceHandle": "out", "target": "reply_1"},
                        {"id": "e2", "source": "reply_1", "sourceHandle": "out", "target": "end"},
                    ],
                    "settings": {"variables": []},
                }
            },
            "tests": [
                {
                    "id": "smoke",
                    "name": "基础回显",
                    "input": "你好",
                    "mustVisit": ["start", "reply_1", "end"],
                    "assertions": [{"type": "contains", "value": "已收到：你好"}],
                }
            ],
        }
    else:
        doc = {
            "formatVersion": NATIVE_DSL_VERSION,
            "app": {
                "name": name,
                "type": "workflow",
                "description": "由原生应用 DSL 生成的 Workflow 草稿",
                "scene": args.scene,
                "icon": "robot",
                "color": "#0e9384",
            },
            "draft": {
                "flow": {
                    "schemaVersion": 1,
                    "nodes": [
                        {
                            "id": "start",
                            "type": "start",
                            "title": "开始",
                            "config": {
                                "fields": [{"key": "items", "label": "列表项", "type": "textarea", "required": True}],
                                "allowUpload": False,
                            },
                        },
                        {
                            "id": "process",
                            "type": "code",
                            "title": "处理数据",
                            "config": {
                                "inputs": {"raw": "{{开始.items}}"},
                                "outputs": ["摘要"],
                                "code": 'def main(raw):\n    lines = [x.strip() for x in str(raw).splitlines() if x.strip()]\n    return {"摘要": f"共 {len(lines)} 项：" + "、".join(lines)}\n',
                            },
                        },
                        {"id": "reply_1", "type": "reply", "title": "输出结果", "config": {"content": "{{处理数据.摘要}}"}},
                        {"id": "end", "type": "end", "title": "结束", "config": {}},
                    ],
                    "edges": [
                        {"id": "e1", "source": "start", "sourceHandle": "out", "target": "process"},
                        {"id": "e2", "source": "process", "sourceHandle": "out", "target": "reply_1"},
                        {"id": "e3", "source": "reply_1", "sourceHandle": "out", "target": "end"},
                    ],
                    "settings": {"variables": []},
                }
            },
            "tests": [
                {
                    "id": "smoke",
                    "name": "基础批处理",
                    "input": "",
                    "fields": {"items": "甲\n乙\n丙"},
                    "mustVisit": ["start", "process", "reply_1", "end"],
                    "assertions": [{"type": "contains", "value": "共 3 项"}],
                }
            ],
        }
    yaml_text = dump_dsl_yaml(doc)
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(yaml_text, encoding="utf-8")
    emit({"file": str(out_path), "type": app_type, "name": name}, EXIT_OK)


def cmd_validate(args: argparse.Namespace) -> None:
    payload, _, _, _ = _read_source_payload(args.path)
    bindings = _parse_bindings(args.binding)
    if bindings:
        payload["bindings"] = bindings
    if args.target_app:
        payload["targetAppId"] = args.target_app
    client, _ = _make_client(args)
    with client:
        resp = client.post("/api/dsl/validate", json=payload)
        if resp.status_code >= 400:
            _handle_http_error(resp)
        data = resp.json()
        emit(data, EXIT_OK if data.get("ok") else EXIT_VALIDATION)


def cmd_preview(args: argparse.Namespace) -> None:
    payload, _, _, _ = _read_source_payload(args.path)
    bindings = _parse_bindings(args.binding)
    if bindings:
        payload["bindings"] = bindings
    if args.target_app:
        payload["targetAppId"] = args.target_app
    if args.expected_fingerprint:
        payload["expectedFingerprint"] = args.expected_fingerprint
    if args.expected_saved_at:
        payload["expectedSavedAt"] = args.expected_saved_at
    client, _ = _make_client(args)
    with client:
        resp = client.post("/api/dsl/preview", json=payload)
        if resp.status_code >= 400:
            _handle_http_error(resp)
        data = resp.json()
        if data.get("conflict"):
            emit(data, EXIT_AUTH_OR_CONFLICT)
        emit(data, EXIT_OK if data.get("ok") else EXIT_VALIDATION)


def cmd_test(args: argparse.Namespace) -> None:
    payload, yaml_text, zip_assets, base_dir = _read_source_payload(args.path)
    bindings = _parse_bindings(args.binding)
    if bindings:
        payload["bindings"] = bindings

    client, api_url = _make_client(args)
    with client:
        # 1. 先做全量静态与资源校验
        val_resp = client.post("/api/dsl/validate", json=payload)
        if val_resp.status_code >= 400:
            _handle_http_error(val_resp)
        val_data = val_resp.json()
        if not val_data.get("ok"):
            emit(
                {
                    "stage": "validate",
                    "diagnostics": val_data.get("diagnostics", []),
                    "bindings": val_data.get("bindings", []),
                },
                EXIT_VALIDATION,
            )

        # 读取测试列表（可来自 app.yaml 内嵌 tests 或 --cases 外部文件）
        doc, _, parse_diags = parse_dsl_yaml(yaml_text)
        if parse_diags:
            emit({"stage": "parse", "diagnostics": parse_diags}, EXIT_VALIDATION)
        cases = list(doc.get("tests") or [])
        if args.cases:
            cpath = Path(args.cases)
            if not cpath.is_file():
                emit({"error": f"找不到用例文件：{cpath}"}, EXIT_USAGE)
            import yaml as _yaml

            loaded = _yaml.safe_load(cpath.read_text(encoding="utf-8"))
            cases = loaded.get("tests", loaded) if isinstance(loaded, dict) else loaded
        if not cases:
            emit(
                {
                    "error": "未找到业务测试用例，请先在 app.yaml 的 tests 中写定测试输入、必经节点、禁经节点和预期输出",
                    "hint": "先写定业务用例再生成和验证流程，避免空跑通过",
                },
                EXIT_USAGE,
            )

        # 2. 在独立测试应用中加载完整候选草稿（默认保留测试应用以便核查 runId）
        test_app_id = args.test_app_id
        created_test_app = False
        if test_app_id:
            app_resp = client.get(f"/api/apps/{test_app_id}")
            if app_resp.status_code != 200:
                _handle_http_error(app_resp)
            prev_preview = client.post(
                "/api/dsl/preview",
                json={**payload, "targetAppId": test_app_id},
            )
            if prev_preview.status_code >= 400:
                _handle_http_error(prev_preview)
            fp = (prev_preview.json().get("target") or {}).get("draftFingerprint")
            imp_resp = client.post(
                "/api/dsl/import",
                json={**payload, "targetAppId": test_app_id, "expectedFingerprint": fp},
            )
        else:
            # 临时给测试应用加 [测试] 名称前缀，不覆盖正式草稿
            imp_payload = dict(payload)
            if "yaml" in imp_payload:
                test_doc = dict(doc)
                test_doc["app"] = {**doc["app"], "name": f"[测试] {doc['app']['name']}"[:40]}
                imp_payload["yaml"] = dump_dsl_yaml(test_doc)
            imp_resp = client.post("/api/dsl/import", json=imp_payload)
            created_test_app = True

        if imp_resp.status_code >= 400:
            _handle_http_error(imp_resp)
        imp_data = imp_resp.json()
        test_app = imp_data["app"]
        test_app_id = test_app["id"]
        flow_nodes = {n["id"]: n for n in (test_app["draft"].get("flow") or {}).get("nodes") or []}

        # 3. 逐条执行业务用例：真实调用 /api/apps/{id}/flow/run -> (如有暂停) /api/runs/{runId}/resume -> /api/flow-runs/{runId}
        results: list[dict[str, Any]] = []
        for idx, case in enumerate(cases, 1):
            case_obj = dict(case)
            case_obj.setdefault("id", f"case_{idx}")
            upload_ids: list[str] = []
            for rel_asset in case_obj.get("uploadAssets") or []:
                if rel_asset in zip_assets:
                    raw_bytes = zip_assets[rel_asset]
                else:
                    apath = (base_dir / rel_asset).resolve()
                    if not apath.is_file():
                        emit({"error": f"测试用例引用的本地附件不存在：{rel_asset}"}, EXIT_USAGE)
                    raw_bytes = apath.read_bytes()
                up_resp = client.post(
                    "/api/uploads",
                    files={"file": (Path(rel_asset).name, raw_bytes)},
                )
                if up_resp.status_code != 200:
                    _handle_http_error(up_resp)
                upload_ids.append(up_resp.json()["id"])

            fields_in = {str(k): (json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else str(v)) for k, v in (case_obj.get("fields") or {}).items()}
            run_id, events, sse_err = _run_and_collect_sse(
                client,
                "POST",
                f"/api/apps/{test_app_id}/flow/run",
                {"question": str(case_obj.get("input") or ""), "fields": fields_in, "uploadIds": upload_ids},
            )
            if not run_id:
                results.append(
                    {
                        "caseId": case_obj["id"],
                        "name": case_obj.get("name", ""),
                        "passed": False,
                        "runId": None,
                        "runStatus": "error",
                        "expectedPath": case_obj.get("expectedOrder") or case_obj.get("mustVisit") or [],
                        "actualPath": [],
                        "branchDecisions": {},
                        "answer": "",
                        "checks": [],
                        "failures": [{"type": "exec_error", "message": sse_err or "未能启动流程运行"}],
                    }
                )
                continue

            # 若流程暂停等待用户输入，按测试用例里的 resumes 逐步续答
            resumes = list(case_obj.get("resumes") or [])
            resume_idx = 0
            while True:
                run_resp = client.get(f"/api/flow-runs/{run_id}")
                if run_resp.status_code != 200:
                    _handle_http_error(run_resp)
                run_detail = run_resp.json()
                if run_detail.get("status") != "waiting":
                    break
                if resume_idx >= len(resumes):
                    break
                pending = run_detail.get("pending") or {}
                step_resume = resumes[resume_idx]
                resume_idx += 1
                if step_resume.get("nodeId") and pending.get("nodeId") and step_resume["nodeId"] != pending["nodeId"]:
                    # 记录不匹配后仍不再继续，让后续断言报 waiting/节点不符
                    break
                resume_body: dict[str, Any] = {}
                if step_resume.get("answer") is not None:
                    resume_body["answer"] = step_resume["answer"]
                if step_resume.get("choice") is not None:
                    resume_body["choice"] = step_resume["choice"]
                if step_resume.get("note"):
                    resume_body["note"] = step_resume["note"]
                if step_resume.get("approve") is not None:
                    resume_body["approve"] = step_resume["approve"]
                _, _, r_err = _run_and_collect_sse(client, "POST", f"/api/runs/{run_id}/resume", resume_body)
                if r_err:
                    break

            final_resp = client.get(f"/api/flow-runs/{run_id}")
            if final_resp.status_code != 200:
                _handle_http_error(final_resp)
            final_detail = final_resp.json()
            results.append(_evaluate_test_case(case_obj, final_detail, flow_nodes))

        passed_count = sum(1 for r in results if r["passed"])
        all_passed = passed_count == len(results)
        if args.cleanup and created_test_app:
            client.delete(f"/api/apps/{test_app_id}")

        emit(
            {
                "stage": "test",
                "apiUrl": api_url,
                "testAppId": test_app_id,
                "testAppCleanedUp": bool(args.cleanup and created_test_app),
                "summary": {
                    "total": len(results),
                    "passed": passed_count,
                    "failed": len(results) - passed_count,
                },
                "results": results,
            },
            EXIT_OK if all_passed else EXIT_TEST_FAILED,
        )


def cmd_import(args: argparse.Namespace) -> None:
    payload, _, _, _ = _read_source_payload(args.path)
    bindings = _parse_bindings(args.binding)
    if bindings:
        payload["bindings"] = bindings
    if args.target_app:
        payload["targetAppId"] = args.target_app
    if args.expected_fingerprint:
        payload["expectedFingerprint"] = args.expected_fingerprint
    if args.expected_saved_at:
        payload["expectedSavedAt"] = args.expected_saved_at
    if args.no_auto_layout:
        payload["autoLayout"] = False
    client, _ = _make_client(args)
    with client:
        resp = client.post("/api/dsl/import", json=payload)
        if resp.status_code >= 400:
            _handle_http_error(resp)
        data = resp.json()
        app_obj = data.get("app") or {}
        emit(
            {
                "mode": data.get("mode"),
                "appId": app_obj.get("id"),
                "name": app_obj.get("name"),
                "type": app_obj.get("type"),
                "status": app_obj.get("status"),
                "draftFingerprint": data.get("draftFingerprint"),
                "draftSavedAt": data.get("draftSavedAt"),
                "layout": data.get("layout"),
                "bindings": data.get("bindings"),
                "diff": data.get("diff", []),
                "diagnostics": data.get("diagnostics", []),
            },
            EXIT_OK,
        )


def cmd_export(args: argparse.Namespace) -> None:
    client, _ = _make_client(args)
    fmt = args.format
    with client:
        resp = client.get(f"/api/apps/{args.app_id}/export", params={"format": fmt})
        if resp.status_code != 200:
            _handle_http_error(resp)
        suggested = unquote(resp.headers.get("x-export-filename") or f"{args.app_id}.{'app.yaml' if fmt == 'yaml' else 'zhishu-app.zip'}")
        out_path = Path(args.out or suggested)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(resp.content)
        emit(
            {
                "appId": args.app_id,
                "format": fmt,
                "file": str(out_path),
                "sizeBytes": len(resp.content),
            },
            EXIT_OK,
        )


def cmd_pack(args: argparse.Namespace) -> None:
    yaml_path = Path(args.path)
    out_zip = Path(args.out or (yaml_path.with_suffix(".zhishu-app.zip")))
    info, diags = pack_from_directory(yaml_path, out_zip)
    if diags:
        emit({"diagnostics": diags}, EXIT_VALIDATION)
    emit(info, EXIT_OK)


def cmd_unpack(args: argparse.Namespace) -> None:
    zip_path = Path(args.path)
    out_dir = Path(args.out)
    info, diags = unpack_to_directory(zip_path, out_dir)
    if diags:
        emit({"diagnostics": diags}, EXIT_VALIDATION)
    emit(info, EXIT_OK)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="zhishu-app", description="知枢中台原生应用 DSL 命令行工具")
    parser.add_argument("--api-url", default=None, help="中台服务地址（默认读取 ZHISHU_API_URL 或 http://127.0.0.1:8001）")
    parser.add_argument("--session-file", default=None, help="登录态缓存文件（默认 .cache/native-dsl/session.json）")
    sub = parser.add_subparsers(dest="command", required=True)

    p_login = sub.add_parser("login", help="登录中台并缓存会话 Cookie（不输出密码明文）")
    p_login.add_argument("--username", required=False, help="登录账号")
    p_login.add_argument("--password-file", required=False, help="存放密码的文件路径")
    p_login.add_argument("--password-stdin", action="store_true", help="从标准输入读取密码")
    p_login.set_defaults(func=cmd_login)

    p_who = sub.add_parser("whoami", help="查看当前登录身份与角色")
    p_who.set_defaults(func=cmd_whoami)

    p_nodes = sub.add_parser("nodes", help="查询可用节点 Schema、必填项、默认值、动态出口与输出")
    p_nodes.add_argument("--type", default=None, help="只查询单个节点类型")
    p_nodes.add_argument("--config", default=None, help="配合 --type 传入节点 config JSON，动态计算出口与输出")
    p_nodes.set_defaults(func=cmd_nodes)

    p_res = sub.add_parser("resources", help="查询当前用户有权访问的模型、知识库、工具与已发布子应用")
    p_res.set_defaults(func=cmd_resources)

    p_init = sub.add_parser("init", help="生成原生 app.yaml 模板")
    p_init.add_argument("--type", choices=["chatflow", "workflow"], required=True)
    p_init.add_argument("--name", default=None)
    p_init.add_argument("--scene", default="office")
    p_init.add_argument("--out", default="app.yaml")
    p_init.set_defaults(func=cmd_init)

    p_val = sub.add_parser("validate", help="校验单文件 app.yaml 或 ZIP 应用包")
    p_val.add_argument("path", help="app.yaml 或 .zip 路径")
    p_val.add_argument("--binding", action="append", default=[], help="显式资源绑定，如 models.deepseek=<id>")
    p_val.add_argument("--target-app", default=None, help="可选目标应用 ID（用于子应用递归检查）")
    p_val.set_defaults(func=cmd_validate)

    p_prev = sub.add_parser("preview", help="导入前预检：输出摘要、资源绑定、自动排版与变更差异")
    p_prev.add_argument("path", help="app.yaml 或 .zip 路径")
    p_prev.add_argument("--target-app", default=None, help="更新模式下的目标应用 ID")
    p_prev.add_argument("--expected-fingerprint", default=None, help="期望的原草稿内容指纹")
    p_prev.add_argument("--expected-saved-at", default=None, help="期望的原草稿保存时间")
    p_prev.add_argument("--binding", action="append", default=[], help="显式资源绑定")
    p_prev.set_defaults(func=cmd_preview)

    p_test = sub.add_parser("test", help="在独立测试应用中通过真实接口运行业务用例并断言路径与输出")
    p_test.add_argument("path", help="app.yaml 或 .zip 路径")
    p_test.add_argument("--cases", default=None, help="外部测试用例文件（YAML/JSON）")
    p_test.add_argument("--test-app-id", default=None, help="复用已有测试应用 ID")
    p_test.add_argument("--binding", action="append", default=[], help="显式资源绑定")
    p_test.add_argument("--cleanup", action="store_true", help="测试完成后删除临时测试应用（默认保留以便核查运行记录）")
    p_test.set_defaults(func=cmd_test)

    p_imp = sub.add_parser("import", help="将验证通过的应用导入为未发布草稿（或带并发校验更新目标草稿）")
    p_imp.add_argument("path", help="app.yaml 或 .zip 路径")
    p_imp.add_argument("--target-app", default=None, help="更新已有应用 ID（留空则新建草稿）")
    p_imp.add_argument("--expected-fingerprint", default=None, help="更新时必填：原草稿内容指纹")
    p_imp.add_argument("--expected-saved-at", default=None, help="更新时可用：原草稿保存时间")
    p_imp.add_argument("--binding", action="append", default=[], help="显式资源绑定")
    p_imp.add_argument("--no-auto-layout", action="store_true", help="禁用缺失坐标自动排版")
    p_imp.set_defaults(func=cmd_import)

    p_exp = sub.add_parser("export", help="从目标中台导出 Chatflow / Workflow 为 app.yaml 或 ZIP 应用包")
    p_exp.add_argument("app_id", help="应用 ID")
    p_exp.add_argument("--format", choices=["yaml", "zip"], default="yaml")
    p_exp.add_argument("--out", default=None, help="输出文件路径")
    p_exp.set_defaults(func=cmd_export)

    p_pack = sub.add_parser("pack", help="将 app.yaml 与声明的 assets/ 安全打包为 ZIP 应用包")
    p_pack.add_argument("path", help="app.yaml 路径")
    p_pack.add_argument("--out", default=None, help="输出 .zip 路径")
    p_pack.set_defaults(func=cmd_pack)

    p_unpack = sub.add_parser("unpack", help="安全解压 ZIP 应用包到目标目录")
    p_unpack.add_argument("path", help=".zip 应用包路径")
    p_unpack.add_argument("--out", required=True, help="目标解压目录")
    p_unpack.set_defaults(func=cmd_unpack)

    return parser


def main(argv: list[str] | None = None) -> None:
    parser = build_parser()
    args = parser.parse_args(argv)
    args.func(args)


if __name__ == "__main__":
    main()
