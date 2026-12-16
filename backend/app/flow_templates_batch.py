"""两条示例流程：批量合同审校（循环）、多角度审查（从一个节点拉出两条线，汇合后再回复）。

写法和 flow_templates.py 一样；模型都留空，创建后在属性面板里选一下就能用。
"""

from .flow_templates import _edge, _flow, _node


def batch_contract_flow() -> dict:
    """一次上传多份合同：用「循环」一份一份审校，最后汇成一份总报告。"""
    return _flow(
        [
            _node("start", "start", "开始", 0, 140, allowUpload=True),
            _node("parse", "doc_parse", "读出文字", 320, 140),
            _node(
                "loop", "loop", "逐份审校", 640, 140, desc="每份合同跑一遍右边的「循环体」",
                source="{{读出文字.文档内容}}", split="files", maxItems=10,
                collect="【{{逐份审校.当前项名称}}】\n{{审校这一份.text}}",
            ),
            _node(
                "review", "llm", "审校这一份", 960, 40,
                system="你是公司法务助手。按高、中、低给合同条款风险分级并给出修改建议，使用简体中文。",
                prompt=(
                    "合同名称：{{逐份审校.当前项名称}}（第 {{逐份审校.序号}} 份，共 {{逐份审校.总数}} 份）\n\n"
                    "合同正文：\n{{逐份审校.当前项}}\n\n请输出风险清单。存在高风险条款时，在开头写「高风险」。"
                ),
            ),
            _node("report", "reply", "输出汇总报告", 960, 260, content="共审校 {{逐份审校.总数}} 份合同：\n\n{{逐份审校.结果}}"),
            _node("end", "end", "结束", 1280, 260),
        ],
        [
            _edge("start", "parse"), _edge("parse", "loop"), _edge("loop", "review", "body"), _edge("review", "loop"),
            _edge("loop", "report", "done"), _edge("report", "end"),
        ],
    )


def parallel_review_flow() -> dict:
    """同一份方案，从开始拉出法务和财务两条线，两边都审完再汇总。"""
    return _flow(
        [
            _node("start", "start", "开始", 0, 140),
            _node(
                "legal", "llm", "法务审查", 320, 40,
                system="你是公司法务，只从合规和合同风险的角度看问题，使用简体中文。",
                prompt="请从法务角度审查下面的方案：\n{{开始.用户问题}}\n\n请输出风险清单。",
            ),
            _node(
                "finance", "llm", "财务审查", 320, 260,
                system="你是公司财务，只从成本、付款和现金流的角度看问题，使用简体中文。",
                prompt="请从财务角度审查下面的方案：\n{{开始.用户问题}}\n\n请输出风险清单。",
            ),
            _node(
                "merge", "text_join", "汇合意见", 640, 140,
                template="【法务意见】\n{{法务审查.text}}\n\n【财务意见】\n{{财务审查.text}}",
            ),
            _node("reply", "reply", "输出综合意见", 960, 140, content="{{汇合意见.文本}}"),
            _node("end", "end", "结束", 1280, 140),
        ],
        [
            _edge("start", "legal"), _edge("start", "finance"),
            _edge("legal", "merge"), _edge("finance", "merge"),
            _edge("merge", "reply"), _edge("reply", "end"),
        ],
    )


BATCH_TEMPLATES: list[dict] = [
    {
        "key": "flow-batch-contract",
        "type": "chatflow",
        "name": "批量合同审校",
        "description": "一次上传多份合同，循环一份一份审校，最后汇成一份总报告（每次最多 10 份）。",
        "scene": "compliance",
        "icon": "qa",
        "color": "#7c4dff",
        "flow": "上传多份合同 → 循环逐份审校 → 汇总报告",
        "draft": {
            "prompt": "",
            "retrieval": {"noHitPolicy": "free"},
            "security": {"requireCitation": False},
            "experience": {"opening": "一次可以上传多份合同，我会一份一份审校，最后给你一份汇总报告。", "allowUpload": True},
            "flow": batch_contract_flow(),
        },
    },
    {
        "key": "flow-parallel-review",
        "type": "chatflow",
        "name": "多角度并行审查",
        "description": "把方案同时交给法务和财务两个角度审查，两边都审完再汇总成一份意见。",
        "scene": "compliance",
        "icon": "report",
        "color": "#00b578",
        "flow": "方案 → 法务 / 财务同时审 → 汇合 → 综合意见",
        "draft": {
            "prompt": "",
            "retrieval": {"noHitPolicy": "free"},
            "security": {"requireCitation": False},
            "experience": {"opening": "把要审查的方案发给我，法务和财务会同时审，我再把意见汇总给你。"},
            "flow": parallel_review_flow(),
        },
    },
]
