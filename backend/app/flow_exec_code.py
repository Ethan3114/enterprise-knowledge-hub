"""代码节点：跑一段 Python，输入是上游变量，输出是 main 返回的字典。

和 Dify 的代码节点一样，脚本要定义 main。允许的库只有 json、re、math、datetime、
base64、hashlib、collections，以及本平台的 hubclean。不能读服务器文件，也不能随意导入系统库。
"""

from __future__ import annotations

import ast
import inspect
import sys
import threading
from collections.abc import Iterator

from . import hubclean
from .errors import AppError
from .flow_exec_common import ExecContext, NodeResult, clip

ALLOWED_MODULES = {"json", "re", "math", "datetime", "base64", "hashlib", "collections", "hubclean"}
FORBIDDEN_CALLS = {"exec", "eval", "open", "compile", "__import__", "globals", "locals", "getattr", "setattr", "delattr", "input"}
CODE_TIMEOUT_SECONDS = 20
# 去水印、提交、下载可能要几分钟，比普通计算放宽。普通代码仍是 20 秒。
CLEAN_TIMEOUT_SECONDS = 600
OUTPUT_MAX = 100_000

_SAFE_BUILTINS = {
    "None": None,
    "True": True,
    "False": False,
    "len": len,
    "range": range,
    "str": str,
    "int": int,
    "float": float,
    "bool": bool,
    "list": list,
    "dict": dict,
    "tuple": tuple,
    "set": set,
    "enumerate": enumerate,
    "zip": zip,
    "min": min,
    "max": max,
    "sum": sum,
    "abs": abs,
    "round": round,
    "sorted": sorted,
    "reversed": reversed,
    "map": map,
    "filter": filter,
    "isinstance": isinstance,
    "repr": repr,
    "any": any,
    "all": all,
    "Exception": Exception,
    "ValueError": ValueError,
    "TypeError": TypeError,
    "KeyError": KeyError,
}


def run_code(ctx: ExecContext, node: dict) -> Iterator[dict]:
    config = node["config"]
    arguments = {key: ctx.pool.render(value) for key, value in config["inputs"].items()}
    user = ctx.plan.user if ctx.plan is not None else None
    user_id = user.id if user is not None else ""
    returned = yield from _run_limited(config["code"], arguments, user_id, list(ctx.state.get("uploadIds") or []))
    outputs = {}
    for key in config["outputs"]:
        value = returned.get(key, "")
        text = value if isinstance(value, str) else "" if value is None else str(value)
        if len(text) > OUTPUT_MAX:
            text = text[:OUTPUT_MAX]
        outputs[key] = text
    detail = "代码已运行"
    preview = next(iter(outputs.values()), "")
    return NodeResult(outputs, detail=detail, output=clip(preview))
    yield


def _run_limited(code: str, arguments: dict[str, str], user_id: str, upload_ids: list[str]) -> Iterator[dict]:
    _check_script(code)
    timeout = CLEAN_TIMEOUT_SECONDS if "hubclean" in code else CODE_TIMEOUT_SECONDS
    box: dict = {}

    def work() -> None:
        hubclean.activate(user_id, upload_ids)
        try:
            box["value"] = _execute(code, arguments)
        except AppError as error:
            box["error"] = error
        except Exception as error:
            box["error"] = AppError(f"代码运行失败：{error}")
        finally:
            hubclean.clear()

    thread = threading.Thread(target=work, daemon=True)
    thread.start()
    waited = 0.0
    while thread.is_alive():
        yield {"type": "status", "text": "代码运行中"}
        thread.join(0.4)
        waited += 0.4
        if thread.is_alive() and waited >= timeout:
            raise AppError(f"代码运行超过 {int(timeout)} 秒，已停止")
    if "error" in box:
        raise box["error"]
    value = box.get("value")
    if not isinstance(value, dict):
        raise AppError("代码的 main 必须返回一个字典，键是要交给后面节点的字段名")
    return value


def _execute(code: str, arguments: dict[str, str]) -> dict:
    sys.modules["hubclean"] = hubclean
    builtins = dict(_SAFE_BUILTINS)
    builtins["__import__"] = _limited_import
    namespace = {"__builtins__": builtins}
    exec(compile(code, "<代码节点>", "exec"), namespace)  # noqa: S102  代码节点本身就是要执行用户写的 main
    main = namespace.get("main")
    if not callable(main):
        raise AppError("代码里要定义 main 函数")
    signature = inspect.signature(main)
    kwargs = {}
    for name, param in signature.parameters.items():
        if param.kind in (inspect.Parameter.VAR_POSITIONAL, inspect.Parameter.VAR_KEYWORD):
            raise AppError("main 不要使用 *args 或 **kwargs，请把每个输入写成单独的参数")
        kwargs[name] = arguments.get(name, "")
    return main(**kwargs)


def _limited_import(name, globals=None, locals=None, fromlist=(), level=0):
    root = (name or "").split(".", 1)[0]
    if level or root not in ALLOWED_MODULES:
        raise ImportError(f"代码节点不能导入 {name or '这个模块'}")
    return __import__(name, globals, locals, fromlist, level)


def _check_script(code: str) -> None:
    try:
        tree = ast.parse(code)
    except SyntaxError as error:
        raise AppError(f"代码语法不对：{error.msg}") from error
    has_main = False
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef) and node.name == "main":
            has_main = True
        if isinstance(node, ast.Import):
            for alias in node.names:
                root = alias.name.split(".", 1)[0]
                if root not in ALLOWED_MODULES:
                    raise AppError(f"代码节点不能导入 {alias.name}")
        if isinstance(node, ast.ImportFrom):
            root = (node.module or "").split(".", 1)[0]
            if node.level or root not in ALLOWED_MODULES:
                raise AppError(f"代码节点不能导入 {node.module or '这个模块'}")
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in FORBIDDEN_CALLS:
            raise AppError(f"代码节点不能使用 {node.func.id}")
        if isinstance(node, ast.Attribute) and node.attr.startswith("_"):
            raise AppError("代码节点不能访问内部属性")
        if isinstance(node, ast.Name) and node.id.startswith("__"):
            raise AppError("代码节点不能使用内部名称")
    if not has_main:
        raise AppError("代码里要定义 main 函数")
