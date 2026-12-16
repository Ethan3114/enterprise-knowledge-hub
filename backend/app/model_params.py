"""按厂家和模型取出 Dify 插件里的 parameter_rules。

规则表 model_param_rules.json 来自 langgenius/dify-official-plugins 各家 llm/*.yaml。
模板项（use_template）已经按 Dify SDK 的 PARAMETER_RULE_TEMPLATE 展开，yaml 里写明的范围覆盖模板。
选中哪个模型，就只显示、只校验、只发送这个模型自己的参数。对不上任何 yaml 时，用 OpenAI 兼容接口的那一组兜底。
"""

import json
from functools import lru_cache
from pathlib import Path

from .errors import AppError

# 我们自己的服务商类型，对应插件目录名。对不上目录时再按模型 ID 到全部厂家里找。
_KIND_FOLDER = {
    "tongyi": "tongyi",
    "deepseek": "deepseek",
    "aihubmix": "aihubmix",
    "local": "ollama",
    "custom": "openai_api_compatible",
}
# 同一个模型 ID 出现在多家时，优先认这些厂家。自定义接口上的 gpt-4.1 会落到 openai。
_PREFER = ("openai", "azure_openai", "tongyi", "deepseek", "aihubmix")
# Dify 只给 OpenAI 和 Azure OpenAI 放「创意 / 平衡 / 精确」。
_PRESET = {"openai", "azure_openai"}

# openai_api_compatible 插件没有 yaml。Dify 在代码里写死了下面五项，再加停止序列。
_FALLBACK = (
    {"name": "temperature", "label": "温度", "type": "float", "required": False, "default": 0.7, "min": 0, "max": 2, "precision": 2,
     "help": "核采样阈值。用于决定结果随机性，取值越高随机性越强即相同的问题得到的不同答案的可能性越高。"},
    {"name": "top_p", "label": "Top P", "type": "float", "required": False, "default": 1, "min": 0, "max": 1, "precision": 2,
     "help": "生成过程中核采样方法概率阈值。取值越大，生成的随机性越高；取值越小，生成的确定性越高。"},
    {"name": "frequency_penalty", "label": "频率惩罚", "type": "float", "required": False, "default": 0, "min": -2, "max": 2, "precision": 2,
     "help": "用于控制模型已使用字词的重复率。提高此项可以降低模型在输出中重复相同字词的重复度。"},
    {"name": "presence_penalty", "label": "存在惩罚", "type": "float", "required": False, "default": 0, "min": -2, "max": 2, "precision": 2,
     "help": "用于控制模型生成时的重复度。提高此项可以降低模型生成的重复度。"},
    {"name": "max_tokens", "label": "最大标记", "type": "int", "required": False, "default": 512, "min": 1, "max": 4096, "precision": 0,
     "help": "模型回答的 tokens 的最大长度。"},
)
_STOP = {
    "name": "stop", "label": "停止序列", "type": "tag", "required": False, "default": [],
    "help": "最多四个序列，API 将停止生成更多的 token。返回的文本将不包含停止序列。",
    "placeholder": "输入序列并按回车",
}


class _Bound:
    """保存时用的最宽范围：同一参数在不同模型上的最小值、最大值和选项并到一起。"""

    def __init__(self, label: str) -> None:
        self.label = label
        self.types: set[str] = set()
        self.min: float | None = None
        self.max: float | None = None
        self.open_min = False
        self.open_max = False
        self.options: set[str] = set()
        self.option_free = False

    def add(self, rule: dict) -> None:
        kind = str(rule.get("type") or "string")
        self.types.add(kind)
        if kind in {"float", "int"}:
            if rule.get("min") is None:
                self.open_min = True
            else:
                number = float(rule["min"])
                self.min = number if self.min is None else min(self.min, number)
            if rule.get("max") is None:
                self.open_max = True
            else:
                number = float(rule["max"])
                self.max = number if self.max is None else max(self.max, number)
        options = rule.get("options") or []
        if options:
            self.options.update(str(item) for item in options)
        elif kind in {"string", "text"}:
            self.option_free = True

    def clean(self, raw: object) -> object:
        if isinstance(raw, bool) and "boolean" in self.types:
            return raw
        if isinstance(raw, list) and "tag" in self.types:
            return _clean_stop(raw)
        if isinstance(raw, str) and self.types & {"string", "text"}:
            if self.options and not self.option_free and "text" not in self.types and raw not in self.options:
                raise ValueError(f"{self.label}不在可选范围内")
            if len(raw) > 8000:
                raise ValueError(f"{self.label}太长")
            return raw
        if isinstance(raw, (int, float)) and not isinstance(raw, bool) and self.types & {"float", "int"}:
            return self._number(raw)
        raise ValueError(f"{self.label}的值格式不对")

    def _number(self, raw: object) -> int | float:
        integer_only = "int" in self.types and "float" not in self.types
        if integer_only and isinstance(raw, float) and not raw.is_integer():
            raise ValueError(f"{self.label}要是整数")
        number: int | float = int(raw) if integer_only else float(raw)
        if not self.open_min and self.min is not None and number < self.min:
            raise ValueError(f"{self.label}要在 {self._span()} 之间")
        if not self.open_max and self.max is not None and number > self.max:
            raise ValueError(f"{self.label}要在 {self._span()} 之间")
        return number

    def _span(self) -> str:
        low = "不限" if self.open_min or self.min is None else _num(self.min)
        high = "不限" if self.open_max or self.max is None else _num(self.max)
        return f"{low} 到 {high}"


def _num(value: float) -> str:
    return str(int(value)) if float(value).is_integer() else str(value)


def _clean_stop(raw: object) -> list[str]:
    if not isinstance(raw, list):
        raise ValueError("停止序列最多 4 个，每个不超过 40 个字")
    words = [str(item).strip() for item in raw if str(item).strip()]
    if len(words) > 4 or any(len(item) > 40 for item in words):
        raise ValueError("停止序列最多 4 个，每个不超过 40 个字")
    return words


def _check_one(rule: dict, raw: object) -> object:
    """按这一个模型自己的规则检查。超出它的范围就报错，不拿别的模型的范围来放行。"""
    kind = str(rule.get("type") or "string")
    label = str(rule.get("label") or rule.get("name") or "参数")
    if kind in {"float", "int"}:
        if isinstance(raw, bool) or not isinstance(raw, (int, float)):
            raise AppError(f"{label}的值格式不对")
        if kind == "int" and isinstance(raw, float) and not raw.is_integer():
            raise AppError(f"{label}要是整数")
        number: int | float = int(raw) if kind == "int" else float(raw)
        low, high = rule.get("min"), rule.get("max")
        if (low is not None and number < low) or (high is not None and number > high):
            raise AppError(f"{label}要在 {_num(float(low)) if low is not None else '不限'} 到 {_num(float(high)) if high is not None else '不限'} 之间")
        return number
    if kind == "boolean":
        if not isinstance(raw, bool):
            raise AppError(f"{label}只能打开或关闭")
        return raw
    if kind == "tag":
        return _clean_stop(raw)
    if kind in {"string", "text"}:
        if not isinstance(raw, str):
            raise AppError(f"{label}的值格式不对")
        options = [str(item) for item in (rule.get("options") or [])]
        if options and raw not in options:
            raise AppError(f"{label}不在可选范围内")
        return raw
    return raw


@lru_cache(maxsize=1)
def _catalog() -> dict:
    path = Path(__file__).with_name("model_param_rules.json")
    return json.loads(path.read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def _index() -> dict[str, tuple[tuple[str, str], ...]]:
    """模型 ID（忽略大小写）→ 哪些厂家提供了它。"""
    found: dict[str, list[tuple[str, str]]] = {}
    for provider, models in _catalog().items():
        for name in models:
            found.setdefault(str(name).casefold(), []).append((provider, name))
    return {key: tuple(value) for key, value in found.items()}


@lru_cache(maxsize=1)
def _widest() -> dict[str, _Bound]:
    bounds: dict[str, _Bound] = {}

    def absorb(rule: dict) -> None:
        name = str(rule.get("name") or "")
        if not name:
            return
        bound = bounds.get(name)
        if bound is None:
            bound = _Bound(str(rule.get("label") or name))
            bounds[name] = bound
        bound.add(rule)

    for models in _catalog().values():
        for rules in models.values():
            for rule in rules:
                absorb(rule)
    for rule in (*_FALLBACK, _STOP):
        absorb(rule)
    return bounds


def _lookup(provider: str, model_id: str) -> tuple[str, str] | None:
    models = _catalog().get(provider) or {}
    if model_id in models:
        return provider, model_id
    folded = model_id.casefold()
    for name in models:
        if str(name).casefold() == folded:
            return provider, str(name)
    return None


def _find(kind: str, model_id: str) -> tuple[str, str] | None:
    model_id = (model_id or "").strip()
    if not model_id:
        return None
    folder = _KIND_FOLDER.get(kind or "", "")
    hit = _lookup(folder, model_id) if folder else None
    if hit:
        return hit
    hits = _index().get(model_id.casefold(), ())
    if not hits:
        return None
    by_provider = {provider: name for provider, name in hits}
    for preferred in _PREFER:
        if preferred in by_provider:
            return preferred, by_provider[preferred]
    return hits[0]


def rules_for(kind: str, model_id: str) -> dict:
    """这个厂家、这个模型 ID 该显示哪些参数。matched 为假表示用了兼容接口的兜底。"""
    found = _find(kind, model_id)
    if found is None:
        provider, shown, rules, matched = "", model_id, [dict(item) for item in _FALLBACK], False
    else:
        provider, shown = found
        rules = [dict(item) for item in _catalog()[provider][shown]]
        matched = True
    if not any(item.get("name") == "stop" for item in rules):
        rules.append(dict(_STOP))
    return {
        "provider": provider,
        "model": shown,
        "matched": matched,
        "preset": provider in _PRESET,
        "rules": rules,
    }


def validate_stored(value: dict) -> dict:
    """保存流程时只挡明显非法的值。具体范围等到选中模型、真正调用时再卡。"""
    if not isinstance(value, dict):
        raise ValueError("模型设置格式不对")
    bounds = _widest()
    cleaned: dict = {}
    for key, raw in value.items():
        bound = bounds.get(str(key))
        if bound is None:
            raise ValueError(f"模型设置里没有「{key}」")
        cleaned[str(key)] = bound.clean(raw)
    return cleaned


def apply_model_rules(kind: str, model_id: str, params: dict) -> dict:
    """丢掉这个模型没有的参数，并按它自己的范围检查剩下的。"""
    by_name = {rule["name"]: rule for rule in rules_for(kind, model_id)["rules"]}
    kept: dict = {}
    for key, raw in params.items():
        rule = by_name.get(key)
        if rule is None:
            continue
        kept[key] = _check_one(rule, raw)
    return kept
