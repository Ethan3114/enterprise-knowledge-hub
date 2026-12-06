"""分块预览：按选好的设置试切一个文件，只看结果，不调用向量接口，也不写进数据库。"""

from .blocks import ParseError
from .chunk_config import resolve
from .chunking import chunk_blocks
from .config import files_dir
from .errors import AppError
from .limits import LimitError, extension_of
from .parsing import parse_file

IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "webp", "tif", "tiff"}
SEMANTIC_NOTE = "语义切分要调用向量模型，预览时改用递归切分近似，实际导入会按语义切分，片段数可能不同。"


def preview_document(knowledge_base_row, document_row, override: dict, limit: int = 30) -> dict:
    """返回前 limit 个片段和整体统计。预览不使用云端识别，所以图片和扫描件不能预览。"""
    config = resolve(knowledge_base_row, override)
    extension = extension_of(document_row["name"])
    if extension in IMAGE_EXTENSIONS:
        raise AppError("图片需要云端视觉模型识别文字，不能预览。导入完成后可以在「分块」里查看结果")
    method = config["method"]
    approximate = method == "semantic"
    if approximate:
        method = "recursive"
    try:
        blocks = parse_file(
            files_dir() / document_row["stored_path"],
            ocr_enabled=False,
            table_recognition=bool(knowledge_base_row["table_recognition"]),
            image_text_recognition=False,
            recognize=None,
            heading_sections=method == "heading",
        )
        chunks = chunk_blocks(
            blocks,
            config["chunkSize"],
            config["chunkOverlap"],
            method=method,
            child_chunk_size=config["childChunkSize"],
            rows_per_chunk=config["rowsPerChunk"],
            header_as_context=config["headerAsContext"],
        )
    except (ParseError, LimitError, ValueError) as error:
        raise AppError(str(error)) from error
    tokens = [chunk.token_count for chunk in chunks]
    return {
        "items": [
            {
                "index": index + 1,
                "location": chunk.location,
                "titlePath": chunk.title_path,
                "content": chunk.content,
                "context": chunk.context,
                "tokenCount": chunk.token_count,
            }
            for index, chunk in enumerate(chunks[:limit])
        ],
        "total": len(chunks),
        "shown": min(len(chunks), limit),
        "stats": {
            "count": len(chunks),
            "avgTokens": round(sum(tokens) / len(tokens)) if tokens else 0,
            "minTokens": min(tokens) if tokens else 0,
            "maxTokens": max(tokens) if tokens else 0,
        },
        "approximate": approximate,
        "note": SEMANTIC_NOTE if approximate else "",
        "effectiveConfig": config,
    }
