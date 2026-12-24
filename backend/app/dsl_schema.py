"""知枢原生应用 DSL 格式定义、严格 YAML 解析与节点 Schema 生成。

只支持本中台的 Chatflow 与 Workflow 两类画布应用，不兼容任何第三方平台格式。
所有节点配置、出口与输出变量均直接复用 app_schema.AppDraft、flow_schema.FlowSection
以及 flow_nodes.NODE_SPECS，保证画布、YAML/应用包文件与执行引擎语义完全一致。
"""

from __future__ import annotations

import copy
import re
from typing import Any, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator
from pydantic.alias_generators import to_camel

from .app_schema import BUILTIN_VARIABLES, ICONS, SCENES, AppDraft, validate_draft
from .errors import AppError
from .flow_nodes import (
    GLOBAL_NS,
    NODE_SPECS,
    NODE_TYPES,
    OPERATORS,
    SYSTEM_NS,
    SYSTEM_VARIABLES,
    node_handles,
    node_outputs,
)
from .flow_schema import FLOW_SCHEMA_VERSION, FlowSection, sync_start_fields

NATIVE_DSL_VERSION = "zhishu.app/v1"
SUPPORTED_APP_TYPES = ("chatflow", "workflow")
COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
ALIAS_KEY_RE = re.compile(r"^[A-Za-z0-9_.-]{1,60}$")
ASSET_REL_RE = re.compile(r"^assets/[A-Za-z0-9_.\-/]{1,180}$")

# 节点在业务校验阶段（flow_validate.py）要求必填的配置字段，供 Agent 查询。
NODE_REQUIRED_FIELDS: dict[str, list[str]] = {
    "start": [],
    "start_placeholder": [],
    "trigger_schedule": ["mode"],
    "trigger_webhook": ["method"],
    "note": [],
    "form": ["fields"],
    "choice": ["options"],
    "knowledge": ["knowledgeBaseIds", "query"],
    "doc_parse": [],
    "llm": ["modelConfigId", "messages"],
    "agent": ["modelConfigId", "query"],
    "classify": ["modelConfigId", "input", "categories"],
    "extract": ["modelConfigId", "input", "fields"],
    "rewrite": ["modelConfigId", "query"],
    "tool": ["toolId"],
    "subapp": ["appId"],
    "export": ["format", "content", "filename"],
    "branch": ["conditions"],
    "text_join": ["template"],
    "reply": ["content"],
    "handoff": [],
    "end": [],
    "loop": ["source"],
    "iteration": ["source", "outputVar"],
    "code": ["code", "outputs"],
    "http": ["method", "url"],
    "assigner": ["assignments"],
    "aggregator": ["groups"],
    "list_op": ["source"],
}

NODE_EXAMPLES: dict[str, dict[str, Any]] = {
    "start": {
        "id": "start",
        "type": "start",
        "title": "开始",
        "config": {"fields": [], "allowUpload": False},
    },
    "branch": {
        "id": "route_intent",
        "type": "branch",
        "title": "意图分流",
        "config": {
            "conditions": [
                {
                    "id": "refund",
                    "label": "退款咨询",
                    "match": "any",
                    "rules": [{"left": "{{开始.用户问题}}", "op": "contains", "right": "退款"}],
                }
            ]
        },
    },
    "reply": {
        "id": "reply_ok",
        "type": "reply",
        "title": "回复用户",
        "config": {"content": "已收到：{{开始.用户问题}}"},
    },
    "end": {"id": "end", "type": "end", "title": "结束", "config": {}},
    "text_join": {
        "id": "join_1",
        "type": "text_join",
        "title": "拼接结果",
        "config": {"template": "结果：{{开始.用户问题}}"},
    },
    "code": {
        "id": "code_1",
        "type": "code",
        "title": "数据处理",
        "config": {
            "inputs": {"text": "{{开始.用户问题}}"},
            "outputs": ["结果"],
            "code": "def main(text):\n    return {\"结果\": str(text).strip()}\n",
        },
    },
    "iteration": {
        "id": "iter_1",
        "type": "iteration",
        "title": "逐项处理",
        "config": {
            "source": "{{开始.items}}",
            "outputVar": "{{处理单项.文本}}",
            "maxItems": 10,
        },
    },
    "loop": {
        "id": "loop_1",
        "type": "loop",
        "title": "循环处理",
        "config": {
            "mode": "items",
            "source": "{{开始.items}}",
            "split": "lines",
            "maxItems": 10,
            "collect": "{{循环.当前项}}",
        },
    },
    "knowledge": {
        "id": "kb_1",
        "type": "knowledge",
        "title": "知识检索",
        "config": {"knowledgeBaseIds": ["@policy_kb"], "query": "{{开始.用户问题}}", "mode": "hybrid", "topK": 5},
    },
    "llm": {
        "id": "llm_1",
        "type": "llm",
        "title": "大模型回复",
        "config": {
            "modelConfigId": "@default_llm",
            "messages": [
                {"role": "system", "edition": "basic", "text": "你是企业助手。"},
                {"role": "user", "edition": "basic", "text": "{{开始.用户问题}}"},
            ],
        },
    },
    "tool": {
        "id": "tool_1",
        "type": "tool",
        "title": "调用工具",
        "config": {"toolId": "@order_query", "args": {"order_no": "{{开始.order_no}}"}, "confirm": False},
    },
    "subapp": {
        "id": "subapp_1",
        "type": "subapp",
        "title": "调用子应用",
        "config": {"appId": "@qa_subapp", "question": "{{开始.用户问题}}", "fields": {}},
    },
}

DSL_ASSERTION_TYPES = (
    "contains",
    "not_contains",
    "equals",
    "regex",
    "has_citation",
    "source_hit",
    "tool_called",
    "handoff",
    "no_handoff",
    "must_visit",
    "forbid_visit",
    "visit_order",
    "branch_taken",
    "json_array_length",
    "json_array_equals",
    "node_output_contains",
)


def diag(
    message: str,
    *,
    level: Literal["error", "warning"] = "error",
    path: str = "",
    node_id: str | None = None,
    edge_id: str | None = None,
    hint: str = "",
    code: str = "",
    extra: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """统一的可供 Agent 消费的结构化诊断项。"""
    item: dict[str, Any] = {
        "level": level,
        "code": code,
        "path": path,
        "nodeId": node_id,
        "edgeId": edge_id,
        "message": message,
        "hint": hint,
    }
    if extra:
        item.update(extra)
    return item


class _DslBase(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
        protected_namespaces=(),
    )


class AppMetaSection(_DslBase):
    name: str = Field(min_length=1, max_length=40)
    type: Literal["chatflow", "workflow"]
    description: str = Field(default="", max_length=200)
    scene: str = Field(default="office")
    icon: str = Field(default="robot")
    color: str = Field(default="#6757e8")

    @field_validator("name")
    @classmethod
    def _clean_name(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("应用名称不能为空")
        return text

    @field_validator("scene")
    @classmethod
    def _check_scene(cls, value: str) -> str:
        if value not in SCENES:
            raise ValueError(f"不支持的业务场景「{value}」，可选：{', '.join(SCENES)}")
        return value

    @field_validator("icon")
    @classmethod
    def _check_icon(cls, value: str) -> str:
        if value not in ICONS:
            raise ValueError(f"不支持的图标「{value}」，可选：{', '.join(sorted(ICONS))}")
        return value

    @field_validator("color")
    @classmethod
    def _check_color(cls, value: str) -> str:
        if not COLOR_RE.match(value):
            raise ValueError("颜色格式需为 6 位十六进制，例如 #6757e8")
        return value


class ModelResourceRef(_DslBase):
    id: str | None = None
    name: str | None = None
    provider: str | None = None
    capability: Literal["llm"] = "llm"


class KnowledgeResourceRef(_DslBase):
    id: str | None = None
    name: str | None = None


class ToolResourceRef(_DslBase):
    id: str | None = None
    key: str | None = None
    name: str | None = None


class SubappResourceRef(_DslBase):
    id: str | None = None
    name: str | None = None
    type: str | None = None


class ResourcesSection(_DslBase):
    models: dict[str, ModelResourceRef] = Field(default_factory=dict)
    knowledge_bases: dict[str, KnowledgeResourceRef] = Field(default_factory=dict)
    tools: dict[str, ToolResourceRef] = Field(default_factory=dict)
    subapps: dict[str, SubappResourceRef] = Field(default_factory=dict)

    @field_validator("models", "knowledge_bases", "tools", "subapps")
    @classmethod
    def _check_alias_keys(cls, value: dict[str, Any]) -> dict[str, Any]:
        for key in value:
            clean = key.lstrip("@")
            if not ALIAS_KEY_RE.match(clean):
                raise ValueError(f"资源别名「{key}」不合法，只允许字母、数字、下划线、点或连字符")
        return value


class AssetEntry(_DslBase):
    path: str
    description: str = Field(default="", max_length=200)
    sha256: str | None = None

    @field_validator("path")
    @classmethod
    def _check_path(cls, value: str) -> str:
        clean = value.strip()
        if not ASSET_REL_RE.match(clean) or ".." in clean.split("/") or "//" in clean:
            raise ValueError("附件路径必须位于 assets/ 目录下且不含 .. 或特殊字符")
        return clean


class DslResumeStep(_DslBase):
    node_id: str | None = None
    kind: Literal["form", "choice", "confirm"] | None = None
    answer: dict[str, Any] | None = None
    choice: str | None = None
    note: str = ""
    approve: bool | None = None


class DslAssertion(_DslBase):
    type: Literal[DSL_ASSERTION_TYPES]  # type: ignore[valid-type]
    value: Any = ""
    node_id: str | None = None
    field: str | None = None


class DslTestCase(_DslBase):
    id: str = Field(default="", max_length=60)
    name: str = Field(min_length=1, max_length=80)
    input: str = Field(default="", max_length=4000)
    fields: dict[str, Any] = Field(default_factory=dict)
    upload_assets: list[str] = Field(default_factory=list, max_length=10)
    resumes: list[DslResumeStep] = Field(default_factory=list, max_length=10)
    must_visit: list[str] = Field(default_factory=list, max_length=40)
    forbid_visit: list[str] = Field(default_factory=list, max_length=40)
    expected_order: list[str] = Field(default_factory=list, max_length=40)
    expected_branches: dict[str, str] = Field(default_factory=dict)
    assertions: list[DslAssertion] = Field(default_factory=list, max_length=20)

    @field_validator("upload_assets")
    @classmethod
    def _check_upload_assets(cls, value: list[str]) -> list[str]:
        for item in value:
            if not ASSET_REL_RE.match(item) or ".." in item.split("/"):
                raise ValueError(f"测试附件路径「{item}」必须位于 assets/ 目录下")
        return value


class AppDslDocument(_DslBase):
    format_version: str
    app: AppMetaSection
    draft: dict[str, Any]
    resources: ResourcesSection = Field(default_factory=ResourcesSection)
    assets: list[AssetEntry] = Field(default_factory=list, max_length=32)
    tests: list[DslTestCase] = Field(default_factory=list, max_length=50)

    @field_validator("format_version")
    @classmethod
    def _check_version(cls, value: str) -> str:
        if value != NATIVE_DSL_VERSION:
            raise ValueError(f"不支持的格式版本「{value}」，当前仅支持 {NATIVE_DSL_VERSION}")
        return value


class StrictYamlError(Exception):
    def __init__(self, diagnostics: list[dict[str, Any]]) -> None:
        super().__init__(diagnostics[0]["message"] if diagnostics else "YAML 格式错误")
        self.diagnostics = diagnostics


def _check_duplicate_keys(node: yaml.Node, path: str, out: list[dict[str, Any]]) -> None:
    if isinstance(node, yaml.MappingNode):
        seen: dict[Any, int] = {}
        for key_node, val_node in node.value:
            key = key_node.value
            child_path = f"{path}.{key}" if path else str(key)
            if key in seen:
                line = key_node.start_mark.line + 1
                col = key_node.start_mark.column + 1
                out.append(
                    diag(
                        f"YAML 存在重复键「{key}」（第 {line} 行第 {col} 列，与第 {seen[key]} 行重复）",
                        path=child_path,
                        code="duplicate_key",
                        hint=f"请删除或合并重复键 {child_path}",
                    )
                )
            else:
                seen[key] = key_node.start_mark.line + 1
            _check_duplicate_keys(val_node, child_path, out)
    elif isinstance(node, yaml.SequenceNode):
        for idx, item in enumerate(node.value):
            _check_duplicate_keys(item, f"{path}[{idx}]", out)


def parse_yaml_strict(text: str) -> dict[str, Any]:
    """安全解析 YAML：使用 SafeLoader，明确拒绝重复键和非对象根节点，给出字段路径。"""
    if not isinstance(text, str) or not text.strip():
        raise StrictYamlError([diag("YAML 内容为空", path="", code="empty_yaml", hint="请提供包含 formatVersion、app、draft 的 YAML")])
    try:
        root = yaml.compose(text, Loader=yaml.SafeLoader)
    except yaml.YAMLError as error:
        mark = getattr(error, "problem_mark", None)
        where = f"第 {mark.line + 1} 行第 {mark.column + 1} 列" if mark else ""
        problem = getattr(error, "problem", None) or str(error)
        raise StrictYamlError(
            [
                diag(
                    f"YAML 语法错误{('（' + where + '）') if where else ''}：{problem}",
                    path="",
                    code="yaml_syntax",
                    hint="请检查缩进、冒号、引号或列表格式",
                )
            ]
        ) from error
    if root is None or not isinstance(root, yaml.MappingNode):
        raise StrictYamlError(
            [diag("app.yaml 顶层必须是键值映射对象", path="", code="invalid_root", hint="顶层需包含 formatVersion、app、draft 字段")]
        )
    dups: list[dict[str, Any]] = []
    _check_duplicate_keys(root, "", dups)
    if dups:
        raise StrictYamlError(dups)
    loader = yaml.SafeLoader(text)
    try:
        data = loader.construct_document(root)
    finally:
        loader.dispose()
    if not isinstance(data, dict):
        raise StrictYamlError([diag("app.yaml 顶层必须是键值映射对象", path="", code="invalid_root")])
    return data


def _format_pydantic_errors(error: ValidationError, prefix: str = "") -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for err in error.errors():
        parts = [str(part) for part in err.get("loc", ())]
        if prefix:
            parts = [prefix, *parts]
        path = ".".join(parts).replace(".[", "[")
        reason = str(err.get("msg", "字段有误")).removeprefix("Value error, ")
        err_type = err.get("type", "")
        hint = ""
        if err_type == "extra_forbidden":
            hint = f"删除未定义的字段 {path}，或执行 `./zhishu-app nodes` 查看合法字段"
        elif err_type == "missing":
            hint = f"补齐必填字段 {path}"
        items.append(diag(f"字段「{path or 'root'}」校验失败：{reason}", path=path, code=f"schema.{err_type or 'invalid'}", hint=hint))
    return items


def parse_dsl_yaml(text: str) -> tuple[dict[str, Any], set[str], list[dict[str, Any]]]:
    """解析并校验 app.yaml，返回 (标准化后的文档字典, 省略了坐标的 nodeId 集合, 诊断列表)。

    不抛异常，所有解析/格式/字段路径错误都会以结构化 diagnostics 返回。
    """
    try:
        raw = parse_yaml_strict(text)
    except StrictYamlError as error:
        return {}, set(), error.diagnostics

    # 先快速检测第三方应用格式或未知格式版本，给出明确提示
    if "formatVersion" not in raw and "format_version" not in raw:
        extra_hint = "知枢仅支持原生格式（formatVersion: zhishu.app/v1），不支持第三方平台 DSL"
        return {}, set(), [
            diag(
                "缺少必填字段 formatVersion",
                path="formatVersion",
                code="missing_format_version",
                hint=extra_hint,
            )
        ]

    # 在 draft 规范化前记录省略坐标（或 position 为 null）的节点 ID
    missing_positions: set[str] = set()
    raw_copy = copy.deepcopy(raw)
    raw_draft = raw_copy.get("draft")
    if isinstance(raw_draft, dict) and isinstance(raw_draft.get("flow"), dict):
        raw_nodes = raw_draft["flow"].get("nodes")
        if isinstance(raw_nodes, list):
            for node in raw_nodes:
                if isinstance(node, dict):
                    nid = node.get("id")
                    if "position" not in node or node.get("position") is None:
                        if isinstance(nid, str) and nid:
                            missing_positions.add(nid)
                        node.pop("position", None)

    try:
        doc = AppDslDocument.model_validate(raw_copy)
    except ValidationError as error:
        return {}, missing_positions, _format_pydantic_errors(error)

    # 校验 draft（复用 AppDraft + FlowSection + NODE_SPECS）
    if not isinstance(doc.draft, dict):
        return {}, missing_positions, [diag("draft 必须是对象", path="draft", code="invalid_draft")]
    diagnostics: list[dict[str, Any]] = []
    # 逐节点校验以提供精确 nodeId 和字段路径
    raw_flow = doc.draft.get("flow")
    if raw_flow is not None:
        if not isinstance(raw_flow, dict):
            return {}, missing_positions, [diag("draft.flow 必须是对象", path="draft.flow", code="invalid_flow")]
        try:
            FlowSection.model_validate(raw_flow)
        except ValidationError as error:
            for err in error.errors():
                loc = list(err.get("loc", ()))
                path = "draft.flow." + ".".join(str(p) for p in loc)
                node_id = None
                edge_id = None
                if len(loc) >= 2 and loc[0] == "nodes" and isinstance(loc[1], int):
                    nodes_list = raw_flow.get("nodes") or []
                    if 0 <= loc[1] < len(nodes_list) and isinstance(nodes_list[loc[1]], dict):
                        node_id = nodes_list[loc[1]].get("id")
                elif len(loc) >= 2 and loc[0] == "edges" and isinstance(loc[1], int):
                    edges_list = raw_flow.get("edges") or []
                    if 0 <= loc[1] < len(edges_list) and isinstance(edges_list[loc[1]], dict):
                        edge_id = edges_list[loc[1]].get("id")
                reason = str(err.get("msg", "格式错误")).removeprefix("Value error, ")
                diagnostics.append(
                    diag(
                        reason,
                        path=path,
                        node_id=node_id,
                        edge_id=edge_id,
                        code=f"flow.{err.get('type', 'invalid')}",
                        hint="运行 `./zhishu-app nodes` 查看节点配置结构与合法字段",
                    )
                )
            return {}, missing_positions, diagnostics

    try:
        draft = validate_draft(doc.draft)
    except AppError as error:
        return {}, missing_positions, [diag(error.message, path="draft", code="invalid_draft")]
    draft = sync_start_fields(draft)

    dumped = doc.model_dump(by_alias=True)
    dumped["draft"] = draft
    # 自动补齐未填写的测试 ID
    for idx, case in enumerate(dumped.get("tests") or [], 1):
        if not case.get("id"):
            case["id"] = f"case_{idx}"
    return dumped, missing_positions, []


def dump_dsl_yaml(document: dict[str, Any]) -> str:
    """把原生 DSL 文档序列化为可读、字段顺序稳定的 YAML。"""
    ordered: dict[str, Any] = {
        "formatVersion": document.get("formatVersion", NATIVE_DSL_VERSION),
        "app": document["app"],
    }
    if document.get("resources"):
        res = {k: v for k, v in document["resources"].items() if v}
        if res:
            ordered["resources"] = res
    ordered["draft"] = document["draft"]
    if document.get("assets"):
        ordered["assets"] = document["assets"]
    if document.get("tests"):
        ordered["tests"] = document["tests"]
    return yaml.safe_dump(
        ordered,
        allow_unicode=True,
        sort_keys=False,
        default_flow_style=False,
        width=120,
    )


def inspect_node_spec(node_type: str, raw_config: dict[str, Any] | None = None) -> dict[str, Any]:
    """根据 flow_nodes.NODE_SPECS 生成单个节点的 JSON Schema、默认值、动态出口与动态输出。"""
    if node_type not in NODE_SPECS:
        raise AppError(f"不支持的节点类型「{node_type}」，可选：{', '.join(NODE_TYPES)}", 400)
    spec = NODE_SPECS[node_type]
    defaults = spec.config().model_dump(by_alias=True)
    effective_cfg = defaults
    if raw_config is not None:
        try:
            effective_cfg = spec.config.model_validate(raw_config).model_dump(by_alias=True)
        except ValidationError as error:
            first = error.errors()[0]
            place = ".".join(str(p) for p in first["loc"])
            reason = str(first["msg"]).removeprefix("Value error, ")
            raise AppError(f"节点类型「{node_type}」的配置有误（{place}）：{reason}", 400) from error
    return {
        "type": node_type,
        "label": spec.label,
        "terminal": spec.terminal,
        "requiredFields": NODE_REQUIRED_FIELDS.get(node_type, []),
        "defaults": defaults,
        "handles": node_handles(node_type, effective_cfg),
        "outputs": node_outputs(node_type, effective_cfg),
        "jsonSchema": spec.config.model_json_schema(by_alias=True),
        "example": NODE_EXAMPLES.get(
            node_type,
            {"id": f"{node_type}_1", "type": node_type, "title": spec.label, "config": defaults},
        ),
    }


def node_catalog_schema() -> dict[str, Any]:
    """生成全部原生节点、流程结构、变量语法的完整元信息，供 CLI 与 Agent 查询。"""
    nodes = [inspect_node_spec(node_type) for node_type in NODE_TYPES]
    return {
        "formatVersion": NATIVE_DSL_VERSION,
        "flowSchemaVersion": FLOW_SCHEMA_VERSION,
        "supportedAppTypes": list(SUPPORTED_APP_TYPES),
        "scenes": SCENES,
        "icons": sorted(ICONS),
        "operators": OPERATORS,
        "variableSyntax": {
            "pattern": "{{节点名称.字段}}",
            "examples": [
                "{{开始.用户问题}}",
                "{{开始.字段名}}",
                "{{全局.变量名}}",
                "{{系统.当前日期}}",
            ],
            "globalNamespace": GLOBAL_NS,
            "systemNamespace": SYSTEM_NS,
            "systemVariables": [{"key": key, "label": label} for key, label in SYSTEM_VARIABLES],
            "builtinPromptVariables": BUILTIN_VARIABLES,
        },
        "assertionTypes": list(DSL_ASSERTION_TYPES),
        "flowJsonSchema": FlowSection.model_json_schema(by_alias=True),
        "draftJsonSchema": AppDraft.model_json_schema(by_alias=True),
        "nodes": nodes,
    }
