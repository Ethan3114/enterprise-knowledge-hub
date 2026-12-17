"""Chat Flow 与应用体系的衔接：校验时怎么确认知识库/模型/工具还在，发布前怎么拦截有问题的流程。"""

from .app_store import get_app_row
from .errors import AppError
from .flow_schema import normalize_flow
from .flow_validate import FlowRefs, errors_only, validate_flow
from .store import get_knowledge_base_row, get_model_bundle
from .store_tools import get_tool_row
from .app_versions import live_config


def _has_subapp_cycle(start_app_id: str, target_app_id: str) -> bool:
    """沿已发布子应用链路深度搜索，检查是否会回到 start_app_id。"""
    seen: set[str] = set()
    stack = [target_app_id]
    while stack:
        current = stack.pop()
        if current == start_app_id:
            return True
        if current in seen:
            continue
        seen.add(current)
        cfg = live_config(current)
        flow = cfg.get("flow") if isinstance(cfg, dict) else None
        if not isinstance(flow, dict):
            continue
        for node in flow.get("nodes") or []:
            if node.get("type") == "subapp":
                nxt = str((node.get("config") or {}).get("appId") or "").strip()
                if nxt:
                    stack.append(nxt)
    return False


def live_refs(current_app_id: str | None = None) -> FlowRefs:
    """用数据库确认引用对象还在（知识库没删、模型是对话模型、工具没删、子应用已发布且无递归）。"""

    def model_ok(model_id: str) -> bool:
        bundle = get_model_bundle(model_id)
        return bundle is not None and bundle[1]["capability"] == "llm"

    def app_published(app_id: str) -> bool:
        row = get_app_row(app_id)
        return row is not None and row["status"] == "published" and live_config(app_id) is not None

    return FlowRefs(
        knowledge_base_exists=lambda item: get_knowledge_base_row(item) is not None,
        model_exists=model_ok,
        tool_exists=lambda item: get_tool_row(item) is not None,
        app_published_exists=app_published,
        subapp_has_cycle=(lambda target: _has_subapp_cycle(current_app_id, target)) if current_app_id else None,
        current_app_id=current_app_id,
    )


def check_flow(raw_flow: object, app_id: str | None = None) -> list[dict]:
    """校验页面传来的流程；格式错误转成中文的 AppError。"""
    try:
        flow = normalize_flow(raw_flow)
    except ValueError as error:
        raise AppError(str(error)) from error
    return validate_flow(flow, live_refs(app_id))


def ensure_publishable(draft: dict, app_id: str | None = None) -> None:
    """发布前：流程里还有错误就不让发布，并把前几条错误说清楚。"""
    problems = errors_only(validate_flow(draft["flow"], live_refs(app_id)))
    if problems:
        shown = "；".join(item["message"] for item in problems[:3])
        more = f" 等共 {len(problems)} 处问题" if len(problems) > 3 else ""
        raise AppError(f"流程还有问题，修好后才能发布：{shown}{more}", 409)
