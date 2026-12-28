"""Chat Flow 的节点定义：每种节点能配置什么、有哪几个出口、会产出哪些变量。

这是流程格式的「字典」：
  - 配置模型（XxxConfig）：节点属性面板里能填的东西，保存时按它校验、补默认值；
  - NODE_SPECS：每种节点的中文名、分类、是否终点、出口（handles）、产出变量（outputs）、含变量引用的文本（texts）；
  - 前端 src/flow/nodeCatalog.ts 里有一份对应的展示信息（图标、颜色、说明），两边的节点类型名必须一致。

变量写法：{{节点名称.字段}}，例如 {{开始.用户问题}}、{{知识库检索.引用内容}}。
"""

import json
import re
from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from pydantic.alias_generators import to_camel

from .app_schema import FormField
from .model_params import validate_stored

# 变量引用：{{名称.字段}}，名称里不能有点和花括号。
VARIABLE_REF = re.compile(r"\{\{\s*([^{}.]+?)\s*\.\s*([^{}]+?)\s*\}\}")
# 系统变量和全局变量的「节点名」。
SYSTEM_NS = "系统"
GLOBAL_NS = "全局"
SYSTEM_VARIABLES = [
    ("当前日期", "当前日期"), ("当前时间", "当前时间"), ("用户名", "当前用户"),
    ("用户编号", "用户编号"), ("user_id", "用户编号"), ("sys.user_id", "用户编号"),
    ("应用编号", "应用编号"), ("app_id", "应用编号"), ("sys.app_id", "应用编号"),
    ("流程编号", "流程编号"), ("workflow_id", "流程编号"), ("sys.workflow_id", "流程编号"),
    ("运行编号", "运行编号"), ("workflow_run_id", "运行编号"), ("sys.workflow_run_id", "运行编号"),
    ("对话编号", "对话编号"), ("conversation_id", "对话编号"), ("sys.conversation_id", "对话编号"),
    ("对话轮次", "对话轮次"), ("dialogue_count", "对话轮次"), ("sys.dialogue_count", "对话轮次"),
    ("时间戳", "时间戳"), ("timestamp", "时间戳"), ("sys.timestamp", "时间戳"),
]

NODE_TYPES = (
    "start", "start_placeholder", "trigger_schedule", "trigger_webhook", "note",
    "form", "choice", "knowledge", "doc_parse", "llm", "agent", "classify", "extract", "rewrite", "tool", "subapp", "export",
    "branch", "text_join", "reply", "handoff", "end", "loop", "iteration",
    "code", "http", "assigner", "aggregator", "list_op",
)
# 能当流程入口的节点。用户输入最多一个；定时和 Webhook 可以再加。谁被触发，就从谁往后跑。
ENTRY_TYPES = ("start", "trigger_schedule", "trigger_webhook")
# 用户输入节点上由这一轮运行填入的字段，作者不能拿它们当自定义字段名。
START_PRESETS = ("用户问题", "上传文件")
# 比较运算：左值 op 右值。empty / not_empty 不需要右值。
OPERATORS = {
    "eq": "等于", "ne": "不等于", "contains": "包含", "not_contains": "不包含",
    "starts_with": "开头是", "gt": "大于", "gte": "大于等于", "lt": "小于", "lte": "小于等于",
    "empty": "为空", "not_empty": "不为空",
}
NO_RIGHT_OPERATORS = {"empty", "not_empty"}
ELSE_HANDLE = "else"
DEFAULT_HANDLE = "out"


class _Config(BaseModel):
    """节点配置的公共设置：禁止多余字段，对外用驼峰键。"""

    # protected_namespaces 清空：AI 对话节点有 model_config_id 这样以 model_ 开头的字段名。
    model_config = ConfigDict(extra="forbid", alias_generator=to_camel, populate_by_name=True, protected_namespaces=())


class StartConfig(_Config):
    """用户输入：作者只声明要向人收哪些字段。这一轮的问题和上传的文件由运行时填入。"""

    fields: list[FormField] = Field(default_factory=list, max_length=10)
    allow_upload: bool = False

    @model_validator(mode="after")
    def _unique_keys(self) -> "StartConfig":
        keys = [item.key for item in self.fields]
        if len(keys) != len(set(keys)):
            raise ValueError("开始节点的表单字段名不能重复")
        labels = [item.label.strip() or item.label for item in self.fields]
        if len(labels) != len(set(labels)):
            raise ValueError("开始节点的显示名不能重复")
        reserved = [key for key in keys if key in (*START_PRESETS, "userinput.query", "userinput.files")]
        if reserved:
            raise ValueError("用户问题、上传文件和系统变量由这一轮运行填入，不能当作自定义字段")
        return self


class PlaceholderConfig(_Config):
    """还没选定的入口。发布前必须换成用户输入、定时或 Webhook。"""


class NoteConfig(_Config):
    """便签和评论只写在画布上，不参与运行。"""

    text: str = Field(default="", max_length=500)
    color: str = Field(default="#fffbe6", max_length=30)
    width: float | None = Field(default=None, ge=120, le=800)
    height: float | None = Field(default=None, ge=80, le=600)


class ScheduleConfig(_Config):
    """定时触发：到点由平台另开一次运行。节点本身只交出触发时间。"""

    mode: Literal["visual", "cron"] = "visual"
    frequency: Literal["hourly", "daily", "weekly", "monthly"] = "daily"
    cron_expression: str = Field(default="", max_length=80)
    timezone: str = Field(default="Asia/Shanghai", max_length=60)
    minute: int = Field(default=0, ge=0, le=59)
    time: str = Field(default="09:00", pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    # 0 是周日，1 是周一，和 Cron 的星期一致。
    weekdays: list[int] = Field(default_factory=list, max_length=7)
    month_days: list[int] = Field(default_factory=lambda: [1], max_length=31)

    @field_validator("weekdays")
    @classmethod
    def _weekdays(cls, value: list[int]) -> list[int]:
        if any(day < 0 or day > 6 for day in value):
            raise ValueError("星期只能是 0 到 6，0 是周日")
        if len(set(value)) != len(value):
            raise ValueError("星期不能重复")
        return value

    @field_validator("month_days")
    @classmethod
    def _month_days(cls, value: list[int]) -> list[int]:
        if any(day < 1 or day > 31 for day in value):
            raise ValueError("日期只能是 1 到 31")
        if len(set(value)) != len(value):
            raise ValueError("日期不能重复")
        return value

    @model_validator(mode="after")
    def _schedule_runs(self) -> "ScheduleConfig":
        from .flow_schedule import cron_expression_of, describe_schedule_error

        message = describe_schedule_error(
            self.mode, self.frequency, self.minute, self.time, list(self.weekdays), list(self.month_days),
            self.cron_expression, self.timezone,
        )
        if message:
            raise ValueError(message)
        # 可视化配置也落成 Cron，调度时只认这一串。
        if self.mode == "visual":
            self.cron_expression = cron_expression_of(
                "visual", self.frequency, self.minute, self.time, list(self.weekdays), list(self.month_days), ""
            )
        return self


class WebhookField(_Config):
    name: str = Field(pattern=r"^[\w\u4e00-\u9fff]{1,30}$")
    required: bool = False


class WebhookConfig(_Config):
    """Webhook：平台收下请求后，按这里声明的字段交给后面的节点。"""

    token: str = Field(default="", pattern=r"^$|^[a-f0-9]{32}$")
    method: Literal["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"] = "POST"
    content_type: Literal["application/json", "text/plain"] = "application/json"
    headers: list[WebhookField] = Field(default_factory=list, max_length=20)
    params: list[WebhookField] = Field(default_factory=list, max_length=20)
    body: list[WebhookField] = Field(default_factory=list, max_length=20)
    status_code: int = Field(default=200, ge=200, le=599)
    response_body: str = Field(default="", max_length=2000)

    @model_validator(mode="after")
    def _unique_names(self) -> "WebhookConfig":
        names = [item.name for item in [*self.headers, *self.params, *self.body]]
        if len(names) != len(set(names)):
            raise ValueError("Webhook 要接收的字段名不能重复")
        if "原始请求" in names:
            raise ValueError("「原始请求」是系统带上的，不能当作自定义字段")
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
    """文档解析：解析选定的 File / Array[File] 变量；未指定时沿用本轮全部上传文件。"""

    variable_selector: str = Field(default="", max_length=200)


class LlmMessage(_Config):
    """一条提示词。basic 用 {{节点.字段}} 和 {{上下文}}；jinja2 用节点上声明的变量名。"""

    role: Literal["system", "user", "assistant"] = "user"
    edition: Literal["basic", "jinja2"] = "basic"
    text: str = Field(default="", max_length=8000)
    jinja2_text: str = Field(default="", max_length=8000)


class LlmJinjaVar(_Config):
    variable: str = Field(pattern=r"^[\w\u4e00-\u9fff]{1,30}$")
    selector: str = Field(default="", max_length=200)


class LlmContext(_Config):
    enabled: bool = False
    variable: str = Field(default="", max_length=200)


class LlmMemory(_Config):
    """记忆默认关。打开后，历史插在作者的消息后面，再附上这一轮的用户消息。"""

    enabled: bool = False
    window_enabled: bool = False
    window_size: int = Field(default=50, ge=1, le=100)
    query: str = Field(default="{{开始.用户问题}}", max_length=2000)


class LlmVision(_Config):
    enabled: bool = False
    variable: str = Field(default="{{开始.上传文件}}", max_length=200)
    detail: Literal["high", "low"] = "high"


def _empty_system() -> list[LlmMessage]:
    return [LlmMessage(role="system", text="")]


def _default_completion_params() -> dict:
    return {"temperature": 0.7}


class LlmConfig(_Config):
    """LLM：选定模型后，按一组消息生成文字。模型可以是固定的，也可以是类型为模型的全局变量。

    温度、Top P 这些都在 completion_params 里。字典里有的键才会传给服务商。
    """

    model_source: Literal["direct", "variable"] = "direct"
    model_config_id: str | None = None
    model_variable: str = Field(default="", max_length=30)
    completion_params: dict = Field(default_factory=_default_completion_params)
    messages: list[LlmMessage] = Field(default_factory=_empty_system, max_length=20)
    jinja_variables: list[LlmJinjaVar] = Field(default_factory=list, max_length=20)
    context: LlmContext = Field(default_factory=LlmContext)
    memory: LlmMemory = Field(default_factory=LlmMemory)
    vision: LlmVision = Field(default_factory=LlmVision)
    reasoning_format: Literal["tagged", "separated"] = "tagged"
    structured_output_enabled: bool = False
    structured_schema: dict = Field(default_factory=dict)

    @model_validator(mode="before")
    @classmethod
    def _migrate_legacy(cls, data: object) -> object:
        """旧节点只有一条系统提示、一条用户提示和历史轮数。收成消息列表和记忆。"""
        if not isinstance(data, dict):
            return data
        data = dict(data)
        legacy = any(key in data for key in ("system", "prompt", "historyTurns", "history_turns"))
        if legacy and "messages" not in data:
            system = str(data.get("system") or "")
            prompt = str(data.get("prompt") or "")
            turns = data.get("historyTurns", data.get("history_turns", 0)) or 0
            messages: list[dict] = []
            if system:
                messages.append({"role": "system", "edition": "basic", "text": system, "jinja2Text": ""})
            try:
                turns = int(turns)
            except (TypeError, ValueError):
                turns = 0
            if turns > 0:
                query = prompt or "{{开始.用户问题}}"
                if "{{开始.用户问题}}" not in query:
                    query = query + "\n{{开始.用户问题}}"
                data["memory"] = {
                    "enabled": True, "windowEnabled": True,
                    "windowSize": max(1, min(100, turns * 2)), "query": query,
                }
            elif prompt or not messages:
                messages.append({"role": "user", "edition": "basic", "text": prompt, "jinja2Text": ""})
            data["messages"] = messages
        for key in ("system", "prompt", "historyTurns", "history_turns"):
            data.pop(key, None)
        cls._fold_legacy_params(data)
        return data

    @staticmethod
    def _fold_legacy_params(data: dict) -> None:
        """旧节点把温度等摊在配置顶层。收进 completionParams，关掉的项不保留。"""
        legacy_keys = (
            "temperature", "topP", "top_p", "maxTokens", "max_tokens",
            "presencePenalty", "presence_penalty", "frequencyPenalty", "frequency_penalty", "stop",
        )
        if "completionParams" not in data and "completion_params" not in data:
            params: dict = {}
            if data.get("temperature") is not None:
                params["temperature"] = data.get("temperature")
            else:
                params["temperature"] = 0.7
            aliases = {
                "topP": "top_p", "top_p": "top_p",
                "maxTokens": "max_tokens", "max_tokens": "max_tokens",
                "presencePenalty": "presence_penalty", "presence_penalty": "presence_penalty",
                "frequencyPenalty": "frequency_penalty", "frequency_penalty": "frequency_penalty",
            }
            for old, new in aliases.items():
                if data.get(old) is not None:
                    params[new] = data[old]
            if data.get("stop"):
                params["stop"] = data["stop"]
            data["completionParams"] = params
        for key in legacy_keys:
            data.pop(key, None)

    @field_validator("completion_params")
    @classmethod
    def _completion_params(cls, value: dict) -> dict:
        # 具体哪一项、范围多大，要等选中模型后按那家的 parameter_rules 决定。这里只挡格式不对的值。
        return validate_stored(value)

    @field_validator("structured_schema")
    @classmethod
    def _schema(cls, value: dict) -> dict:
        if not value:
            return {}
        properties = value.get("properties")
        if value.get("type") != "object" or not isinstance(properties, dict):
            raise ValueError("结构化输出必须是一个对象，并且列出字段")
        if len(properties) > 20:
            raise ValueError("结构化输出最多 20 个字段")
        if len(json.dumps(value, ensure_ascii=False)) > 8000:
            raise ValueError("结构化输出的结构太长")
        reserved = {"text", "reasoning_content", "usage", "structured_output"}
        for key, field in properties.items():
            if not re.fullmatch(r"[\w\u4e00-\u9fff]{1,30}", str(key)):
                raise ValueError("结构化字段名只能用汉字、字母、数字和下划线")
            if key in reserved:
                raise ValueError(f"结构化字段不能叫 {key}")
            if not isinstance(field, dict) or field.get("type") not in {"string", "number", "integer", "boolean", "object", "array"}:
                raise ValueError(f"字段「{key}」的类型不对")
        return value


class AgentConfig(_Config):
    """Agent：让模型按指令和问题自主决定是否调用工具，多步推理后给出回复。"""

    model_config_id: str | None = None
    instruction: str = Field(default="", max_length=4000)
    query: str = Field(default="{{开始.用户问题}}", max_length=4000)
    tool_ids: list[str] = Field(default_factory=list, max_length=12)
    max_steps: int = Field(default=5, ge=1, le=20)

    @field_validator("tool_ids")
    @classmethod
    def _unique_tools(cls, value: list[str]) -> list[str]:
        return list(dict.fromkeys(item for item in value if item))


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
    type: Literal["string", "number", "integer", "boolean", "array", "object"] = "string"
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


class RewriteConfig(_Config):
    """问题优化：结合历史对话和改写提示词，把追问或省略句改写成独立的检索问题。"""

    model_config_id: str | None = None
    query: str = Field(default="{{开始.用户问题}}", max_length=2000)
    use_history: bool = True
    history_turns: int = Field(default=6, ge=1, le=20)
    prompt: str = Field(
        default="结合历史对话补全当前问题中的省略和指代，输出一个语义完整的独立检索问题。只输出改写后的问题，不要解释。",
        max_length=2000,
    )


class SubappConfig(_Config):
    """子应用：调用当前用户有权使用的已发布应用，传进问题和输入字段，取回运行结果。"""

    app_id: str | None = None
    question: str = Field(default="{{开始.用户问题}}", max_length=4000)
    fields: dict[str, str] = Field(default_factory=dict)

    @field_validator("fields")
    @classmethod
    def _limit_fields(cls, value: dict[str, str]) -> dict[str, str]:
        if len(value) > 20 or any(len(str(item)) > 2000 for item in value.values()):
            raise ValueError("子应用映射字段太多或太长")
        return {str(k): str(v) for k, v in value.items()}


class ExportConfig(_Config):
    """导出文件：真实生成 Word（docx）、PDF（pdf）或 Excel（xlsx）并提供受权下载链接。"""

    format: Literal["docx", "pdf", "xlsx"] = "docx"
    template: Literal["report", "table", "plain"] = "report"
    title: str = Field(default="", max_length=200)
    content: str = Field(default="", max_length=20000)
    filename: str = Field(default="导出文档", max_length=100)


class ToolConfig(_Config):
    """调用工具：把变量填进工具参数，调用工具库里的工具，产出结果。"""

    tool_id: str | None = None
    credential_id: str | None = None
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
    op: Literal["eq", "ne", "contains", "not_contains", "starts_with", "gt", "gte", "lt", "lte", "empty", "not_empty"] = "eq"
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


class EndOutput(_Config):
    """结束节点的一个命名输出：把上游变量或模板值作为 Workflow 的结构化结果返回。"""

    variable: str = Field(pattern=r"^[\w\u4e00-\u9fff]{1,40}$")
    value_selector: str = Field(default="", max_length=200)


class EndConfig(_Config):
    """结束：流程在这里结束。Workflow 可声明命名输出，留空保留原有终止行为。"""

    outputs: list[EndOutput] = Field(default_factory=list, max_length=30)


# 循环拆分方式：files=按上传的文件拆（每个文件一项）、lines=每行一项、blocks=空行隔开的每段一项、
# separator=按自己写的分隔符拆、json=内容本身是 JSON 数组。
LOOP_SPLITS = ("files", "lines", "blocks", "separator", "json")
LOOP_BODY_HANDLE = "body"
LOOP_DONE_HANDLE = "done"
LOOP_MAX_ITEMS = 30
# 循环里每一项自己的变量：只能在循环体里用。结果类变量要等循环结束后才有完整的值。
LOOP_ITEM_FIELDS = ("当前项", "当前项名称", "序号")
LOOP_RESULT_FIELDS = ("总数", "结果", "已处理数")
ITERATION_ITEM_FIELDS = ("当前项", "索引")
ITERATION_RESULT_FIELDS = ("结果", "总数", "已处理数")
_NAME = r"^[\w\u4e00-\u9fff]{1,30}$"


class LoopVariableDef(_Config):
    """条件循环里的一个状态变量：初始值在首次进入时求值，每轮结束后按 updateMode/updateValue 更新。"""

    key: str = Field(pattern=_NAME)
    initial_value: str = Field(default="", max_length=2000)
    update_mode: Literal["set", "inc"] = "set"
    update_value: str = Field(default="", max_length=2000)


class LoopConfig(_Config):
    """循环：兼容旧版按文件/按行/按数组逐项处理（mode=items），并支持条件循环（mode=condition）。"""

    mode: Literal["items", "condition"] = "items"
    source: str = Field(default="", max_length=8000)
    split: Literal["files", "lines", "blocks", "separator", "json"] = "files"
    separator: str = Field(default="", max_length=20)
    max_items: int = Field(default=10, ge=1, le=LOOP_MAX_ITEMS)
    collect: str = Field(default="", max_length=4000)
    variables: list[LoopVariableDef] = Field(default_factory=list, max_length=12)
    break_match: Literal["all", "any"] = "all"
    break_conditions: list[Rule] = Field(default_factory=list, max_length=10)
    max_iterations: int = Field(default=10, ge=1, le=LOOP_MAX_ITEMS)

    @field_validator("variables")
    @classmethod
    def _unique_variables(cls, value: list[LoopVariableDef]) -> list[LoopVariableDef]:
        keys = [item.key for item in value]
        if len(set(keys)) != len(keys):
            raise ValueError("循环变量名不能重复")
        if any(key in {"执行次数", "轮次"} for key in keys):
            raise ValueError("「执行次数」和「轮次」由系统提供，不能当作自定义循环变量名")
        return value


class IterationConfig(_Config):
    """独立迭代：接收上游 JSON 数组，对每项执行迭代体，按输入顺序收集结果数组。"""

    source: str = Field(default="", max_length=8000)
    output_var: str = Field(default="", max_length=4000)
    max_items: int = Field(default=30, ge=1, le=LOOP_MAX_ITEMS)


class CodeConfig(_Config):
    """代码：定义 main，用输入变量算出要交给后面的字段。自定义逻辑写在这里，不必先做成工具。"""

    code: str = Field(default="def main() -> dict:\n    return {\"结果\": \"\"}\n", max_length=8000)
    inputs: dict[str, str] = Field(default_factory=dict)
    outputs: list[str] = Field(default_factory=lambda: ["结果"], max_length=12)

    @field_validator("inputs")
    @classmethod
    def _limit_inputs(cls, value: dict[str, str]) -> dict[str, str]:
        if len(value) > 12 or any(len(item) > 2000 for item in value.values()):
            raise ValueError("代码输入太多或太长")
        if any(not re.fullmatch(_NAME, key) for key in value):
            raise ValueError("代码输入的参数名只能是中文、字母、数字和下划线")
        return value

    @field_validator("outputs")
    @classmethod
    def _unique_outputs(cls, value: list[str]) -> list[str]:
        if not value:
            raise ValueError("代码至少要有一个输出字段")
        if len(set(value)) != len(value) or any(not re.fullmatch(_NAME, item) for item in value):
            raise ValueError("代码的输出字段名不能重复，且只能是中文、字母、数字和下划线")
        return value


class HttpConfig(_Config):
    """HTTP 请求：调用外部接口。地址、请求头和正文都可以引用变量。"""

    method: Literal["GET", "POST", "PUT", "PATCH", "DELETE"] = "GET"
    url: str = Field(default="", max_length=2000)
    headers: str = Field(default="", max_length=2000)
    body: str = Field(default="", max_length=8000)
    timeout: int = Field(default=30, ge=1, le=60)


class Assignment(_Config):
    key: str = Field(pattern=_NAME)
    value: str = Field(default="", max_length=2000)


class AssignerConfig(_Config):
    """变量赋值：改流程里已经声明的全局变量。"""

    assignments: list[Assignment] = Field(default_factory=list, max_length=12)


class AggregatorGroup(_Config):
    name: str = Field(pattern=_NAME)
    variables: list[str] = Field(default_factory=list, max_length=8)

    @field_validator("variables")
    @classmethod
    def _limit_variables(cls, value: list[str]) -> list[str]:
        if any(len(item) > 500 for item in value):
            raise ValueError("聚合的变量引用太长")
        return value


class AggregatorConfig(_Config):
    """变量聚合：几条分支只会走一条，取第一条有内容的变量。"""

    groups: list[AggregatorGroup] = Field(default_factory=list, max_length=6)

    @field_validator("groups")
    @classmethod
    def _unique_groups(cls, value: list[AggregatorGroup]) -> list[AggregatorGroup]:
        if len({item.name for item in value}) != len(value):
            raise ValueError("聚合的输出字段名不能重复")
        return value


class ListOpConfig(_Config):
    """列表操作：对 JSON 数组筛选、排序、取前几条或只要首尾。"""

    source: str = Field(default="", max_length=2000)
    contains: str = Field(default="", max_length=200)
    sort: Literal["none", "asc", "desc"] = "none"
    take: int = Field(default=0, ge=0, le=100)
    pick: Literal["all", "first", "last"] = "all"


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
    """用户问题、作者声明的字段、上传文件。文件是文件本身，不是抽出来的文字。"""
    return [
        "用户问题", "userinput.query",
        *[item["key"] for item in config.get("fields", [])],
        "上传文件", "userinput.files",
    ]


def _webhook_outputs(config: dict) -> list[str]:
    names = [item["name"] for item in [*config.get("headers", []), *config.get("params", []), *config.get("body", [])]]
    return [*names, "原始请求"]


def _form_outputs(config: dict) -> list[str]:
    return [item["key"] for item in config.get("fields", [])]


def _llm_outputs(config: dict) -> list[str]:
    """固定交出正文、思考和用量。打开结构化输出后，再交出整份 JSON 和每个字段。"""
    names = ["text", "reasoning_content", "usage"]
    if config.get("structuredOutputEnabled"):
        names.append("structured_output")
        for key in (config.get("structuredSchema") or {}).get("properties") or {}:
            if key not in names:
                names.append(key)
    return names


def _llm_texts(config: dict) -> list[tuple[str, str]]:
    rows: list[tuple[str, str]] = []
    for index, message in enumerate(config.get("messages") or [], 1):
        if message.get("edition") == "jinja2":
            continue
        rows.append((f"第 {index} 条提示词", message.get("text") or ""))
    for item in config.get("jinjaVariables") or []:
        rows.append((f"Jinja 变量「{item.get('variable') or ''}」", item.get("selector") or ""))
    context = config.get("context") or {}
    if context.get("enabled"):
        rows.append(("上下文", context.get("variable") or ""))
    memory = config.get("memory") or {}
    if memory.get("enabled"):
        rows.append(("用户消息", memory.get("query") or ""))
    vision = config.get("vision") or {}
    if vision.get("enabled"):
        rows.append(("视觉", vision.get("variable") or ""))
    return rows


def _subapp_texts(config: dict) -> list[tuple[str, str]]:
    rows = [("输入问题", config.get("question", ""))]
    for key, value in (config.get("fields") or {}).items():
        rows.append((f"字段「{key}」", value))
    return rows


def _tool_outputs(config: dict) -> list[str]:
    names = ["结果"]
    tool_id = config.get("toolId")
    if tool_id:
        try:
            from .store_tools import tools_by_ids

            tool = tools_by_ids([tool_id]).get(tool_id)
            if tool:
                for item in (tool.get("config") or {}).get("outputs") or []:
                    oname = str(item.get("name") or "").strip()
                    if oname and oname not in names:
                        names.append(oname)
        except Exception:
            pass
    return names


def _tool_texts(config: dict) -> list[tuple[str, str]]:
    return [(f"参数「{key}」", value) for key, value in config.get("args", {}).items()]


def _branch_texts(config: dict) -> list[tuple[str, str]]:
    result = []
    for condition in config.get("conditions", []):
        for rule in condition.get("rules", []):
            result.append((f"条件「{condition['label']}」的判断对象", rule.get("left", "")))
            result.append((f"条件「{condition['label']}」的比较值", rule.get("right", "")))
    return result


def _loop_outputs(config: dict) -> list[str]:
    if config.get("mode") == "condition":
        return ["执行次数", "轮次", *[item["key"] for item in config.get("variables", [])]]
    return [*LOOP_ITEM_FIELDS, *LOOP_RESULT_FIELDS]


def _loop_texts(config: dict) -> list[tuple[str, str]]:
    if config.get("mode") == "condition":
        rows: list[tuple[str, str]] = []
        for item in config.get("variables", []):
            rows.append((f"初始变量「{item['key']}」", item.get("initialValue", "")))
            rows.append((f"每轮更新「{item['key']}」", item.get("updateValue", "")))
        for rule in config.get("breakConditions", []):
            rows.append(("终止条件判断对象", rule.get("left", "")))
            rows.append(("终止条件比较值", rule.get("right", "")))
        return rows
    return [("要处理的内容", config.get("source", "")), ("每一项的收集内容", config.get("collect", ""))]


NODE_SPECS: dict[str, NodeSpec] = {
    "start": NodeSpec("用户输入", StartConfig, False, _single, _start_outputs, _no_text),
    "start_placeholder": NodeSpec("选择开始方式", PlaceholderConfig, False, _single, _none, _no_text),
    "trigger_schedule": NodeSpec("定时触发", ScheduleConfig, False, _single, lambda _c: ["触发时间"], _no_text),
    "trigger_webhook": NodeSpec("Webhook", WebhookConfig, False, _single, _webhook_outputs, _no_text),
    "note": NodeSpec("便签", NoteConfig, False, _none, _none, _no_text),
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
    "doc_parse": NodeSpec(
        "文档解析", DocParseConfig, False, _single, lambda c: ["文档内容", "文件名"],
        lambda c: [("文件变量", c.get("variableSelector", ""))] if c.get("variableSelector") else [],
    ),
    "llm": NodeSpec("LLM", LlmConfig, False, _single, _llm_outputs, _llm_texts),
    "agent": NodeSpec(
        "Agent", AgentConfig, False, _single, lambda c: ["text"],
        lambda c: [("系统指令", c.get("instruction", "")), ("查询内容", c.get("query", ""))],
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
    "rewrite": NodeSpec(
        "问题优化", RewriteConfig, False, _single, lambda c: ["改写问题"],
        lambda c: [("当前问题", c.get("query", "")), ("改写提示词", c.get("prompt", ""))],
    ),
    "tool": NodeSpec("调用工具", ToolConfig, False, _single, _tool_outputs, _tool_texts),
    "subapp": NodeSpec("子应用", SubappConfig, False, _single, lambda c: ["回答", "引用数量"], _subapp_texts),
    "export": NodeSpec(
        "导出文件", ExportConfig, False, _single, lambda c: ["文件链接", "文件名", "文件格式", "文件编号"],
        lambda c: [("文档标题", c.get("title", "")), ("导出内容", c.get("content", "")), ("文件名", c.get("filename", ""))],
    ),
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
    "end": NodeSpec(
        "结束", EndConfig, True, _none, _none,
        lambda c: [(f"输出 {item.get('variable', '')}", item.get("valueSelector", "")) for item in c.get("outputs", [])],
    ),
    "loop": NodeSpec(
        "循环", LoopConfig, False, lambda c: [LOOP_BODY_HANDLE, LOOP_DONE_HANDLE],
        _loop_outputs, _loop_texts,
    ),
    "iteration": NodeSpec(
        "迭代", IterationConfig, False, lambda c: [LOOP_BODY_HANDLE, LOOP_DONE_HANDLE],
        lambda c: [*ITERATION_ITEM_FIELDS, *ITERATION_RESULT_FIELDS],
        lambda c: [("输入数组", c.get("source", "")), ("收集字段", c.get("outputVar", ""))],
    ),
    "code": NodeSpec(
        "代码", CodeConfig, False, _single, lambda c: list(c.get("outputs") or ["结果"]),
        lambda c: [(f"输入「{key}」", value) for key, value in c.get("inputs", {}).items()],
    ),
    "http": NodeSpec(
        "HTTP 请求", HttpConfig, False, _single, lambda c: ["状态码", "响应正文"],
        lambda c: [("请求地址", c.get("url", "")), ("请求头", c.get("headers", "")), ("请求正文", c.get("body", ""))],
    ),
    "assigner": NodeSpec(
        "变量赋值", AssignerConfig, False, _single, lambda c: [item["key"] for item in c.get("assignments", [])],
        lambda c: [(f"赋给「{item['key']}」", item.get("value", "")) for item in c.get("assignments", [])],
    ),
    "aggregator": NodeSpec(
        "变量聚合", AggregatorConfig, False, _single, lambda c: [item["name"] for item in c.get("groups", [])],
        lambda c: [
            (f"聚合「{item['name']}」", variable)
            for item in c.get("groups", [])
            for variable in item.get("variables", [])
        ],
    ),
    "list_op": NodeSpec(
        "列表操作", ListOpConfig, False, _single, lambda c: ["结果", "条数", "第一项"],
        lambda c: [("要处理的列表", c.get("source", "")), ("筛选包含", c.get("contains", ""))],
    ),
}


def node_handles(node_type: str, config: dict) -> list[str]:
    """这个节点有哪些出口（连线的起点）。"""
    return NODE_SPECS[node_type].handles(config)


def node_outputs(node_type: str, config: dict) -> list[str]:
    """这个节点产出哪些变量字段，别的节点可以用 {{节点名.字段}} 引用。"""
    return NODE_SPECS[node_type].outputs(config)
