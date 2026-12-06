"""给 e2e 和自测演示准备数据（真人用不会这样，只用来省掉很多手工步骤）。

用法（都要先设好 KNOWLEDGE_HUB_DATA=<数据目录> 和 PYTHONPATH=backend）：
  python e2e/seed_data.py kb <知识库编号> <向量模型编号>   给知识库放一个「年假」片段，并绑上向量模型
  python e2e/seed_data.py logs <应用编号> <知识库编号>      塞一批几天前的对话日志，让运营看板有数据
"""

import json
import sys
from datetime import datetime, timedelta

from app.db import init_db, transaction
from app.access import set_kb_members
from app.store import insert_document, new_id, normalize_vector, replace_document_chunks


def seed_kb(kb_id: str, embedding_model_id: str) -> None:
    """放一个文档、一个片段；假向量服务对任何文字都返回 [1, 0]，所以这个片段永远能被检索到。"""
    init_db()
    document = insert_document(kb_id, "员工手册.md", 10, "text/markdown", "handbook.md")
    blob, dimension = normalize_vector([1, 0])
    replace_document_chunks(
        document["id"],
        kb_id,
        [{"location": "年假", "content": "员工入职满一年享有十个工作日年假", "token_count": 8, "embedding": blob, "embedding_dim": dimension}],
    )
    with transaction() as connection:
        connection.execute("UPDATE knowledge_bases SET embedding_model_id = ?, rerank_enabled = 0 WHERE id = ?", (embedding_model_id, kb_id))
    set_kb_members(kb_id, [("all", "", "read")])


def seed(app_id: str, kb_id: str) -> None:
    init_db()

    def log(question, days_ago, *, outcome="ok", feedback="", kb=True, tokens=(120, 80), ms=1800):
        moment = (datetime.now().astimezone() - timedelta(days=days_ago)).replace(hour=11, minute=30, second=0, microsecond=0)
        with transaction() as connection:
            connection.execute(
                """
                INSERT INTO query_logs(id, kind, query, knowledge_base_ids, knowledge_base_names, model_name, prompt_tokens,
                                       completion_tokens, duration_ms, status, role, created_at, app_id, app_version,
                                       user_id, channel, turns, outcome, feedback, question)
                VALUES (?, 'app', ?, ?, '', '演示模型', ?, ?, ?, 'success', 'user', ?, ?, 1, 'seed-user', 'workbench', 1, ?, ?, ?)
                """,
                (new_id(), question, json.dumps([kb_id] if kb else []), tokens[0], tokens[1], ms,
                 moment.isoformat(timespec="seconds"), app_id, outcome, feedback, question),
            )

    for days in range(6, -1, -1):
        for index in range(2 + days % 3):
            log(f"年假有几天？{index}", days, feedback="up" if index == 0 else "")
    for days in (0, 1, 2):
        log("请问年假怎么申请？", days, outcome="nohit")
    for days in (1, 3):
        log("报销流程是什么", days, outcome="nohit")
    log("出差补贴标准", 2, feedback="down")


if __name__ == "__main__":
    if sys.argv[1] == "kb":
        seed_kb(sys.argv[2], sys.argv[3])
    else:
        seed(sys.argv[2], sys.argv[3])
