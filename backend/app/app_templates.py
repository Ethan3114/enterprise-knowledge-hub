"""业务模板。

模板就是「预先填好的应用配置」。新建应用时可以从模板开始，改几处就能用。
前两个（写文章、写周报）同时是内置应用：服务第一次启动时会自动建好，
它们的提示词和表单字段与旧版写死在代码里的内容完全一致，所以行为不变。

以后增加模板只需要在 TEMPLATES 里加一项，不用改别处。
"""

from .app_schema import validate_draft


def _article_prompt(name: str, instruction: str) -> str:
    # 旧版固定提示词的两半拼在一起：系统提示 + 任务要求。
    return (
        f"你正在执行企业知识库应用「{name}」。只根据给定资料完成任务，使用简体中文。"
        "资料不足以支持的内容要明确写出来，不要编造事实、数字或引用来源。\n\n"
        f"任务要求：\n{instruction}"
    )


TEMPLATES: list[dict] = [
    {
        "key": "article",
        "name": "写文章",
        "description": "根据知识库资料写一篇有依据的文章。",
        "scene": "report",
        "icon": "article",
        "color": "#6757e8",
        "flow": "填写主题 → 检索资料 → 写成文章",
        "draft": {
            "prompt": _article_prompt(
                "写文章",
                "写成结构清楚的文章，包含标题、开头、分节正文和结尾。文中的事实必须能在资料中找到。",
            ),
            "fields": [
                {"key": "topic", "label": "文章主题", "type": "text", "required": True, "placeholder": "例如：新员工试用期考核说明"},
                {"key": "audience", "label": "阅读对象", "type": "text", "required": False, "placeholder": "例如：部门经理"},
                {"key": "length", "label": "篇幅", "type": "text", "required": False, "placeholder": "例如：800 字"},
            ],
            "security": {"requireCitation": False},
            "experience": {"opening": "填写主题后点「开始生成」，我会根据知识库资料写一篇有依据的文章。"},
        },
    },
    {
        "key": "weekly-report",
        "name": "写周报",
        "description": "根据知识库资料整理一份周报。",
        "scene": "report",
        "icon": "report",
        "color": "#2f6bff",
        "flow": "填写时间范围 → 检索资料 → 整理周报",
        "draft": {
            "prompt": _article_prompt(
                "写周报",
                "按「本周完成、进行中、风险与需要支持、下周计划」四部分来写。只写资料里能够支持的事项。",
            ),
            "fields": [
                {"key": "period", "label": "时间范围", "type": "text", "required": True, "placeholder": "例如：10月20日到10月26日"},
                {"key": "focus", "label": "关注重点", "type": "textarea", "required": False, "placeholder": "例如：制度修订、培训安排"},
            ],
            "security": {"requireCitation": False},
            "experience": {"opening": "填写时间范围后点「开始生成」，我会根据知识库资料整理一份周报。"},
        },
    },
    {
        "key": "policy-qa",
        "name": "制度问答助手",
        "description": "基于制度库回答报销、请假、差旅、采购等流程问题，每个回答都附制度原文出处。",
        "scene": "compliance",
        "icon": "qa",
        "color": "#7c4dff",
        "flow": "员工提问 → 检索制度 → 引用原文回答",
        "draft": {
            "prompt": (
                "# 角色\n你是公司的制度问答助手，服务对象是公司员工。\n\n"
                "# 要求\n1. 只依据知识库中的制度原文回答，先给结论，再说明依据条款。\n"
                "2. 涉及金额、天数、审批层级时必须原样引用，不得推算。\n"
                "3. 制度未覆盖的问题，回答「制度中暂无明确规定」，并建议联系人力行政部。"
            ),
            "retrieval": {"useKnowledgeBaseSettings": True, "noHitPolicy": "refuse"},
            "security": {"requireCitation": True},
            "experience": {
                "opening": "有关报销、请假、差旅、采购的问题都可以问我。",
                "suggestions": ["差旅住宿标准是多少？", "年假可以跨年使用吗？", "采购超过 5 万需要几级审批？"],
            },
        },
    },
    {
        "key": "marketing-copy",
        "name": "多渠道营销文案",
        "description": "填写产品、卖点和渠道，一次生成公众号、小红书、朋友圈等多版本文案。",
        "scene": "marketing",
        "icon": "copy",
        "color": "#e91e7a",
        "flow": "填写产品与渠道 → 检索卖点 → 生成多版本文案",
        "draft": {
            "prompt": (
                "你是企业营销文案助手。根据资料中的产品信息，为用户指定的渠道各写一版文案，使用简体中文。\n"
                "产品参数、价格等事实必须来自资料，资料里没有的不要编造。\n"
                "语气：{{tone}}。"
            ),
            "fields": [
                {"key": "product", "label": "产品名称", "type": "text", "required": True, "placeholder": "例如：ES-200 储能柜"},
                {"key": "points", "label": "核心卖点", "type": "textarea", "required": False, "placeholder": "每行一个卖点"},
                {"key": "channel", "label": "发布渠道", "type": "multiselect", "required": True, "options": ["公众号", "小红书", "朋友圈", "短视频口播"]},
                {"key": "tone", "label": "语气", "type": "select", "required": False, "options": ["专业稳重", "亲切自然", "活泼有趣"]},
            ],
            "security": {"requireCitation": False},
            "experience": {"opening": "填写产品和渠道，我来生成多版本文案。"},
        },
    },
    {
        "key": "meeting-minutes",
        "name": "会议纪要整理",
        "description": "粘贴会议记录，提炼结论、待办与负责人，输出标准格式。",
        "scene": "office",
        "icon": "minutes",
        "color": "#7c4dff",
        "flow": "粘贴记录 → 提炼要点 → 输出纪要",
        "draft": {
            "prompt": (
                "你是会议纪要助手。把用户粘贴的会议记录整理成：会议主题、结论、待办事项（含负责人和截止时间）。\n"
                "只整理记录里出现的内容，没有提到的负责人或时间写「待确认」，不要编造。"
            ),
            "knowledgeBaseIds": [],
            "retrieval": {"noHitPolicy": "free"},
            "fields": [
                {"key": "record", "label": "会议记录", "type": "textarea", "required": True, "placeholder": "把会议记录粘贴到这里"},
            ],
            "security": {"requireCitation": False},
            "experience": {"opening": "把会议记录粘贴进来，我帮你整理成纪要。"},
        },
    },
]

# 服务启动时自动建好的内置应用（id 与模板 key 相同，所以 /apps/article 这样的网址保持不变）。
BUILTIN_KEYS = ["article", "weekly-report"]


def get_template(key: str) -> dict | None:
    for template in TEMPLATES:
        if template["key"] == key:
            return template
    return None


def template_draft(template: dict) -> dict:
    """返回通过校验的草稿（每次都是新字典，调用方可以随便改）。"""
    return validate_draft(template["draft"])


def template_summary(template: dict) -> dict:
    """给页面展示用的模板信息，不含完整配置。"""
    return {
        "key": template["key"],
        "name": template["name"],
        "description": template["description"],
        "type": "simple",
        "scene": template["scene"],
        "icon": template["icon"],
        "color": template["color"],
        "flow": template["flow"],
        "builtin": template["key"] in BUILTIN_KEYS,
    }
