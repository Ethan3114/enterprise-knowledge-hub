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


def parse_number(value: object) -> int | float | None:
    """把整数、小数或数字字符串收成数字。空值返回 None。勾选用的布尔值不算数字。"""
    if isinstance(value, bool):
        raise ValueError("要填数字")
    if isinstance(value, (int, float)):
        return value
    if value is None:
        return None
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        try:
            return float(text) if "." in text else int(text)
        except ValueError:
            raise ValueError("要填数字") from None
    raise ValueError("要填数字")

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
    # 没检索到资料时怎么办：refuse=直接回复「没找到」，free=让模型凭常识回答，handoff=转人工。
    no_hit_policy: Literal["refuse", "free", "handoff"] = "refuse"


class FormField(_Base):
    """「开始前需填写」的一个表单项。"""

    key: str
    label: str = Field(min_length=1, max_length=20)
    type: Literal["text", "textarea", "select", "multiselect", "number", "checkbox", "file", "file-list", "json_object"] = "text"
    required: bool = False
    placeholder: str = Field(default="", max_length=60)
    options: list[str] = Field(default_factory=list)
    # json_object 的结构约束。其它类型必须留空。
    json_schema: dict | None = None
    # file-list 最多几个文件。其它类型必须留空。
    max_count: int | None = Field(default=None, ge=1, le=10)
    # file / file-list 允许的扩展名，不带点。没选大类时，空列表表示不限制。
    extensions: list[str] = Field(default_factory=list, max_length=20)
    # file / file-list 接受的大类：image、document、audio、video、custom。空列表表示不按大类限制。
    file_types: list[str] = Field(default_factory=list, max_length=5)
    # file / file-list 接受的上传方式。空列表表示不限制。工具产出的文件不受这张名单限制。
    upload_methods: list[str] = Field(default_factory=list, max_length=2)
    # checkbox 没填时的默认值。没设置就保持不写入。
    default_checked: bool | None = None
    # 单行、多行的字数上限。没设置表示不限制。单行最多 256，多行最多 10000。
    max_length: int | None = None
    # 单行、多行、数字、单选没填时使用。必填却没给时仍然报错，不用默认值。
    default: str | int | float | None = None
    # 对使用者隐藏，改用默认值。文件不能隐藏。必填字段不能隐藏。
    hidden: bool = False

    @field_validator("key")
    @classmethod
    def _check_key(cls, value: str) -> str:
        if not FIELD_KEY.match(value):
            raise ValueError("字段名只能用汉字、字母、数字和下划线，最长 30 个字")
        if value[0].isdigit():
            raise ValueError("字段名不能以数字开头")
        return value

    @field_validator("placeholder", mode="before")
    @classmethod
    def _check_placeholder(cls, value: object) -> str:
        if value is None:
            return ""
        return str(value).replace("\x00", "").strip()

    @field_validator("max_length", mode="before")
    @classmethod
    def _check_max_length(cls, value: object) -> object:
        if value is None or value == "":
            return None
        if isinstance(value, bool) or not isinstance(value, int):
            raise ValueError("最多字数要填整数")
        return value

    @field_validator("default", mode="before")
    @classmethod
    def _check_default(cls, value: object) -> object:
        if value is None or value == "":
            return None
        if isinstance(value, bool):
            raise ValueError("默认值不能是勾选")
        if isinstance(value, (int, float, str)):
            return value
        raise ValueError("默认值只能是文字或数字")

    @model_validator(mode="after")
    def _check_options(self) -> "FormField":
        if self.type in {"select", "multiselect"}:
            cleaned = [item.strip() for item in self.options if item.strip()]
            if not cleaned:
                raise ValueError(f"「{self.label}」是选择类字段，至少要写一个选项")
            if len(cleaned) != len(set(cleaned)):
                raise ValueError(f"「{self.label}」的选项不能重复")
            self.options = cleaned
        else:
            self.options = []
        if self.type != "json_object":
            self.json_schema = None
        elif self.json_schema is not None and self.json_schema.get("type") not in {None, "object"}:
            raise ValueError(f"「{self.label}」的结构约束必须是对象")
        if self.type != "file-list":
            self.max_count = None
        if self.type != "checkbox":
            self.default_checked = None
        if self.type in {"file", "file-list"}:
            cleaned_extensions: list[str] = []
            for item in self.extensions:
                text = item.strip().lower().lstrip(".")
                if not text:
                    continue
                if not re.fullmatch(r"[a-z0-9]{1,10}", text):
                    raise ValueError(f"「{self.label}」的扩展名只能是字母和数字")
                if text not in cleaned_extensions:
                    cleaned_extensions.append(text)
            self.extensions = cleaned_extensions
        else:
            self.extensions = []
            self.file_types = []
            self.upload_methods = []
        if self.type in {"file", "file-list"}:
            known = ("image", "document", "audio", "video", "custom")
            self.file_types = [name for name in known if name in self.file_types]
            self.upload_methods = [name for name in ("local_file", "remote_url") if name in self.upload_methods]
        if self.type not in {"text", "textarea"}:
            self.max_length = None
        elif self.max_length is not None:
            if self.max_length < 1:
                raise ValueError(f"「{self.label}」的最多字数至少是 1")
            cap = 256 if self.type == "text" else 10000
            if self.max_length > cap:
                raise ValueError(f"「{self.label}」{'单行最多 256 个字' if self.type == 'text' else '多行最多 10000 个字'}")
        if self.type in {"file", "file-list"} or self.required:
            self.hidden = False
        if self.type not in {"text", "textarea", "number", "select"}:
            self.default = None
        elif self.type == "number":
            try:
                self.default = parse_number(self.default)
            except ValueError:
                raise ValueError(f"「{self.label}」的默认值要是数字") from None
        elif self.default is not None:
            if not isinstance(self.default, str):
                raise ValueError(f"「{self.label}」的默认值要是文字")
            self.default = self.default.replace("\x00", "").strip() or None
            if self.type == "select" and self.default is not None and self.default not in self.options:
                raise ValueError(f"「{self.label}」的默认值要在选项里")
            if self.default and self.max_length and len(self.default) > self.max_length:
                raise ValueError(f"「{self.label}」的默认值不能超过 {self.max_length} 个字")
        return self


class ExperienceSection(_Base):
    """对话体验：开场白、推荐问题、输出格式。"""

    opening: str = Field(default="", max_length=500)
    suggestions: list[str] = Field(default_factory=list, max_length=6)
    output_format: Literal["markdown", "plain", "json"] = "markdown"
    # 是否允许在对话里上传文件（文件只用于这一次对话，不会进知识库）。
    allow_upload: bool = False
    # 转人工时给用户看的话（Agent 的「转人工」开关和「没命中时转人工」都用它）。
    handoff_message: str = Field(default="已为你转接人工客服，请稍候，客服会尽快接手。", max_length=100)

    @field_validator("suggestions")
    @classmethod
    def _clean_suggestions(cls, value: list[str]) -> list[str]:
        cleaned = [item.strip() for item in value if item.strip()]
        if any(len(item) > 60 for item in cleaned):
            raise ValueError("每个推荐问题不要超过 60 个字")
        return cleaned


class SecuritySection(_Base):
    """安全设置：回答是否必须带引用、哪些话题不回答、哪些敏感词要拦截。"""

    require_citation: bool = True
    forbidden_topics: list[str] = Field(default_factory=list, max_length=20)
    # 敏感词：用户提问里出现就拒绝回答；模型回答里出现就替换成 *。
    sensitive_words: list[str] = Field(default_factory=list, max_length=50)

    @field_validator("sensitive_words")
    @classmethod
    def _clean_words(cls, value: list[str]) -> list[str]:
        cleaned = [item.strip() for item in value if item.strip()]
        if any(len(item) > 20 for item in cleaned):
            raise ValueError("每个敏感词不要超过 20 个字")
        return list(dict.fromkeys(cleaned))

    @field_validator("forbidden_topics")
    @classmethod
    def _clean_topics(cls, value: list[str]) -> list[str]:
        cleaned = [item.strip() for item in value if item.strip()]
        if any(len(item) > 30 for item in cleaned):
            raise ValueError("每个禁止话题不要超过 30 个字")
        return cleaned


class AgentToolRef(_Base):
    """Agent 用的一个工具：toolId 指向工具库；confirm=True 表示每次调用前要用户在对话里点确认。"""

    tool_id: str
    confirm: bool = False


class AgentSection(_Base):
    """Agent 专用配置：工具、转人工、最大步数、带入的历史轮数。只有 Agent 类型的应用会读它。"""

    tools: list[AgentToolRef] = Field(default_factory=list, max_length=10)
    handoff: bool = False
    # 一次回答最多调用多少次工具；用完后模型必须直接给出答复。
    max_steps: int = Field(default=6, ge=1, le=20)
    # 带入模型的历史对话轮数（一问一答算一轮）。
    history_turns: int = Field(default=6, ge=0, le=20)

    @field_validator("tools")
    @classmethod
    def _unique_tools(cls, value: list[AgentToolRef]) -> list[AgentToolRef]:
        seen: set[str] = set()
        result = []
        for item in value:
            if item.tool_id not in seen:
                seen.add(item.tool_id)
                result.append(item)
        return result


def _empty_flow() -> dict:
    from .flow_schema import empty_flow

    return empty_flow()


class AppDraft(_Base):
    """应用草稿：一个简易应用的全部配置。"""

    prompt: str = Field(default="", max_length=8000)
    model: ModelSection = Field(default_factory=ModelSection)
    knowledge_base_ids: list[str] = Field(default_factory=list, max_length=10)
    retrieval: RetrievalSection = Field(default_factory=RetrievalSection)
    fields: list[FormField] = Field(default_factory=list, max_length=10)
    experience: ExperienceSection = Field(default_factory=ExperienceSection)
    security: SecuritySection = Field(default_factory=SecuritySection)
    agent: AgentSection = Field(default_factory=AgentSection)
    # Chat Flow 的流程图（节点、连线、全局变量）；简易应用和 Agent 里是空流程，不会被用到。
    # 格式由 flow_schema.py 定义；放在这里用延迟导入，避免两个文件互相引用。
    flow: dict = Field(default_factory=lambda: _empty_flow())

    @field_validator("flow", mode="before")
    @classmethod
    def _check_flow(cls, value: object) -> dict:
        from .flow_schema import normalize_flow

        return normalize_flow(value)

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


def default_agent_draft() -> dict:
    """一个全新空白 Agent 的默认配置：不依赖知识库，没有工具，允许自由回答。"""
    return validate_draft(
        {
            "prompt": "你是企业智能助手。需要查询信息或办理事务时，调用合适的工具；缺少必要信息时先向用户询问。使用简体中文，回答简洁。",
            "retrieval": {"noHitPolicy": "free"},
            "security": {"requireCitation": False},
            "experience": {"opening": "你好，我是智能助手，有什么可以帮你？"},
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
