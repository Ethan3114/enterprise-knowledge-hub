"""Chat Flow 与应用体系的衔接：校验时怎么确认知识库/模型/工具还在，发布前怎么拦截有问题的流程。"""

from .errors import AppError
from .flow_schema import normalize_flow
from .flow_validate import FlowRefs, errors_only, validate_flow
from .store import get_knowledge_base_row, get_model_bundle
from .store_tools import get_tool_row


def live_refs() -> FlowRefs:
    """用数据库确认引用对象还在（知识库没删、模型是对话模型、工具没删）。"""

    def model_ok(model_id: str) -> bool:
        bundle = get_model_bundle(model_id)
        return bundle is not None and bundle[1]["capability"] == "llm"

    return FlowRefs(
        knowledge_base_exists=lambda item: get_knowledge_base_row(item) is not None,
        model_exists=model_ok,
        tool_exists=lambda item: get_tool_row(item) is not None,
    )


def check_flow(raw_flow: object) -> list[dict]:
    """校验页面传来的流程；格式错误转成中文的 AppError。"""
    try:
        flow = normalize_flow(raw_flow)
    except ValueError as error:
        raise AppError(str(error)) from error
    return validate_flow(flow, live_refs())


def ensure_publishable(draft: dict) -> None:
    """发布前：流程里还有错误就不让发布，并把前几条错误说清楚。"""
    problems = errors_only(validate_flow(draft["flow"], live_refs()))
    if problems:
        shown = "；".join(item["message"] for item in problems[:3])
        more = f" 等共 {len(problems)} 处问题" if len(problems) > 3 else ""
        raise AppError(f"流程还有问题，修好后才能发布：{shown}{more}", 409)
