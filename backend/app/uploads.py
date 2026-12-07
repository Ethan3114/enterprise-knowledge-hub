"""对话里上传文件：解析出文字，只用于这一次对话（不进知识库）。

规则（防止撑爆内存或把模型的上下文塞满）：
  - 一个文件最大 10 MB，一次提问最多带 3 个文件；
  - 一个文件最多取前 12000 个字，一次提问所有文件合计最多 20000 字；
  - 文件到期（24 小时）自动清理；别人的文件和过期的文件当作不存在。
只有应用在「对话体验」里打开了「允许上传文件」才可以带文件。
"""

import tempfile
from pathlib import Path

from . import agent_store
from .errors import AppError
from .limits import LimitError, check_upload
from .parsing import ParseError, parse_file

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_FILES_PER_MESSAGE = 3
MAX_CHARS_PER_FILE = 12000
MAX_CHARS_PER_MESSAGE = 20000


def parse_text(name: str, data: bytes) -> str:
    """把上传的文件变成纯文字。不支持或解析失败都抛出中文错误。"""
    if len(data) > MAX_UPLOAD_BYTES:
        raise AppError(f"“{name}”超过 10 MB，对话里上传的文件请控制在 10 MB 以内")
    try:
        check_upload(name, len(data))
    except LimitError as error:
        raise AppError(str(error)) from error
    # 解析库只认磁盘上的文件：写进临时目录，用完立刻删。
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / Path(name).name
        path.write_bytes(data)
        try:
            blocks = parse_file(
                path, ocr_enabled=False, table_recognition=False, image_text_recognition=False, recognize=None
            )
        except ParseError as error:
            raise AppError(str(error)) from error
        except Exception as error:
            raise AppError(f"“{name}”解析失败，文件可能已损坏") from error
    text = "\n".join(block.text for block in blocks if block.text.strip()).strip()
    if not text:
        raise AppError(f"“{name}”里没有读到文字")
    return text[:MAX_CHARS_PER_FILE]


def save_upload(user_id: str, name: str, data: bytes) -> dict:
    agent_store.purge_expired_uploads()
    clean_name = Path(name or "文件").name[:80] or "文件"
    return agent_store.create_upload(user_id, clean_name, len(data), parse_text(clean_name, data))


def load_attachments(upload_ids: list[str], user, config: dict) -> tuple[str, list[str]]:
    """提问时带的文件 → （拼好的文字，文件名列表）。应用没打开上传就拒绝。"""
    if not upload_ids:
        return "", []
    if not config["experience"]["allowUpload"]:
        raise AppError("这个应用没有开启文件上传")
    unique = list(dict.fromkeys(upload_ids))
    if len(unique) > MAX_FILES_PER_MESSAGE:
        raise AppError(f"一次最多带 {MAX_FILES_PER_MESSAGE} 个文件")
    rows = agent_store.get_uploads(unique, user.id)
    if len(rows) != len(unique):
        raise AppError("有文件已经过期或不存在，请重新上传")
    parts: list[str] = []
    names: list[str] = []
    budget = MAX_CHARS_PER_MESSAGE
    for row in rows:
        if budget <= 0:
            break
        text = row["text"][:budget]
        budget -= len(text)
        parts.append(f"【{row['name']}】\n{text}")
        names.append(row["name"])
    # 文件名只列「正文真的带进去了」的：循环节点按文件名去正文里找每一份，名字多了会找不到而整体退化成一项。
    return "\n\n".join(parts), names
