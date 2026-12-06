"""API 密钥的加密存储（只用 Python 自带的库，不装任何新依赖）。

做法是「加密再签名」：
  1. 主密钥来自环境变量 HUB_SECRET_KEY；没设置就在数据目录里自动生成一个 secret.key 文件并保存（权限 600）。
  2. 主密钥拆成「加密钥」和「签名钥」两把。
  3. 加密：随机数 + HMAC-SHA256 生成密钥流，和明文异或（等价于流加密）。
  4. 签名：对「随机数 + 密文」做 HMAC-SHA256，解密前先验签，密文被改过或主密钥不对都会直接报错。
存进数据库的格式：enc:v1:<base64(随机数 + 密文 + 签名)>。
"""

import base64
import hashlib
import hmac
import os
import secrets
import stat

from .config import data_dir
from .errors import AppError

PREFIX = "enc:v1:"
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


def is_encrypted(value: str) -> bool:
    return value.startswith(PREFIX)


def encrypt(plain: str) -> str:
    """加密一段文字。空字符串保持为空（表示「没填」），已经加密过的原样返回。"""
    if not plain or is_encrypted(plain):
        return plain
    encryption_key, signing_key = _subkeys()
    nonce = secrets.token_bytes(_NONCE)
    data = plain.encode("utf-8")
    cipher = bytes(a ^ b for a, b in zip(data, _keystream(encryption_key, nonce, len(data))))
    tag = hmac.new(signing_key, b"v1" + nonce + cipher, hashlib.sha256).digest()
    return PREFIX + base64.urlsafe_b64encode(nonce + cipher + tag).decode("ascii")


def decrypt(value: str) -> str:
    """还原明文。没有加密前缀的旧数据当作明文返回；验签失败说明主密钥变了或数据被改过。"""
    if not value or not is_encrypted(value):
        return value
    try:
        raw = base64.urlsafe_b64decode(value[len(PREFIX):].encode("ascii"))
    except ValueError as error:
        raise AppError("API 密钥数据损坏，请重新填写服务商密钥", 500) from error
    if len(raw) < _NONCE + _TAG:
        raise AppError("API 密钥数据损坏，请重新填写服务商密钥", 500)
    nonce, cipher, tag = raw[:_NONCE], raw[_NONCE:-_TAG], raw[-_TAG:]
    encryption_key, signing_key = _subkeys()
    expected = hmac.new(signing_key, b"v1" + nonce + cipher, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected):
        raise AppError("API 密钥无法解密：加密主密钥（HUB_SECRET_KEY 或 data/secret.key）可能变了，请重新填写服务商密钥", 500)
    data = bytes(a ^ b for a, b in zip(cipher, _keystream(encryption_key, nonce, len(cipher))))
    return data.decode("utf-8")
