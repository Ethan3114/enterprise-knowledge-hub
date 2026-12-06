"""Chat Flow 的节点定义：每种节点能配置什么、有哪几个出口、会产出哪些变量。

这是流程格式的「字典」：
  - 配置模型（XxxConfig）：节点属性面板里能填的东西，保存时按它校验、补默认值；
  - NODE_SPECS：每种节点的中文名、分类、是否终点、出口（handles）、产出变量（outputs）、含变量引用的文本（texts）；
  - 前端 src/flow/nodeCatalog.ts 里有一份对应的展示信息（图标、颜色、说明），两边的节点类型名必须一致。

变量写法：{{节点名称.字段}}，例如 {{开始.用户问题}}、{{知识库检索.引用内容}}。
"""

import re
from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from pydantic.alias_generators import to_camel

from .app_schema import FormField

# 变量引用：{{名称.字段}}，名称里不能有点和花括号。
VARIABLE_REF = re.compile(r"\{\{\s*([^{}.]+?)\s*\.\s*([^{}]+?)\s*\}\}")
# 系统变量和全局变量的「节点名」。
SYSTEM_NS = "系统"
GLOBAL_NS = "全局"
SYSTEM_VARIABLES = [("当前日期", "当前日期"), ("当前时间", "当前时间"), ("用户名", "当前用户")]

NODE_TYPES = (
    "start", "form", "choice", "knowledge", "doc_parse", "llm", "classify", "extract", "tool",
    "branch", "text_join", "reply", "handoff", "end", "loop", "parallel", "join",
)
# 比较运算：左值 op 右值。empty / not_empty 不需要右值。
OPERATORS = {
    "eq": "等于", "ne": "不等于", "contains": "包含", "not_contains": "不包含",
    "starts_with": "开头是", "gt": "大于", "lt": "小于", "empty": "为空", "not_empty": "不为空",
}
NO_RIGHT_OPERATORS = {"empty", "not_empty"}
ELSE_HANDLE = "else"
DEFAULT_HANDLE = "out"


class _Config(BaseModel):
    """节点配置的公共设置：禁止多余字段，对外用驼峰键。"""

    # protected_namespaces 清空：AI 对话节点有 model_config_id 这样以 model_ 开头的字段名。
    model_config = ConfigDict(extra="forbid", alias_generator=to_camel, populate_by_name=True, protected_namespaces=())


class StartConfig(_Config):
    """开始：流程的入口。表单入参就是用户开始前要填的项；开启上传后，文件内容可在流程里引用。"""

    fields: list[FormField] = Field(default_factory=list, max_length=10)
    allow_upload: bool = False

    @model_validator(mode="after")
    def _unique_keys(self) -> "StartConfig":
        keys = [item.key for item in self.fields]
        if len(keys) != len(set(keys)):
            raise ValueError("开始节点的表单字段名不能重复")
        return self


class FormNodeConfig(_Config):
    """表单确认：流程停下来，请用户补充或核对一组信息，填完后继续。"""

    prompt: str = Field(default="", max_length=500)
    fields: list[FormField] = Field(default_factory=list, max_length=10)

    @model_validator(mode="after")
    def _unique_keys(self) -> "FormNodeConfig":
        keys = [item.key for item in self.fields]
        if len(keys) != len(set(keys)):
            raise ValueError("表单字段名不能重复")
        return self


class ChoiceOption(_Config):
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,40}$")
    label: str = Field(min_length=1, max_length=20)


class ChoiceConfig(_Config):
    """用户选择：流程停下来让用户点选一个选项，每个选项是一个出口。选项可以连回前面的节点（最多重来几次由 maxRounds 限制）。"""

    prompt: str = Field(default="", max_length=500)
    options: list[ChoiceOption] = Field(default_factory=list, max_length=6)
    allow_note: bool = False
    max_rounds: int = Field(default=3, ge=1, le=10)

    @field_validator("options")
    @classmethod
    def _unique_options(cls, value: list[ChoiceOption]) -> list[ChoiceOption]:
        if len({item.id for item in value}) != len(value):
            raise ValueError("选项编号不能重复")
        return value


class KnowledgeConfig(_Config):
    """知识库检索：按「检索问题」在选定的知识库里找资料，产出引用内容。"""

    knowledge_base_ids: list[str] = Field(default_factory=list, max_length=10)
    query: str = Field(default="{{开始.用户问题}}", max_length=1000)
    mode: Literal["hybrid", "semantic", "keyword"] = "hybrid"
    top_k: int = Field(default=5, ge=1, le=20)
    threshold: float = Field(default=0.0, ge=0, le=1)


class DocParseConfig(_Config):
    """文档解析：把用户上传的文件读成文字（没有上传文件时产出空内容）。"""


class LlmConfig(_Config):
    """AI 对话：用选定的模型按提示词生成一段文字。"""

    model_config_id: str | None = None
    temperature: float = Field(default=0.3, ge=0, le=1)
    max_tokens: int = Field(default=1500, ge=64, le=8000)
    system: str = Field(default="你是企业知识库助手，使用简体中文，只依据给定资料回答。", max_length=4000)
    prompt: str = Field(default="{{开始.用户问题}}", max_length=8000)
    history_turns: int = Field(default=0, ge=0, le=20)


class Category(_Config):
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,40}$")
    label: str = Field(min_length=1, max_length=20)
    hint: str = Field(default="", max_length=100)


class ClassifyConfig(_Config):
    """问题分类：让模型把一段文字归到某个类别，每个类别是一个出口。"""

    model_config_id: str | None = None
    input: str = Field(default="{{开始.用户问题}}", max_length=2000)
    categories: list[Category] = Field(default_factory=list, max_length=8)

    @field_validator("categories")
    @classmethod
    def _unique_categories(cls, value: list[Category]) -> list[Category]:
        if len({item.id for item in value}) != len(value):
            raise ValueError("类别编号不能重复")
        return value


class ExtractField(_Config):
    key: str = Field(pattern=r"^[\w\u4e00-\u9fff]{1,30}$")
    hint: str = Field(default="", max_length=100)


class ExtractConfig(_Config):
    """信息提取：让模型从一段文字里把指定的几项信息找出来，每一项是一个输出变量。"""

    model_config_id: str | None = None
    input: str = Field(default="", max_length=8000)
    fields: list[ExtractField] = Field(default_factory=list, max_length=12)

    @field_validator("fields")
    @classmethod
    def _unique_fields(cls, value: list[ExtractField]) -> list[ExtractField]:
        if len({item.key for item in value}) != len(value):
            raise ValueError("要提取的项名称不能重复")
        return value


class ToolConfig(_Config):
    """调用工具：把变量填进工具参数，调用工具库里的工具，产出结果。"""

    tool_id: str | None = None
    args: dict[str, str] = Field(default_factory=dict)
    confirm: bool = False

    @field_validator("args")
    @classmethod
    def _limit_args(cls, value: dict[str, str]) -> dict[str, str]:
        if len(value) > 20 or any(len(item) > 2000 for item in value.values()):
            raise ValueError("工具参数太多或太长")
        return value


class Rule(_Config):
    left: str = Field(default="", max_length=500)
    op: Literal["eq", "ne", "contains", "not_contains", "starts_with", "gt", "lt", "empty", "not_empty"] = "eq"
    right: str = Field(default="", max_length=500)


class Condition(_Config):
    """一个分支：满足规则就走这个出口。match=all 要求全部满足，any 满足任一条即可。"""

    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,40}$")
    label: str = Field(min_length=1, max_length=20)
    match: Literal["all", "any"] = "all"
    rules: list[Rule] = Field(default_factory=list, max_length=10)


class BranchConfig(_Config):
    """条件分支：从上到下判断，命中第一个条件就走它的出口，都不满足走「否则」。"""

    conditions: list[Condition] = Field(default_factory=list, max_length=6)

    @field_validator("conditions")
    @classmethod
    def _unique_conditions(cls, value: list[Condition]) -> list[Condition]:
        if len({item.id for item in value}) != len(value) or any(item.id == ELSE_HANDLE for item in value):
            raise ValueError("分支编号不能重复")
        return value


class TextJoinConfig(_Config):
    """文本拼接：把几个变量和文字拼成一段新文本。"""

    template: str = Field(default="", max_length=8000)


class ReplyConfig(_Config):
    """指定回复：把一段文字（可含变量）直接回复给用户。"""

    content: str = Field(default="", max_length=8000)


class HandoffConfig(_Config):
    """转人工：结束流程并转给人工客服，原因会随对话一起交给客服。"""

    reason: str = Field(default="", max_length=500)


class EndConfig(_Config):
    """结束：流程在这里结束。没有可填的内容。"""


# 循环拆分方式：files=按上传的文件拆（每个文件一项）、lines=每行一项、blocks=空行隔开的每段一项、
# separator=按自己写的分隔符拆、json=内容本身是 JSON 数组。
LOOP_SPLITS = ("files", "lines", "blocks", "separator", "json")
LOOP_BODY_HANDLE = "body"
LOOP_DONE_HANDLE = "done"
LOOP_MAX_ITEMS = 30
PARALLEL_MAX_BRANCHES = 5
# 循环里每一项自己的变量：只能在循环体里用。结果类变量要等循环结束后才有完整的值。
LOOP_ITEM_FIELDS = ("当前项", "当前项名称", "序号")
LOOP_RESULT_FIELDS = ("总数", "结果", "已处理数")


class LoopConfig(_Config):
    """循环：把一份内容拆成多项，每一项都把「循环体」里的节点跑一遍，最后汇总每一项的收集内容，从「完成后」出口继续。"""

    source: str = Field(default="", max_length=8000)
    split: Literal["files", "lines", "blocks", "separator", "json"] = "files"
    separator: str = Field(default="", max_length=20)
    max_items: int = Field(default=10, ge=1, le=LOOP_MAX_ITEMS)
    collect: str = Field(default="", max_length=4000)


class ParallelBranch(_Config):
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,40}$")
    label: str = Field(min_length=1, max_length=20)


class ParallelConfig(_Config):
    """并行：同时跑几个分支（每个分支是一个出口），都跑完后在同一个「汇合」节点碰头。"""

    branches: list[ParallelBranch] = Field(default_factory=list, max_length=PARALLEL_MAX_BRANCHES)

    @field_validator("branches")
    @classmethod
    def _unique_branches(cls, value: list[ParallelBranch]) -> list[ParallelBranch]:
        if len({item.id for item in value}) != len(value):
            raise ValueError("并行分支编号不能重复")
        return value


class JoinConfig(_Config):
    """汇合：等并行的每个分支都跑完，把各分支的结果拼成一段「汇总」。"""

    template: str = Field(default="", max_length=8000)


@dataclass(frozen=True)
class NodeSpec:
    label: str
    config: type[_Config]
    terminal: bool
    handles: Callable[[dict], list[str]]
    outputs: Callable[[dict], list[str]]
    texts: Callable[[dict], list[tuple[str, str]]]


def _single(_config: dict) -> list[str]:
    return [DEFAULT_HANDLE]


def _none(_config: dict) -> list[str]:
    return []


def _no_text(_config: dict) -> list[tuple[str, str]]:
    return []


def _start_outputs(config: dict) -> list[str]:
    result = ["用户问题"]
    result += [item["key"] for item in config.get("fields", [])]
    if config.get("allowUpload"):
        result += ["文件内容", "文件名"]
    return result


def _form_outputs(config: dict) -> list[str]:
    return [item["key"] for item in config.get("fields", [])]


def _tool_texts(config: dict) -> list[tuple[str, str]]:
    return [(f"参数「{key}」", value) for key, value in config.get("args", {}).items()]


def _branch_texts(config: dict) -> list[tuple[str, str]]:
    result = []
    for condition in config.get("conditions", []):
        for rule in condition.get("rules", []):
            result.append((f"条件「{condition['label']}」的判断对象", rule.get("left", "")))
            result.append((f"条件「{condition['label']}」的比较值", rule.get("right", "")))
    return result


NODE_SPECS: dict[str, NodeSpec] = {
    "start": NodeSpec("开始", StartConfig, False, _single, _start_outputs, _no_text),
    "form": NodeSpec("表单确认", FormNodeConfig, False, _single, _form_outputs, lambda c: [("提示语", c.get("prompt", ""))]),
    "choice": NodeSpec(
        "用户选择", ChoiceConfig, False,
        lambda c: [item["id"] for item in c.get("options", [])],
        lambda c: ["选择", "补充说明"],
        lambda c: [("提示语", c.get("prompt", ""))],
    ),
    "knowledge": NodeSpec(
        "知识库检索", KnowledgeConfig, False, _single, lambda c: ["引用内容", "引用数量"],
        lambda c: [("检索问题", c.get("query", ""))],
    ),
    "doc_parse": NodeSpec("文档解析", DocParseConfig, False, _single, lambda c: ["文档内容", "文件名"], _no_text),
    "llm": NodeSpec(
        "AI 对话", LlmConfig, False, _single, lambda c: ["回答"],
        lambda c: [("系统提示词", c.get("system", "")), ("提示词", c.get("prompt", ""))],
    ),
    "classify": NodeSpec(
        "问题分类", ClassifyConfig, False,
        lambda c: [item["id"] for item in c.get("categories", [])], lambda c: ["分类"],
        lambda c: [("待分类内容", c.get("input", ""))],
    ),
    "extract": NodeSpec(
        "信息提取", ExtractConfig, False, _single, lambda c: [item["key"] for item in c.get("fields", [])],
        lambda c: [("待提取内容", c.get("input", ""))],
    ),
    "tool": NodeSpec("调用工具", ToolConfig, False, _single, lambda c: ["结果"], _tool_texts),
    "branch": NodeSpec(
        "条件分支", BranchConfig, False,
        lambda c: [item["id"] for item in c.get("conditions", [])] + [ELSE_HANDLE],
        lambda c: ["命中分支"], _branch_texts,
    ),
    "text_join": NodeSpec(
        "文本拼接", TextJoinConfig, False, _single, lambda c: ["文本"], lambda c: [("拼接模板", c.get("template", ""))]
    ),
    "reply": NodeSpec("指定回复", ReplyConfig, False, _single, _none, lambda c: [("回复内容", c.get("content", ""))]),
    "handoff": NodeSpec("转人工", HandoffConfig, True, _none, _none, lambda c: [("转人工原因", c.get("reason", ""))]),
    "end": NodeSpec("结束", EndConfig, True, _none, _none, _no_text),
    "loop": NodeSpec(
        "循环", LoopConfig, False, lambda c: [LOOP_BODY_HANDLE, LOOP_DONE_HANDLE],
        lambda c: [*LOOP_ITEM_FIELDS, *LOOP_RESULT_FIELDS],
        lambda c: [("要处理的内容", c.get("source", "")), ("每一项的收集内容", c.get("collect", ""))],
    ),
    "parallel": NodeSpec("并行", ParallelConfig, False, lambda c: [item["id"] for item in c.get("branches", [])], _none, _no_text),
    "join": NodeSpec("汇合", JoinConfig, False, _single, lambda c: ["汇总"], lambda c: [("汇总模板", c.get("template", ""))]),
}


def node_handles(node_type: str, config: dict) -> list[str]:
    """这个节点有哪些出口（连线的起点）。"""
    return NODE_SPECS[node_type].handles(config)


def node_outputs(node_type: str, config: dict) -> list[str]:
    """这个节点产出哪些变量字段，别的节点可以用 {{节点名.字段}} 引用。"""
    return NODE_SPECS[node_type].outputs(config)
