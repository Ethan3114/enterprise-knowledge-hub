"""模型服务商的 API Key 放进「密钥库」（B4）。

以前服务商的密钥直接存在 providers.api_key 里；现在统一放进 secrets 表（和工具用的密钥同一个保险柜）：
  - 新建服务商时，自动在密钥库里建一条 purpose='provider' 的密钥，providers.secret_id 指向它，providers.api_key 留空。
  - 想换服务商的密钥（轮换），在「工具 → 密钥库」里改这条密钥的值就行，服务商立刻用新值。
  - 这类密钥只给模型调用用：不能被 HTTP 工具选作鉴权（否则开发者能把服务商密钥发给外部网址），也不会出现在工具的下拉框里。
  - 删除服务商时，它的密钥一起删。
老数据：启动时 move_all() 把还存在 providers.api_key 里的密钥搬进密钥库（见 migrate_secrets.py）。
本机（local）服务商的 api_key 只是个占位符 not-needed，不是真密钥，仍然存在原处。

这个文件只写 SQL，不引用 store.py（store.py 会引用它），所以自己带了一份 now / new_id。
"""

import uuid
from datetime import datetime

from . import secret_box

NOTE_PREFIX = "模型服务商"
OWNER_LABEL = "系统（模型服务商）"


def _now() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def _unique_name(connection, provider_name: str) -> str:
    """密钥名称要唯一（最长 40 个字符）：重名时在后面加数字。"""
    base = f"{NOTE_PREFIX}·{provider_name}"[:36]
    candidate, number = base, 1
    while connection.execute("SELECT 1 FROM secrets WHERE name = ?", (candidate,)).fetchone():
        number += 1
        candidate = f"{base}#{number}"
    return candidate


def keeps_inline(kind: str) -> bool:
    """本机服务商不需要真的密钥，不进密钥库。"""
    return kind == "local"


def save_key(connection, provider_id: str, provider_name: str, api_key: str) -> str:
    """在密钥库里新建这个服务商的密钥，返回密钥编号。api_key 可以是明文，也可以是已加密的密文。"""
    secret_id = str(uuid.uuid4())
    timestamp = _now()
    connection.execute(
        """
        INSERT INTO secrets(id, name, value, note, created_by, created_by_name, created_at, updated_at, purpose)
        VALUES (?, ?, ?, ?, NULL, ?, ?, ?, 'provider')
        """,
        (
            secret_id,
            _unique_name(connection, provider_name),
            secret_box.encrypt(api_key),
            f"{NOTE_PREFIX}「{provider_name}」的 API Key，随服务商自动管理；这里换新值即可轮换。"[:100],
            OWNER_LABEL,
            timestamp,
            timestamp,
        ),
    )
    connection.execute("UPDATE providers SET api_key = '', secret_id = ? WHERE id = ?", (secret_id, provider_id))
    return secret_id


def read_key(connection, secret_id: str | None, inline_value: str) -> str:
    """取出服务商密钥明文：在密钥库里就从密钥库读，否则读 providers.api_key（本机占位符或还没迁移的老数据）。"""
    if secret_id:
        row = connection.execute("SELECT value FROM secrets WHERE id = ?", (secret_id,)).fetchone()
        return secret_box.decrypt(row["value"]) if row else ""
    return secret_box.decrypt(inline_value)


def drop_key(connection, secret_id: str | None) -> None:
    if secret_id:
        connection.execute("DELETE FROM secrets WHERE id = ? AND purpose = 'provider'", (secret_id,))


def move_all(connection) -> int:
    """把还放在 providers.api_key 里的真密钥搬进密钥库。已经搬过的、空的、本机占位符都跳过。返回搬了几条。"""
    moved = 0
    rows = connection.execute("SELECT id, kind, name, api_key FROM providers WHERE secret_id IS NULL").fetchall()
    for row in rows:
        if not row["api_key"] or keeps_inline(row["kind"]):
            continue
        save_key(connection, row["id"], row["name"], row["api_key"])
        moved += 1
    return moved


def purge_orphans(connection) -> int:
    """清掉没有任何服务商指向的服务商密钥（比如服务商是被别的路径直接删掉的）。返回清了几条。"""
    cursor = connection.execute(
        "DELETE FROM secrets WHERE purpose = 'provider' AND id NOT IN (SELECT secret_id FROM providers WHERE secret_id IS NOT NULL)"
    )
    return cursor.rowcount
