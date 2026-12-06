"""知识库列表上的统计信息：文件数、片段数、向量模型名、健康度、被哪些应用用着。

这些是「算出来」的，不存在数据库里，所以单独放一个文件，别的地方不用关心。
"""

from .app_store import apps_using_knowledge_bases
from .store import list_models

# 知识库类型：名称和默认颜色。
KB_TYPES = {
    "general": ("通用", "#6757e8"),
    "policy": ("制度", "#007aff"),
    "product": ("产品", "#34c759"),
    "faq": ("问答", "#ff9500"),
    "contract": ("合同", "#af52de"),
}

HEALTH_LABELS = {
    "empty": "还没有文件",
    "pending": "有文件待构建",
    "building": "构建中",
    "failed": "有文件构建失败",
    "healthy": "全部可检索",
}


def health_of(documents: list[dict]) -> str:
    """从文件状态推出一个简单的健康度。"""
    statuses = {document["status"] for document in documents}
    if not statuses:
        return "empty"
    if "building" in statuses:
        return "building"
    if "failed" in statuses:
        return "failed"
    if "uploaded" in statuses:
        return "pending"
    return "healthy"


def enrich(knowledge_bases: list[dict]) -> list[dict]:
    """给每个知识库补上统计字段（原地不改，返回新字典）。"""
    model_names = {model["id"]: model["displayName"] for model in list_models()}
    used_by = apps_using_knowledge_bases()
    result = []
    for knowledge_base in knowledge_bases:
        documents = knowledge_base["documents"]
        health = health_of(documents)
        label, _color = KB_TYPES.get(knowledge_base["type"], KB_TYPES["general"])
        result.append(
            {
                **knowledge_base,
                "typeLabel": label,
                "documentCount": len(documents),
                "chunkCount": sum(document["chunkCount"] for document in documents),
                "embeddingModelName": model_names.get(knowledge_base["settings"]["embeddingModelId"] or ""),
                "health": health,
                "healthLabel": HEALTH_LABELS[health],
                "usedByApps": used_by.get(knowledge_base["id"], []),
            }
        )
    return result
