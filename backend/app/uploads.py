"""对话里上传文件：解析出文字，只用于这一次对话（不进知识库）。

规则（防止撑爆内存或把模型的上下文塞满）：
  - 普通文件最大 10 MB；PDF 最大 100 MB，因为资料清洗要整份交给线上解析；
  - 一次提问最多带 3 个文件；
  - 一个文件最多取前 12000 个字，一次提问所有文件合计最多 20000 字；
  - PDF 的原文另存在磁盘上，给「资料清洗」流程读。对话里仍然只放前面的文字；
  - 文件到期（24 小时）自动清理；别人的文件和过期的文件当作不存在。
只有应用在「对话体验」里打开了「允许上传文件」才可以带文件。
"""

import tempfile
from pathlib import Path

from . import agent_store
from .config import files_dir
from .errors import AppError
from .limits import LimitError, check_upload
from .parsing import ParseError, parse_file

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
PDF_UPLOAD_BYTES = 100 * 1024 * 1024
IMAGE_MIME = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "gif": "image/gif", "webp": "image/webp"}
MAX_FILES_PER_MESSAGE = 3
MAX_CHARS_PER_FILE = 12000
MAX_CHARS_PER_MESSAGE = 20000


def upload_limit(name: str) -> int:
    """按扩展名决定这一份最多读多少字节。PDF 要留给清洗流程，所以比对话附件更大。"""
    return PDF_UPLOAD_BYTES if Path(name or "").suffix.lower() == ".pdf" else MAX_UPLOAD_BYTES


def chat_upload_dir() -> Path:
    directory = files_dir() / "chat-uploads"
    directory.mkdir(parents=True, exist_ok=True)
    return directory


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
    suffix = Path(clean_name).suffix.lower().lstrip(".")
    if suffix == "pdf":
        text = _pdf_preview(clean_name, data)
        saved = agent_store.create_upload(user_id, clean_name, len(data), text)
        (chat_upload_dir() / f"{saved['id']}.bin").write_bytes(data)
        return saved
    if suffix in IMAGE_MIME:
        if len(data) > MAX_UPLOAD_BYTES:
            raise AppError(f"“{clean_name}”超过 10 MB，对话里上传的图片请控制在 10 MB 以内")
        saved = agent_store.create_upload(user_id, clean_name, len(data), "（图片，交给能看图的模型）")
        (chat_upload_dir() / f"{saved['id']}.bin").write_bytes(data)
        return saved
    return agent_store.create_upload(user_id, clean_name, len(data), parse_text(clean_name, data))


def _pdf_preview(name: str, data: bytes) -> str:
    """PDF 只抽前几页文字放进对话。完整文件留在磁盘上，由清洗流程处理。"""
    limit = upload_limit(name)
    if len(data) > limit:
        raise AppError(f"“{name}”超过 100 MB，请先把文件压小")
    if len(data) <= 0:
        raise AppError(f"“{name}”是空文件")
    try:
        check_upload(name, len(data))
    except LimitError as error:
        raise AppError(str(error)) from error
    try:
        import pymupdf

        document = pymupdf.open(stream=data, filetype="pdf")
    except Exception as error:
        raise AppError(f"“{name}”打不开，文件可能已损坏") from error
    try:
        if document.needs_pass:
            raise AppError(f"“{name}”有打开密码，不能清洗")
        pages = [document[index].get_text("text") for index in range(min(3, document.page_count))]
    finally:
        document.close()
    text = "\n".join(pages).strip()
    if not text:
        text = "（PDF 已上传。对话里不展开全文，请用资料清洗流程解析）"
    return text[:MAX_CHARS_PER_FILE]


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


def describe_uploads(upload_ids: list[str], user, config: dict) -> list[dict]:
    """上传文件交给开始节点的对象：编号、文件名、大小、后缀。不含抽出来的文字。"""
    if not upload_ids:
        return []
    if not config["experience"]["allowUpload"]:
        raise AppError("这个应用没有开启文件上传")
    unique = list(dict.fromkeys(upload_ids))
    rows = agent_store.get_uploads(unique, user.id)
    if len(rows) != len(unique):
        raise AppError("有文件已经过期或不存在，请重新上传")
    described = []
    for row in rows:
        name = str(row["name"] or "")
        extension = name.rsplit(".", 1)[-1].lower() if "." in name else ""
        described.append({"id": row["id"], "name": name, "size": row["size"], "extension": extension})
    return described


def load_download_file(upload_id: str, user) -> tuple[Path, str]:
    """按编号取回已上传或工具产出的文件（仅本人或管理员可下载）。"""
    from .db import transaction

    with transaction() as connection:
        row = connection.execute(
            "SELECT id, user_id, name, text FROM chat_uploads WHERE id = ?", (upload_id,)
        ).fetchone()
    if row is None:
        raise AppError("文件不存在或已过期", 404)
    if row["user_id"] != user.id and not user.is_admin:
        raise AppError("文件不存在或无权下载", 404)
    name = str(row["name"] or "file")
    bin_path = chat_upload_dir() / f"{upload_id}.bin"
    if bin_path.is_file():
        return bin_path, name
    fallback = chat_upload_dir() / f"{upload_id}.txt"
    fallback.write_text(str(row["text"] or ""), encoding="utf-8")
    return fallback, name
