"""企业化（M3）的数据库升级：给旧表补字段，把已有数据迁移到新规则。

每一步都可以重复执行：已经做过的会自动跳过，不会重复建数据。
"""

import json

from . import secret_box
from .db import transaction


def _columns(connection, table: str) -> set[str]:
    return {row["name"] for row in connection.execute(f"PRAGMA table_info({table})")}


def _add_columns(connection, table: str, columns: dict[str, str]) -> bool:
    """补字段。返回 True 表示这次真的补了（也就是第一次升级）。"""
    existing = _columns(connection, table)
    added = False
    for name, ddl in columns.items():
        if name not in existing:
            connection.execute(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}")
            added = True
    return added


def migrate_enterprise(connection) -> None:
    first_apps = _add_columns(connection, "apps", {
        "live_version_id": "TEXT",
        "owner_id": "TEXT",
        "dept_id": "TEXT",
    })
    first_kbs = _add_columns(connection, "knowledge_bases", {"owner_id": "TEXT", "dept_id": "TEXT"})
    _add_columns(connection, "conversations", {"user_id": "TEXT"})
    # M4：消息可以是「等待确认」「已转人工」。pending 是待确认的工具调用（JSON 文本，空串表示没有）。
    _add_columns(connection, "messages", {"handoff": "INTEGER NOT NULL DEFAULT 0", "pending": "TEXT NOT NULL DEFAULT ''"})
    # B1：匿名访问时，会改数据的工具怎么处理（off 不提供 / confirm 必须访问者确认）。
    _add_columns(connection, "share_links", {"write_tools": "TEXT NOT NULL DEFAULT 'off'"})
    _add_columns(connection, "api_keys", {"write_tools": "TEXT NOT NULL DEFAULT 'off'"})
    _add_columns(connection, "users", {
        "must_change_password": "INTEGER NOT NULL DEFAULT 0",
        # B3：是否是「人工客服」（可以在人工接管台接单、回复）。管理员不需要这个标记，天然可以。
        "handoff_staff": "INTEGER NOT NULL DEFAULT 0",
    })
    # B3：人工客服在对话里的回复也是一条消息，author_* 记下是谁回的（AI 的回答这两个字段为空）。
    _add_columns(connection, "messages", {"author_id": "TEXT", "author_name": "TEXT NOT NULL DEFAULT ''"})
    # B3：转人工记录的处理进度：谁接的单、什么时候接的、什么时候结案、结案说明。
    _add_columns(connection, "handoffs", {
        "assignee_id": "TEXT",
        "assignee_name": "TEXT NOT NULL DEFAULT ''",
        "claimed_at": "TEXT",
        "closed_at": "TEXT",
        "closed_by_name": "TEXT NOT NULL DEFAULT ''",
        "close_note": "TEXT NOT NULL DEFAULT ''",
    })
    # B4：服务商的密钥放进密钥库（providers.secret_id 指向 secrets.id）；purpose 区分「工具用的」和「服务商用的」密钥。
    _add_columns(connection, "providers", {"secret_id": "TEXT"})
    _add_columns(connection, "secrets", {"purpose": "TEXT NOT NULL DEFAULT 'tool'"})
    connection.execute("CREATE INDEX IF NOT EXISTS idx_handoffs_status ON handoffs(status, created_at)")
    connection.execute("CREATE INDEX IF NOT EXISTS idx_handoffs_conv ON handoffs(conversation_id, status)")
    _add_columns(connection, "query_logs", {
        "app_id": "TEXT",
        "app_version": "INTEGER NOT NULL DEFAULT 0",
        "user_id": "TEXT",
        "channel": "TEXT NOT NULL DEFAULT ''",
        "turns": "INTEGER NOT NULL DEFAULT 0",
        "outcome": "TEXT NOT NULL DEFAULT ''",
        "feedback": "TEXT NOT NULL DEFAULT ''",
        "trace": "TEXT NOT NULL DEFAULT ''",
        "question": "TEXT NOT NULL DEFAULT ''",
        "message_id": "TEXT",
    })
    # 新字段上的索引必须在补完字段之后建。
    connection.execute("CREATE INDEX IF NOT EXISTS idx_logs_app ON query_logs(app_id, created_at)")
    connection.execute("CREATE INDEX IF NOT EXISTS idx_logs_message ON query_logs(message_id)")
    connection.execute("CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, updated_at)")
    if first_apps:
        _adopt_existing_apps(connection)
    if first_kbs:
        _adopt_existing_knowledge_bases(connection)


def _adopt_existing_apps(connection) -> None:
    """升级前就有的应用：对全员可见；已上线的补一个 v1 版本作为线上版本。"""
    from .store import new_id, now

    for row in connection.execute("SELECT id, status, draft_config FROM apps").fetchall():
        connection.execute(
            "INSERT OR IGNORE INTO app_visibility(app_id, subject_type, subject_id) VALUES (?, 'all', '')",
            (row["id"],),
        )
        if row["status"] == "published":
            version_id = new_id()
            connection.execute(
                """
                INSERT INTO app_versions(id, app_id, version_no, note, config, published_by_name, created_at)
                VALUES (?, ?, 1, '升级前已上线的版本', ?, '系统', ?)
                """,
                (version_id, row["id"], row["draft_config"], now()),
            )
            connection.execute("UPDATE apps SET live_version_id = ? WHERE id = ?", (version_id, row["id"]))


def _adopt_existing_knowledge_bases(connection) -> None:
    """升级前就有的知识库：保持原来「谁都能用」的习惯，给全员只读；想收紧可以在知识库设置里改。"""
    for row in connection.execute("SELECT id FROM knowledge_bases").fetchall():
        connection.execute(
            "INSERT OR IGNORE INTO kb_members(kb_id, subject_type, subject_id, perm) VALUES (?, 'all', '', 'read')",
            (row["id"],),
        )


def encrypt_plain_api_keys() -> int:
    """把还是明文的服务商密钥加密（升级前保存的）。返回处理了几条。"""
    changed = 0
    with transaction() as connection:
        for row in connection.execute("SELECT id, api_key FROM providers").fetchall():
            value = row["api_key"]
            if value and not secret_box.is_encrypted(value):
                connection.execute(
                    "UPDATE providers SET api_key = ? WHERE id = ?", (secret_box.encrypt(value), row["id"])
                )
                changed += 1
    return changed


def adopt_legacy_conversations() -> None:
    """升级前的对话没有主人，统一划给默认管理员，避免没人能看到。"""
    with transaction() as connection:
        admin = connection.execute(
            "SELECT id FROM users WHERE role = 'admin' ORDER BY created_at, rowid LIMIT 1"
        ).fetchone()
        if admin:
            connection.execute("UPDATE conversations SET user_id = ? WHERE user_id IS NULL", (admin["id"],))


def parse_json(raw: str, fallback):
    try:
        return json.loads(raw) if raw else fallback
    except json.JSONDecodeError:
        return fallback
