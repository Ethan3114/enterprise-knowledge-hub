"""Chat Flow 的流程数据格式（存在应用草稿的 flow 字段里）。

一份流程长这样（键用驼峰）：
  {
    "schemaVersion": 1,                  # 格式版本号，以后升级格式时靠它迁移旧数据
    "nodes": [{"id", "type", "title", "desc", "position": {"x","y"}, "config": {...}, "onError": "stop"}],
    "edges": [{"id", "source", "sourceHandle", "target"}],
    "settings": {"variables": [{"key","label","defaultValue"}]}   # 全局变量，用 {{全局.key}} 引用
  }

这里只管「格式对不对」（类型、长度、数量）。流程「合不合理」（有没有起点终点、有没有环、变量引用对不对）
由 flow_validate.py 检查：保存草稿时只要求格式正确，这样搭到一半的流程也能存；发布时才要求没有问题。
"""

import copy
import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator
from pydantic.alias_generators import to_camel

from .flow_nodes import NODE_SPECS, NODE_TYPES

FLOW_SCHEMA_VERSION = 1
ID_PATTERN = r"^[A-Za-z0-9_-]{1,40}$"


class _Base(BaseModel):
    model_config = ConfigDict(extra="forbid", alias_generator=to_camel, populate_by_name=True)


class Position(_Base):
    x: float = 0
    y: float = 0


class FlowNode(_Base):
    """画布上的一个节点。config 的内容由 type 决定，保存时会按 flow_nodes.py 里的模型校验并补齐默认值。"""

    id: str = Field(pattern=ID_PATTERN)
    type: Literal[NODE_TYPES]  # type: ignore[valid-type]
    title: str = Field(default="", max_length=30)
    desc: str = Field(default="", max_length=100)
    position: Position = Field(default_factory=Position)
    config: dict = Field(default_factory=dict)
    # 这个节点出错时怎么办：stop=终止流程并提示，retry=自动重试 2 次后仍失败才终止。
    on_error: Literal["stop", "retry"] = "stop"

    @model_validator(mode="after")
    def _normalize_config(self) -> "FlowNode":
        try:
            parsed = NODE_SPECS[self.type].config.model_validate(self.config)
        except ValidationError as error:
            first = error.errors()[0]
            place = ".".join(str(part) for part in first["loc"])
            reason = str(first["msg"]).removeprefix("Value error, ")
            raise ValueError(f"节点「{self.title or self.id}」的配置有误（{place}）：{reason}") from error
        self.config = parsed.model_dump(by_alias=True)
        return self


class FlowEdge(_Base):
    """一条连线：从 source 节点的某个出口（sourceHandle）连到 target 节点。"""

    id: str = Field(pattern=ID_PATTERN)
    source: str = Field(pattern=ID_PATTERN)
    target: str = Field(pattern=ID_PATTERN)
    source_handle: str = Field(default="out", min_length=1, max_length=60)


class GlobalVariable(_Base):
    """全局变量：整个流程都能用 {{全局.名称}} 取到，开始时取默认值。

    value_type 为 llm 时，默认值是一个对话模型的编号，LLM 节点可以拿它当模型。
    """

    key: str = Field(pattern=r"^[\w\u4e00-\u9fff]{1,30}$")
    label: str = Field(default="", max_length=20)
    value_type: Literal["text", "llm"] = "text"
    default_value: str = Field(default="", max_length=500)


class FlowSettings(_Base):
    variables: list[GlobalVariable] = Field(default_factory=list, max_length=20)

    @field_validator("variables")
    @classmethod
    def _unique_keys(cls, value: list[GlobalVariable]) -> list[GlobalVariable]:
        if len({item.key for item in value}) != len(value):
            raise ValueError("全局变量名不能重复")
        return value


class FlowSection(_Base):
    """整份流程。"""

    schema_version: int = Field(default=FLOW_SCHEMA_VERSION, ge=1, le=FLOW_SCHEMA_VERSION)
    nodes: list[FlowNode] = Field(default_factory=list, max_length=60)
    edges: list[FlowEdge] = Field(default_factory=list, max_length=200)
    settings: FlowSettings = Field(default_factory=FlowSettings)

    @model_validator(mode="after")
    def _unique_ids(self) -> "FlowSection":
        if len({item.id for item in self.nodes}) != len(self.nodes):
            raise ValueError("节点编号重复")
        if len({item.id for item in self.edges}) != len(self.edges):
            raise ValueError("连线编号重复")
        return self


def empty_flow() -> dict:
    """没有任何节点的空流程（简易应用和 Agent 的草稿里也带着它，不会被用到）。"""
    return FlowSection().model_dump(by_alias=True)


def _rewrite_llm_answer_refs(raw: dict) -> dict:
    """旧流程用 {{LLM节点.回答}}。LLM 的输出改成 text 之后，保存时把这些引用改过来。"""
    nodes = raw.get("nodes")
    if not isinstance(nodes, list):
        return raw
    titles = [
        str(node.get("title") or "").strip()
        for node in nodes
        if isinstance(node, dict) and node.get("type") == "llm" and str(node.get("title") or "").strip()
    ]
    if not titles:
        return raw
    patterns = [
        (re.compile(r"\{\{\s*" + re.escape(title) + r"\s*\.\s*回答\s*\}\}"), "{{" + title + ".text}}")
        for title in titles
    ]

    def walk(value: object) -> object:
        if isinstance(value, str):
            for pattern, replacement in patterns:
                value = pattern.sub(replacement, value)
            return value
        if isinstance(value, list):
            return [walk(item) for item in value]
        if isinstance(value, dict):
            return {key: walk(item) for key, item in value.items()}
        return value

    walked = walk(copy.deepcopy(raw))
    return walked if isinstance(walked, dict) else raw


def normalize_flow(raw: object) -> dict:
    """把页面传来的流程校验成标准字典；格式不对时抛出中文错误。"""
    if not isinstance(raw, dict):
        raise ValueError("流程格式不对")
    raw = _rewrite_llm_answer_refs(raw)
    try:
        return FlowSection.model_validate(raw).model_dump(by_alias=True)
    except ValidationError as error:
        first = error.errors()[0]
        place = ".".join(str(part) for part in first["loc"])
        reason = str(first["msg"]).removeprefix("Value error, ")
        raise ValueError(f"流程格式有误（{place}）：{reason}") from error


def sync_start_fields(draft: dict) -> dict:
    """Chat Flow 的「开始」节点表单入参同步到草稿的 fields，这样运行页和对话页沿用现有的表单逻辑。"""
    start = next((node for node in draft["flow"]["nodes"] if node["type"] == "start"), None)
    if start is None:
        return draft
    draft["fields"] = start["config"]["fields"]
    draft["experience"]["allowUpload"] = bool(start["config"]["allowUpload"])
    return draft

