"""API 密钥的加密存储（B4 起使用成熟的 `cryptography` 库的 Fernet）。

Fernet = AES-128-CBC 加密 + HMAC-SHA256 签名 + 时间戳，密文被改过或主密钥不对会直接报错。
  1. 主密钥来自环境变量 HUB_SECRET_KEY；没设置就在数据目录里自动生成一个 secret.key 文件并保存（权限 600）。
  2. 再由主密钥派生出 Fernet 要用的 32 字节密钥。
存进数据库的格式有两种：
  - 新：enc:v2:<Fernet 令牌>（现在所有新写入的都是这个）。
  - 旧：enc:v1:<base64>，是 B4 之前自己写的「流加密 + 签名」。仍然能解密（兼容老数据），
    启动时 migrate_secrets.upgrade_ciphertext() 会把库里所有 v1 自动换成 v2；换过之后 v1 的代码只留给解密和测试用。
注意：主密钥（HUB_SECRET_KEY 或 data/secret.key）丢了，所有已保存的密钥都无法还原，备份数据时要一起备份，见 README「备份」。
"""

import base64
import hashlib
import hmac
import os
import secrets
import stat

from cryptography.fernet import Fernet, InvalidToken

from .config import data_dir
from .errors import AppError

PREFIX = "enc:v2:"
LEGACY_PREFIX = "enc:v1:"
KEY_ENV = "HUB_SECRET_KEY"
KEY_FILE = "secret.key"
_NONCE = 16
_TAG = 32


def _master_key() -> bytes:
    """读取主密钥：优先环境变量，其次数据目录里的文件，都没有就生成并保存。"""
    configured = os.environ.get(KEY_ENV, "").strip()
    if configured:
        return hashlib.sha256(configured.encode("utf-8")).digest()
    path = data_dir() / KEY_FILE
    if path.exists():
        text = path.read_text(encoding="utf-8").strip()
        if text:
            return hashlib.sha256(text.encode("utf-8")).digest()
    generated = secrets.token_hex(32)
    path.write_text(generated + "\n", encoding="utf-8")
    path.chmod(stat.S_IRUSR | stat.S_IWUSR)
    return hashlib.sha256(generated.encode("utf-8")).digest()


def _subkeys() -> tuple[bytes, bytes]:
    master = _master_key()
    return (
        hmac.new(master, b"hub-encrypt", hashlib.sha256).digest(),
        hmac.new(master, b"hub-sign", hashlib.sha256).digest(),
    )


def _keystream(key: bytes, nonce: bytes, length: int) -> bytes:
    blocks = bytearray()
    counter = 0
    while len(blocks) < length:
        blocks += hmac.new(key, nonce + counter.to_bytes(8, "big"), hashlib.sha256).digest()
        counter += 1
    return bytes(blocks[:length])


def _fernet() -> Fernet:
    """由主密钥派生 Fernet 的密钥（32 字节再做 urlsafe base64）。"""
    derived = hmac.new(_master_key(), b"hub-fernet-v2", hashlib.sha256).digest()
    return Fernet(base64.urlsafe_b64encode(derived))


def is_encrypted(value: str) -> bool:
    return value.startswith((PREFIX, LEGACY_PREFIX))


def is_legacy(value: str) -> bool:
    """是不是旧格式（enc:v1:），启动迁移用它找出要换的密文。"""
    return value.startswith(LEGACY_PREFIX)


def encrypt(plain: str) -> str:
    """加密一段文字。空字符串保持为空（表示「没填」），已经加密过的（v1 或 v2）原样返回。"""
    if not plain or is_encrypted(plain):
        return plain
    return PREFIX + _fernet().encrypt(plain.encode("utf-8")).decode("ascii")


def decrypt(value: str) -> str:
    """还原明文。没有加密前缀的旧数据当作明文返回；验签失败说明主密钥变了或数据被改过。"""
    if not value or not is_encrypted(value):
        return value
    if is_legacy(value):
        return _decrypt_v1(value)
    try:
        return _fernet().decrypt(value[len(PREFIX):].encode("ascii")).decode("utf-8")
    except InvalidToken as error:
        raise AppError(_KEY_CHANGED, 500) from error
    except (ValueError, UnicodeError) as error:
        raise AppError(_CORRUPT, 500) from error


_CORRUPT = "API 密钥数据损坏，请重新填写服务商密钥"
_KEY_CHANGED = "API 密钥无法解密：加密主密钥（HUB_SECRET_KEY 或 data/secret.key）可能变了，请重新填写服务商密钥"


def encrypt_v1(plain: str) -> str:
    """旧格式加密。只给测试造「升级前的老数据」用，业务代码不要调用。"""
    encryption_key, signing_key = _subkeys()
    nonce = secrets.token_bytes(_NONCE)
    data = plain.encode("utf-8")
    cipher = bytes(a ^ b for a, b in zip(data, _keystream(encryption_key, nonce, len(data))))
    tag = hmac.new(signing_key, b"v1" + nonce + cipher, hashlib.sha256).digest()
    return LEGACY_PREFIX + base64.urlsafe_b64encode(nonce + cipher + tag).decode("ascii")


def _decrypt_v1(value: str) -> str:
    """解旧格式（enc:v1:）：先验签再解密。"""
    try:
        raw = base64.urlsafe_b64decode(value[len(LEGACY_PREFIX):].encode("ascii"))
    except ValueError as error:
        raise AppError(_CORRUPT, 500) from error
    if len(raw) < _NONCE + _TAG:
        raise AppError(_CORRUPT, 500)
    nonce, cipher, tag = raw[:_NONCE], raw[_NONCE:-_TAG], raw[-_TAG:]
    encryption_key, signing_key = _subkeys()
    expected = hmac.new(signing_key, b"v1" + nonce + cipher, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected):
        raise AppError(_KEY_CHANGED, 500)
    data = bytes(a ^ b for a, b in zip(cipher, _keystream(encryption_key, nonce, len(cipher))))
    return data.decode("utf-8")
