"""B4 的启动迁移：升级前保存的密钥，自动换成新的存法。可以重复运行，已经处理过的会跳过。

做四件事（顺序不能变）：
  1. 还是明文的服务商密钥先加密（M3 之前的老数据，见 migrate_enterprise.encrypt_plain_api_keys）。
  2. 服务商密钥搬进密钥库（见 provider_vault.py）。
  3. 清掉没有服务商指向的服务商密钥（孤儿）。
  4. 数据库里所有旧格式（enc:v1:）的密文换成 Fernet 新格式（enc:v2:）。
"""

from . import provider_vault, secret_box
from .db import transaction
from .migrate_enterprise import encrypt_plain_api_keys

# 存放密文的 (表, 列)。以后新增存密文的列，要加在这里，否则升级时不会被换成新格式。
ENCRYPTED_COLUMNS = [
    ("providers", "api_key"),
    ("secrets", "value"),
    ("share_links", "token_enc"),
]


def upgrade_ciphertext() -> int:
    """把旧格式（enc:v1:）的密文就地换成新格式（enc:v2:），返回换了几条。解不开的（主密钥变了）原样保留，不会让启动失败。"""
    changed = 0
    with transaction() as connection:
        for table, column in ENCRYPTED_COLUMNS:
            rows = connection.execute(
                f"SELECT rowid AS rid, {column} AS value FROM {table} WHERE {column} LIKE ?",
                (f"{secret_box.LEGACY_PREFIX}%",),
            ).fetchall()
            for row in rows:
                try:
                    # 先解出明文（没有前缀），再用新格式加密
                    fresh = secret_box.encrypt(secret_box.decrypt(row["value"]))
                except Exception:  # noqa: BLE001 - 主密钥对不上的旧数据保持原样，等管理员重新填写
                    continue
                connection.execute(f"UPDATE {table} SET {column} = ? WHERE rowid = ?", (fresh, row["rid"]))
                changed += 1
    return changed


def run() -> dict:
    """启动时调用一次。返回各步处理了几条，方便测试和排查。"""
    encrypted = encrypt_plain_api_keys()
    with transaction() as connection:
        moved = provider_vault.move_all(connection)
        purged = provider_vault.purge_orphans(connection)
    upgraded = upgrade_ciphertext()
    return {"encryptedPlain": encrypted, "movedToVault": moved, "upgradedCiphertext": upgraded, "purgedOrphans": purged}
