"""Chat Flow 的内置流程：新建空白流程时的起步流程，以及老师原型里的两条示例流程。

写法：用 _node / _edge 两个小函数把节点和连线一行一个列出来，位置按「每列 320 像素」排开，
和原型画布的间距一致。模板里的知识库、模型都留空，创建后在属性面板里选一下就能用
（选之前画布会提示「还没选知识库 / 模型」）。
"""

from .app_schema import validate_draft


def _node(node_id: str, kind: str, title: str, x: int, y: int, desc: str = "", on_error: str = "stop", **config) -> dict:
    return {
        "id": node_id, "type": kind, "title": title, "desc": desc,
        "position": {"x": x, "y": y}, "config": config, "onError": on_error,
    }


def _edge(source: str, target: str, handle: str = "out") -> dict:
    return {"id": f"{source}-{handle}-{target}", "source": source, "sourceHandle": handle, "target": target}


def _flow(nodes: list[dict], edges: list[dict]) -> dict:
    return {"schemaVersion": 1, "nodes": nodes, "edges": edges, "settings": {"variables": []}}


def workflow_blank_flow() -> dict:
    """新建 Workflow 时的空白画布：先放一个还没选定的入口，并连到结束。

    占位入口会挡住发布。换成用户输入、定时或 Webhook 时，这条连线保持不动。
    """
    return _flow(
        [
            _node("start", "start_placeholder", "选择开始方式", 80, 80),
            _node("end", "end", "结束", 400, 80),
        ],
        [_edge("start", "end")],
    )


def blank_flow() -> dict:
    """新建 Chat Flow 时的起步流程：问题 → 查知识库 → 回答 → 回复 → 结束。"""
    return _flow(
        [
            _node("start", "start", "开始", 0, 80),
            _node("kb", "knowledge", "知识库检索", 320, 80, query="{{开始.用户问题}}"),
            _node(
                "llm", "llm", "AI 对话", 640, 80,
                system="你是企业知识库助手，只根据给定资料回答，资料不足时直接说没有找到依据，使用简体中文。",
                prompt="资料：\n{{知识库检索.引用内容}}\n\n问题：{{开始.用户问题}}",
            ),
            _node("reply", "reply", "指定回复", 960, 80, content="{{AI 对话.text}}"),
            _node("end", "end", "结束", 1280, 80),
        ],
        [_edge("start", "kb"), _edge("kb", "llm"), _edge("llm", "reply"), _edge("reply", "end")],
    )


def report_flow() -> dict:
    """行业研究报告撰写：收集需求 → 检索资料 → 生成大纲 → 停下来让用户确认 → 撰写全文 → 输出。"""
    return _flow(
        [
            _node("start", "start", "开始", 0, 80),
            _node(
                "form", "form", "收集报告需求", 320, 80, prompt="请补充报告的基本信息，填好后我再开始检索资料。",
                fields=[
                    {"key": "报告主题", "label": "报告主题", "type": "text", "required": True, "placeholder": "例如：2026 年储能行业竞争格局"},
                    {"key": "读者", "label": "读者", "type": "select", "required": False, "options": ["公司管理层", "业务团队", "外部客户"]},
                    {"key": "篇幅", "label": "篇幅", "type": "text", "required": False, "placeholder": "例如：约 3000 字"},
                ],
            ),
            _node("kb", "knowledge", "检索行业研究库", 640, 80, query="{{收集报告需求.报告主题}}"),
            _node(
                "outline", "llm", "生成大纲", 960, 80,
                system="你是行业研究员。只依据资料拟写报告大纲，使用简体中文。",
                prompt=(
                    "报告主题：{{收集报告需求.报告主题}}\n读者：{{收集报告需求.读者}}\n篇幅：{{收集报告需求.篇幅}}\n\n"
                    "资料：\n{{检索行业研究库.引用内容}}\n\n用户对上一版大纲的修改意见（可能为空）：{{确认大纲.补充说明}}\n\n"
                    "请给出分章节的报告大纲。"
                ),
            ),
            _node(
                "confirm", "choice", "确认大纲", 1280, 80,
                prompt="大纲已生成，请确认是否按这个大纲开始撰写。",
                options=[{"id": "go", "label": "确认，开始撰写"}, {"id": "redo", "label": "修改后重新生成"}],
                allowNote=True, maxRounds=3,
            ),
            _node(
                "write", "llm", "撰写全文", 1600, 0,
                system="你是行业研究员。按大纲逐章撰写，事实只来自资料，使用简体中文。",
                prompt="大纲：\n{{生成大纲.text}}\n\n资料：\n{{检索行业研究库.引用内容}}\n\n请按大纲写出完整的报告正文。",
            ),
            _node("join", "text_join", "合并全文与引用", 1920, 0, template="{{撰写全文.text}}\n\n---\n参考资料：\n{{检索行业研究库.引用内容}}"),
            _node("reply", "reply", "输出报告", 2240, 0, content="{{合并全文与引用.文本}}"),
            _node("end", "end", "结束", 2560, 0),
        ],
        [
            _edge("start", "form"), _edge("form", "kb"), _edge("kb", "outline"), _edge("outline", "confirm"),
            _edge("confirm", "write", "go"), _edge("confirm", "outline", "redo"),
            _edge("write", "join"), _edge("join", "reply"), _edge("reply", "end"),
        ],
    )


def contract_flow() -> dict:
    """合同风险审校：解析合同 → 提取要素 → 识别类型 → 检索对应条款 → 逐条比对 → 按风险高低输出。"""
    return _flow(
        [
            _node("start", "start", "开始", 0, 180, allowUpload=True),
            _node("parse", "doc_parse", "解析合同文本", 320, 180),
            _node(
                "extract", "extract", "提取合同要素", 640, 180, input="{{解析合同文本.文档内容}}",
                fields=[
                    {"key": "合同类型", "hint": "采购合同、销售合同、服务合同或其他"},
                    {"key": "甲方", "hint": "甲方名称"},
                    {"key": "乙方", "hint": "乙方名称"},
                    {"key": "金额", "hint": "合同总金额"},
                    {"key": "期限", "hint": "合同起止日期"},
                ],
            ),
            _node(
                "classify", "classify", "识别合同类型", 960, 180, input="{{提取合同要素.合同类型}}",
                categories=[
                    {"id": "buy", "label": "采购合同", "hint": "公司向供应商购买商品或服务"},
                    {"id": "sell", "label": "销售合同", "hint": "公司向客户销售商品或服务"},
                    {"id": "service", "label": "服务 / 技术合同", "hint": "技术开发、咨询、运维等"},
                    {"id": "other", "label": "其他", "hint": "以上都不是"},
                ],
            ),
            _node("kb_buy", "knowledge", "检索采购条款库", 1280, 0, query="{{提取合同要素.合同类型}} 条款"),
            _node("kb_sell", "knowledge", "检索销售条款库", 1280, 180, query="{{提取合同要素.合同类型}} 条款"),
            _node("kb_service", "knowledge", "检索服务条款库", 1280, 360, query="{{提取合同要素.合同类型}} 条款"),
            _node("unsupported", "reply", "暂不支持", 1280, 560, content="暂不支持这类合同的自动审校，请发起人工审校。"),
            _node(
                "review", "llm", "逐条比对与风险分级", 1600, 180,
                system="你是公司法务助手。逐条比对合同条款与公司标准条款，按高、中、低给风险分级并给出修改建议，使用简体中文。",
                prompt=(
                    "合同要素：甲方 {{提取合同要素.甲方}}，乙方 {{提取合同要素.乙方}}，金额 {{提取合同要素.金额}}，期限 {{提取合同要素.期限}}\n\n"
                    "合同正文：\n{{解析合同文本.文档内容}}\n\n标准条款：\n{{检索采购条款库.引用内容}}{{检索销售条款库.引用内容}}{{检索服务条款库.引用内容}}\n\n"
                    "请输出风险清单。存在高风险条款时，在开头写「高风险」。"
                ),
            ),
            _node(
                "risk", "branch", "存在高风险条款？", 1920, 180,
                conditions=[
                    {"id": "high", "label": "有高风险", "match": "all",
                     "rules": [{"left": "{{逐条比对与风险分级.text}}", "op": "contains", "right": "高风险"}]}
                ],
            ),
            _node("out_high", "reply", "输出风险报告", 2240, 100, content="⚠️ 发现高风险条款，建议提交法务复核。\n\n{{逐条比对与风险分级.text}}"),
            _node("out_ok", "reply", "输出审校结论", 2240, 300, content="审校完成，未发现高风险条款。\n\n{{逐条比对与风险分级.text}}"),
            _node("end", "end", "结束", 2560, 180),
        ],
        [
            _edge("start", "parse"), _edge("parse", "extract"), _edge("extract", "classify"),
            _edge("classify", "kb_buy", "buy"), _edge("classify", "kb_sell", "sell"),
            _edge("classify", "kb_service", "service"), _edge("classify", "unsupported", "other"),
            _edge("kb_buy", "review"), _edge("kb_sell", "review"), _edge("kb_service", "review"),
            _edge("review", "risk"),
            _edge("risk", "out_high", "high"), _edge("risk", "out_ok", "else"),
            _edge("unsupported", "end"), _edge("out_high", "end"), _edge("out_ok", "end"),
        ],
    )


def default_flow_draft() -> dict:
    """空白 Chat Flow 应用的草稿：起步流程 + 对话体验。"""
    return validate_draft(
        {
            "prompt": "",
            "retrieval": {"noHitPolicy": "free"},
            "security": {"requireCitation": False},
            "experience": {"opening": "你好，有什么可以帮你？"},
            "flow": blank_flow(),
        }
    )


def default_workflow_draft() -> dict:
    """空白 Workflow 应用的草稿：只有占位入口和结束，没有对话开场白。"""
    return validate_draft(
        {
            "prompt": "",
            "retrieval": {"noHitPolicy": "free"},
            "security": {"requireCitation": False},
            "experience": {"opening": ""},
            "flow": workflow_blank_flow(),
        }
    )


FLOW_TEMPLATES: list[dict] = [
    {
        "key": "flow-report",
        "type": "chatflow",
        "name": "行业研究报告撰写",
        "description": "输入主题与读者，检索研究库生成大纲，停下来请你确认后再撰写全文并附参考资料。",
        "scene": "report",
        "icon": "report",
        "color": "#3370ff",
        "flow": "收集需求 → 检索资料 → 生成大纲 → 用户确认 → 撰写全文",
        "draft": {
            "prompt": "",
            "retrieval": {"noHitPolicy": "free"},
            "security": {"requireCitation": False},
            "experience": {"opening": "告诉我报告主题，我会先收集需求、拟好大纲，等你确认后再撰写。"},
            "flow": report_flow(),
        },
    },
    {
        "key": "flow-contract",
        "type": "chatflow",
        "name": "合同风险审校",
        "description": "上传合同，自动识别类型、对照条款库逐条比对，按风险高低输出审校结论。",
        "scene": "compliance",
        "icon": "qa",
        "color": "#7c4dff",
        "flow": "解析合同 → 提取要素 → 识别类型 → 对照条款 → 风险分级",
        "draft": {
            "prompt": "",
            "retrieval": {"noHitPolicy": "free"},
            "security": {"requireCitation": False},
            "experience": {"opening": "请上传需要审校的合同（PDF 或 Word），我来帮你找风险条款。", "allowUpload": True},
            "flow": contract_flow(),
        },
    },
]
