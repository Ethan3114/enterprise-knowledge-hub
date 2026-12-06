"""应用草稿（AppDraft）的结构和校验。

一个应用的全部可配置内容都放在一份 JSON 里（数据库 apps.draft_config 一列）：
模型和参数、提示词、绑定的知识库、检索参数、开始前要填的表单、对话体验、安全设置。
这里用 pydantic 把这份 JSON 的格式写清楚，保存和调试前都先过一遍校验，
这样存进数据库的一定是合法配置，引擎读取时不用再到处判断。

JSON 的键用驼峰（和页面、其他接口保持一致），例如 knowledgeBaseIds。
"""

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator
from pydantic.alias_generators import to_camel

from .errors import AppError

# 表单字段名：字母、数字、下划线、汉字都可以，因为提示词里要用 {{字段名}} 引用它。
FIELD_KEY = re.compile(r"^[\w\u4e00-\u9fff]{1,30}$")

# 提示词里除了表单字段，还能用这些内置变量（引擎运行时填入）。
BUILTIN_VARIABLES = ["当前时间", "当前日期"]

SCENES = {
    "report": "报告撰写",
    "service": "智能客服",
    "compliance": "制度与合同审校",
    "marketing": "营销内容",
    "office": "办公提效",
}


# 应用卡片上可选的图标名（页面里对应一组 antd 图标）。
ICONS = {"article", "report", "qa", "copy", "minutes", "robot"}


class _Base(BaseModel):
    """所有子结构的共同设置：用驼峰键，多余的键直接报错（防止拼错字段名悄悄丢数据）。"""

    # protected_namespaces 清空：我们有 model_config_id 这样以 model_ 开头的字段名。
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
        protected_namespaces=(),
    )


class ModelSection(_Base):
    """对话模型和生成参数。modelConfigId 为空表示用户在使用时自己选一个。"""

    model_config_id: str | None = None
    temperature: float = Field(default=0.2, ge=0, le=1)
    # 回复长度上限；None 表示不限制（交给模型默认值）。
    max_tokens: int | None = Field(default=None, ge=256, le=8000)


class RetrievalSection(_Base):
    """知识库检索参数。

    use_knowledge_base_settings 为 True 时完全沿用知识库自己的检索设置
    （和旧版「写文章/写周报」的行为一致）；关掉后才使用下面这几个参数。
    """

    use_knowledge_base_settings: bool = True
    mode: Literal["hybrid", "semantic", "keyword"] = "hybrid"
    top_k: int = Field(default=20, ge=1, le=100)
    threshold: float = Field(default=0.3, ge=0, le=1)
    max_context_tokens: int = Field(default=6000, ge=256, le=100000)
    rerank: bool = False
    query_optimization: bool = False
    # 没检索到资料时怎么办：refuse=直接回复「没找到」，free=让模型凭常识回答。
    no_hit_policy: Literal["refuse", "free"] = "refuse"


class FormField(_Base):
    """「开始前需填写」的一个表单项。"""

    key: str
    label: str = Field(min_length=1, max_length=20)
    type: Literal["text", "textarea", "select", "multiselect"] = "text"
    required: bool = False
    placeholder: str = Field(default="", max_length=60)
    options: list[str] = Field(default_factory=list)

    @field_validator("key")
    @classmethod
    def _check_key(cls, value: str) -> str:
        if not FIELD_KEY.match(value):
            raise ValueError("字段名只能用汉字、字母、数字和下划线，最长 30 个字")
        return value

    @model_validator(mode="after")
    def _check_options(self) -> "FormField":
        if self.type in {"select", "multiselect"}:
            cleaned = [item.strip() for item in self.options if item.strip()]
            if not cleaned:
                raise ValueError(f"「{self.label}」是选择类字段，至少要写一个选项")
            self.options = cleaned
        else:
            self.options = []
        return self


class ExperienceSection(_Base):
    """对话体验：开场白、推荐问题、输出格式。"""

    opening: str = Field(default="", max_length=500)
    suggestions: list[str] = Field(default_factory=list, max_length=6)
    output_format: Literal["markdown", "plain", "json"] = "markdown"

    @field_validator("suggestions")
    @classmethod
    def _clean_suggestions(cls, value: list[str]) -> list[str]:
        cleaned = [item.strip() for item in value if item.strip()]
        if any(len(item) > 60 for item in cleaned):
            raise ValueError("每个推荐问题不要超过 60 个字")
        return cleaned


class SecuritySection(_Base):
    """安全设置：回答是否必须带引用、哪些话题不回答。"""

    require_citation: bool = True
    forbidden_topics: list[str] = Field(default_factory=list, max_length=20)

    @field_validator("forbidden_topics")
    @classmethod
    def _clean_topics(cls, value: list[str]) -> list[str]:
        cleaned = [item.strip() for item in value if item.strip()]
        if any(len(item) > 30 for item in cleaned):
            raise ValueError("每个禁止话题不要超过 30 个字")
        return cleaned


class AppDraft(_Base):
    """应用草稿：一个简易应用的全部配置。"""

    prompt: str = Field(default="", max_length=8000)
    model: ModelSection = Field(default_factory=ModelSection)
    knowledge_base_ids: list[str] = Field(default_factory=list, max_length=10)
    retrieval: RetrievalSection = Field(default_factory=RetrievalSection)
    fields: list[FormField] = Field(default_factory=list, max_length=10)
    experience: ExperienceSection = Field(default_factory=ExperienceSection)
    security: SecuritySection = Field(default_factory=SecuritySection)

    @field_validator("knowledge_base_ids")
    @classmethod
    def _unique_kb(cls, value: list[str]) -> list[str]:
        return list(dict.fromkeys(value))

    @model_validator(mode="after")
    def _unique_field_keys(self) -> "AppDraft":
        keys = [item.key for item in self.fields]
        if len(keys) != len(set(keys)):
            raise ValueError("表单字段名不能重复")
        return self


def default_draft() -> dict:
    """一个全新空白应用的默认配置。"""
    return validate_draft(
        {
            "prompt": "你是企业知识库助手。只根据给定资料回答，使用简体中文。如果资料不足以回答，直接说资料中没有找到依据，不要编造。",
            "experience": {"opening": "你好，有什么可以帮你？"},
        }
    )


def validate_draft(raw: object) -> dict:
    """把页面传来的草稿校验成标准字典（驼峰键）。不合法时抛出中文错误。"""
    if not isinstance(raw, dict):
        raise AppError("应用配置格式不对")
    try:
        draft = AppDraft.model_validate(raw)
    except ValidationError as error:
        first = error.errors()[0]
        place = ".".join(str(part) for part in first["loc"])
        reason = str(first["msg"]).removeprefix("Value error, ")
        raise AppError(f"应用配置有误（{place}）：{reason}") from error
    return draft.model_dump(by_alias=True)


def variable_names(draft: dict) -> list[str]:
    """提示词里可以引用的变量：表单字段名 + 内置变量。"""
    return [item["key"] for item in draft["fields"]] + BUILTIN_VARIABLES
