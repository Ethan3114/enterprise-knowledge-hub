"""资料清洗这条工作流：去水印、按 200 页拆开、逐片提交、再合并。

拆分、提交、取回都写在代码节点里，管理员在节点配置里能看到 main。
这些步骤通过 hubclean 调用，不必再做专用节点，也不必先包成工具。
"""

from .flow_templates import _edge, _flow, _node

OPENING = (
    "上传一份 PDF。我会先去掉水印，超过 200 页或单片超过 200MB 时按页拆开，再交给 MinerU 线上解析。"
    "解析要几分钟。提交之后，在这条对话里发送「查看结果」，我会按页序合并各片 Markdown，表格保持 MinerU 解析结果，图片单独留存。"
    "文件会上传到 mineru.net，请确认可以外发。"
)

SPLIT_CODE = """def main(question: str) -> dict:
    import hubclean
    job = hubclean.split_current()
    return {"分片清单": job["ids"], "说明": job["note"], "页数": job["pages"], "分片数": job["count"]}
"""

SUBMIT_CODE = """def main(part: str) -> dict:
    import hubclean
    return {"说明": hubclean.submit_part(part)}
"""

FETCH_CODE = """def main(question: str) -> dict:
    import hubclean
    result = hubclean.fetch()
    return {"说明": result["note"], "预览": result["preview"], "下载": result["download"]}
"""


def clean_flow() -> dict:
    return _flow(
        [
            _node("start", "start", "开始", 0, 180, allowUpload=True),
            _node(
                "gate", "branch", "是否取回", 320, 180,
                desc="发送「查看结果」就去取回，否则开始清洗",
                conditions=[{
                    "id": "fetch",
                    "label": "取回结果",
                    "match": "all",
                    "rules": [{"left": "{{开始.用户问题}}", "op": "contains", "right": "查看结果"}],
                }],
            ),
            _node(
                "split", "code", "去水印并拆分", 640, 320,
                desc="去掉斜向水印，超过 200 页就拆成多份",
                code=SPLIT_CODE,
                inputs={"question": "{{开始.用户问题}}"},
                outputs=["分片清单", "说明", "页数", "分片数"],
            ),
            _node(
                "loop", "loop", "逐片提交", 960, 320,
                desc="每一片单独上传，单片不超过 200 页",
                source="{{去水印并拆分.分片清单}}", split="json", maxItems=20,
                collect="{{提交这一片.说明}}",
            ),
            _node(
                "submit", "code", "提交这一片", 1280, 200,
                desc="调用 MinerU 精准解析，模型用 vlm",
                code=SUBMIT_CODE,
                inputs={"part": "{{逐片提交.当前项}}"},
                outputs=["说明"],
            ),
            _node(
                "told", "reply", "已提交说明", 1280, 440,
                content=(
                    "{{去水印并拆分.说明}}\n\n{{逐片提交.结果}}\n\n"
                    "请过几分钟在这条对话里发送：查看结果"
                ),
            ),
            _node(
                "fetch", "code", "取回并合并", 640, 40,
                desc="各片都完成后，按页序合并 Markdown，表格保持 MinerU 解析结果，图片单独留存",
                code=FETCH_CODE,
                inputs={"question": "{{开始.用户问题}}"},
                outputs=["说明", "预览", "下载"],
            ),
            _node(
                "out", "reply", "输出检索稿", 960, 40,
                content="{{取回并合并.说明}}\n\n{{取回并合并.预览}}\n\n{{取回并合并.下载}}",
            ),
            _node("end", "end", "结束", 1280, 40),
        ],
        [
            _edge("start", "gate"),
            _edge("gate", "fetch", "fetch"),
            _edge("fetch", "out"),
            _edge("out", "end"),
            _edge("gate", "split", "else"),
            _edge("split", "loop"),
            _edge("loop", "submit", "body"),
            _edge("submit", "loop"),
            _edge("loop", "told", "done"),
            _edge("told", "end"),
        ],
    )


CLEAN_TEMPLATE = {
    "key": "clean-pdf",
    "type": "chatflow",
    "name": "资料清洗",
    "description": "上传 PDF，去水印后按 200 页/200MB 拆开，交给 MinerU 解析，再按页序合并 Markdown 并单独保留图片。",
    "scene": "compliance",
    "icon": "report",
    "color": "#0e9384",
    "flow": "上传 PDF → 去水印并按 200 页拆分 → 逐片提交 → 查看结果时合并",
    "draft": {
        "prompt": "",
        "retrieval": {"noHitPolicy": "free"},
        "security": {"requireCitation": False},
        "experience": {"opening": OPENING, "allowUpload": True, "suggestions": ["查看结果"]},
        "flow": clean_flow(),
    },
}
