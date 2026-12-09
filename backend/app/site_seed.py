"""启动时放进四个资料柜，并摆上三个已发布的窗口。

已经有的不覆盖，避免把人改过的名字冲掉。清空业务数据之后会再放一份。
"""

from pathlib import Path

import numpy as np

from .app_schema import validate_draft
from .app_store import _insert
from .config import files_dir
from .db import transaction
from .site_catalog import RECORDS, SHELVES, format_record
from .store import new_id, now, recompute_status
from .textutil import count_tokens, search_tokens

# 固定编号，三个窗口的草稿里就绑这几个库。
SHELF_KB = {
    "national": "kb-site-national",
    "company": "kb-site-company",
    "region": "kb-site-region",
    "expense": "kb-site-expense",
}
SHELF_NAME = {
    "national": "施工规范（国家与行业）",
    "company": "公司规范（公开书目）",
    "region": "地区规范",
    "expense": "报销对照",
}
SHELF_COLOR = {
    "national": "#3370ff",
    "company": "#7a5af8",
    "region": "#0e9384",
    "expense": "#f79009",
}

SITE_APPS = (
    {
        "id": "code-lookup",
        "name": "查规范",
        "description": "给施工员、安全员、技术员查做法对应哪一条规定。回答带名称、编号和年份。两本不一致时都亮出来，由人定。",
        "scene": "compliance",
        "icon": "qa",
        "color": "#3370ff",
        "shelves": ("national", "company", "region"),
        "opening": "写你要确认的做法。我会带上规范名称、编号和年份，并说明现在还用不用。两本说法不一样时，两本都给你看，你自己定。",
        "suggestions": ["有限空间作业要不要专家论证", "施工日志要不要归档", "公司的施工组织设计标准还用不用"],
    },
    {
        "id": "site-log",
        "name": "施工日志",
        "description": "按常见现场日志栏目起一份草稿。人改、人签。草稿不算正式文件。",
        "scene": "office",
        "icon": "report",
        "color": "#0e9384",
        "shelves": ("national", "region"),
        "opening": "没有空白表。按日期、天气、部位、人员机械和质量安全起草稿。请你自己改、自己签。",
        "suggestions": ["今天浇筑三层梁板，夜间小雨"],
    },
    {
        "id": "expense-check",
        "name": "报销单",
        "description": "提交前看这张单能不能往下交、还缺什么。不对接飞速报账，不入账。",
        "scene": "compliance",
        "icon": "minutes",
        "color": "#f79009",
        "shelves": ("expense",),
        "opening": "填费用种类和票面情况。我只做提交前对照：票面缺什么、单位制度还缺不缺。不拍照入账，也不送去飞速报账。",
        "suggestions": ["招待费有普通发票，但不知道上限"],
    },
)

SITE_APP_IDS = [item["id"] for item in SITE_APPS]


def _draft(app: dict) -> dict:
    return validate_draft({
        "prompt": (
            f"你是「{app['name']}」。只根据资料柜里已经收录的公开条款和书目回答，使用简体中文。"
            "每条都写出名称、编号和年份。没有公开全文的写「需要单位正式文本」，不要编造条文。"
            "规定不一致时两本都写出来，由人决定，不要自动选择更严的一本。"
        ),
        "knowledgeBaseIds": [SHELF_KB[key] for key in app["shelves"]],
        "retrieval": {"useKnowledgeBaseSettings": True, "noHitPolicy": "free"},
        "security": {"requireCitation": True},
        "experience": {"opening": app["opening"], "suggestions": app["suggestions"]},
    })


def _write_shelf(connection, shelf: str) -> None:
    kb_id = SHELF_KB[shelf]
    if connection.execute("SELECT 1 FROM knowledge_bases WHERE id = ?", (kb_id,)).fetchone():
        return
    timestamp = now()
    records = [item for item in RECORDS if item["shelf"] == shelf]
    description = f"{SHELF_NAME[shelf]}。只收公开条款和书目，没有整本规范。"
    connection.execute(
        """
        INSERT INTO knowledge_bases(
          id, name, description, status, embedding_model_id, rerank_model_id,
          ocr_enabled, table_recognition, image_text_recognition,
          chunk_size, chunk_overlap, chunk_method, child_chunk_size, retrieval_mode, retrieval_count, score_threshold,
          max_context_tokens, query_optimization, rerank_enabled, embedding_locked,
          type, color, created_at, updated_at
        ) VALUES (?, ?, ?, 'draft', NULL, NULL, 0, 0, 0, 800, 0, 'heading', 200, 'keyword', 20, 0, 6000, 0, 0, 0, 'policy', ?, ?, ?)
        """,
        (kb_id, SHELF_NAME[shelf], description, SHELF_COLOR[shelf], timestamp, timestamp),
    )
    connection.execute(
        "INSERT INTO kb_members(kb_id, subject_type, subject_id, perm) VALUES (?, 'all', '', 'app')",
        (kb_id,),
    )
    document_id = f"doc-{kb_id}"
    body = "\n\n".join(f"# {item['number']} {item['name']}\n\n{format_record(item)}" for item in records)
    relative = f"{kb_id}/{document_id}.md"
    path = files_dir() / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(body, encoding="utf-8")
    connection.execute(
        """
        INSERT INTO documents(
          id, knowledge_base_id, name, size, mime_type, stored_path, status, error,
          chunk_count, selected_at, updated_at
        ) VALUES (?, ?, ?, ?, 'text/markdown', ?, 'uploaded', NULL, 0, ?, ?)
        """,
        (document_id, kb_id, f"{SHELVES[shelf]}.md", path.stat().st_size, relative, timestamp, timestamp),
    )
    _write_chunks(connection, kb_id, document_id, records)
    connection.execute(
        """
        UPDATE documents
        SET status = 'ready', error = NULL, stage = 'done', progress = 100, chunk_count = ?, updated_at = ?
        WHERE id = ?
        """,
        (len(records), timestamp, document_id),
    )
    recompute_status(connection, kb_id)


def _write_chunks(connection, kb_id: str, document_id: str, records: list[dict]) -> None:
    """每条资料一块。向量只是占位，查询窗口自己读资料柜，不靠语义模型。"""
    vector = np.zeros(8, dtype=np.float32)
    vector[0] = 1
    blob = vector.tobytes()
    for position, record in enumerate(records):
        content = format_record(record)
        chunk_id = new_id()
        connection.execute(
            """
            INSERT INTO chunks(
              id, knowledge_base_id, document_id, position, location, content, context_text,
              token_count, embedding, embedding_dim, tags, title_path
            ) VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, '', ?)
            """,
            (
                chunk_id, kb_id, document_id, position,
                f"{record['number']} {record['name']}",
                content, count_tokens(content), blob, 8,
                f"{SHELVES[record['shelf']]} > {record['name']}",
            ),
        )
        connection.execute(
            "INSERT INTO chunks_fts(chunk_id, tokens) VALUES (?, ?)",
            (chunk_id, " ".join(search_tokens(content))),
        )


def _write_app(connection, app: dict) -> None:
    if connection.execute("SELECT 1 FROM apps WHERE id = ?", (app["id"],)).fetchone():
        return
    _insert(
        connection,
        owner=None,
        app_id=app["id"],
        name=app["name"],
        description=app["description"],
        app_type="simple",
        scene=app["scene"],
        icon=app["icon"],
        color=app["color"],
        status="published",
        draft=_draft(app),
        builtin=True,
        template_key=None,
    )


def seed_site_bundle() -> None:
    """四个资料柜和三个窗口。可重复调用。"""
    with transaction() as connection:
        for shelf in SHELF_KB:
            _write_shelf(connection, shelf)
        for app in SITE_APPS:
            _write_app(connection, app)


def shelf_markdown(shelf: str) -> str:
    """测试里核对写进知识库的文字，和页面用的是同一份。"""
    records = [item for item in RECORDS if item["shelf"] == shelf]
    return "\n\n".join(format_record(item) for item in records)


def stored_shelf_path(shelf: str) -> Path:
    kb_id = SHELF_KB[shelf]
    return files_dir() / kb_id / f"doc-{kb_id}.md"
