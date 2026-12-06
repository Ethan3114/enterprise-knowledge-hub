"""应用版本：发布、版本列表、对比差异、回滚。

规则（和原型一致）：
  - 草稿是「正在写的菜谱」，随便改，不影响线上；
  - 发布 = 把当前草稿原样复制成一个不可变的版本（v1、v2……），并设为线上版本；
  - 回滚 = 把线上版本指回某个历史版本，不删除任何版本，也不动草稿；
  - 对话和运行都读线上版本，没发布过的草稿应用只有编辑者能试用。
这个文件只管数据，不判断权限，权限在路由里。
"""

import json

from .app_schema import validate_draft
from .auth import User
from .db import transaction
from .errors import AppError
from .flow_diff import diff_flows
from .store import new_id, now

# 配置里每一项在「对比」里怎么叫。键是 点号连接的路径。
LABELS = {
    "prompt": "提示词",
    "model.modelConfigId": "对话模型",
    "model.temperature": "温度",
    "model.maxTokens": "回复长度上限",
    "knowledgeBaseIds": "知识库",
    "retrieval.useKnowledgeBaseSettings": "沿用知识库检索设置",
    "retrieval.mode": "检索方式",
    "retrieval.topK": "候选片段数",
    "retrieval.threshold": "最低相关度",
    "retrieval.maxContextTokens": "资料长度上限",
    "retrieval.rerank": "重排序",
    "retrieval.queryOptimization": "问题改写",
    "retrieval.noHitPolicy": "没找到资料时",
    "fields": "开始前的表单",
    "experience.opening": "开场白",
    "experience.suggestions": "推荐问题",
    "experience.outputFormat": "输出格式",
    "security.requireCitation": "回答必须带引用",
    "security.forbiddenTopics": "禁止话题",
    "security.sensitiveWords": "敏感词",
    "experience.allowUpload": "允许对话中上传文件",
    "experience.handoffMessage": "转人工提示语",
    "agent.tools": "Agent 工具",
    "agent.handoff": "允许转人工",
    "agent.maxSteps": "最大步数",
    "agent.historyTurns": "带入历史轮数",
}


def version_out(row, *, live_id: str | None = None, with_config: bool = False) -> dict:
    payload = {
        "id": row["id"],
        "appId": row["app_id"],
        "versionNo": row["version_no"],
        "note": row["note"],
        "publishedBy": row["published_by_name"],
        "createdAt": row["created_at"],
        "isLive": row["id"] == live_id,
        "evalSummary": json.loads(row["eval_summary"]) if row["eval_summary"] else None,
    }
    if with_config:
        payload["config"] = json.loads(row["config"])
    return payload


def publish(app_id: str, note: str, user: User | None) -> dict:
    """把当前草稿发布成新版本，返回这个版本。"""
    with transaction() as connection:
        app = connection.execute("SELECT * FROM apps WHERE id = ?", (app_id,)).fetchone()
        if app is None:
            raise AppError("应用不存在", 404)
        draft = validate_draft(json.loads(app["draft_config"]))
        number = (
            connection.execute(
                "SELECT COALESCE(MAX(version_no), 0) AS top FROM app_versions WHERE app_id = ?", (app_id,)
            ).fetchone()["top"]
            + 1
        )
        version_id = new_id()
        connection.execute(
            """
            INSERT INTO app_versions(id, app_id, version_no, note, config, published_by, published_by_name, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                version_id,
                app_id,
                number,
                note,
                json.dumps(draft, ensure_ascii=False),
                user.id if user else None,
                user.name if user else "系统",
                now(),
            ),
        )
        connection.execute(
            "UPDATE apps SET status = 'published', live_version_id = ?, updated_at = ? WHERE id = ?",
            (version_id, now(), app_id),
        )
        row = connection.execute("SELECT * FROM app_versions WHERE id = ?", (version_id,)).fetchone()
    return version_out(row, live_id=version_id)


def unpublish(app_id: str) -> None:
    """下线：使用者看不到了，但所有版本都还在，再发布会生成新版本。"""
    with transaction() as connection:
        connection.execute(
            "UPDATE apps SET status = 'draft', live_version_id = NULL, updated_at = ? WHERE id = ?",
            (now(), app_id),
        )


def list_versions(app_id: str) -> list[dict]:
    with transaction() as connection:
        live = connection.execute("SELECT live_version_id FROM apps WHERE id = ?", (app_id,)).fetchone()
        rows = connection.execute(
            "SELECT * FROM app_versions WHERE app_id = ? ORDER BY version_no DESC", (app_id,)
        ).fetchall()
    live_id = live["live_version_id"] if live else None
    return [version_out(row, live_id=live_id) for row in rows]


def set_eval_summary(app_id: str, version_no: int, summary: dict) -> None:
    """把最近一次评测的摘要写到版本上（只改摘要这一列，版本的配置本身不可变、不会动）。"""
    with transaction() as connection:
        connection.execute(
            "UPDATE app_versions SET eval_summary = ? WHERE app_id = ? AND version_no = ?",
            (json.dumps(summary, ensure_ascii=False), app_id, version_no),
        )


def get_version(app_id: str, version_no: int):
    with transaction() as connection:
        return connection.execute(
            "SELECT * FROM app_versions WHERE app_id = ? AND version_no = ?", (app_id, version_no)
        ).fetchone()


def rollback(app_id: str, version_no: int) -> dict:
    """把线上版本指回 version_no。应用必须正在线上。"""
    with transaction() as connection:
        app = connection.execute("SELECT status FROM apps WHERE id = ?", (app_id,)).fetchone()
        if app is None:
            raise AppError("应用不存在", 404)
        if app["status"] != "published":
            raise AppError("应用当前没有上线，请直接发布一个版本", 409)
        row = connection.execute(
            "SELECT * FROM app_versions WHERE app_id = ? AND version_no = ?", (app_id, version_no)
        ).fetchone()
        if row is None:
            raise AppError("版本不存在", 404)
        connection.execute(
            "UPDATE apps SET live_version_id = ?, updated_at = ? WHERE id = ?", (row["id"], now(), app_id)
        )
    return version_out(row, live_id=row["id"])


def live_config(app_id: str) -> dict | None:
    """线上版本的配置；没有线上版本（草稿应用）返回 None。"""
    with transaction() as connection:
        row = connection.execute(
            """
            SELECT app_versions.config
            FROM apps JOIN app_versions ON app_versions.id = apps.live_version_id
            WHERE apps.id = ? AND apps.status = 'published'
            """,
            (app_id,),
        ).fetchone()
    return validate_draft(json.loads(row["config"])) if row else None


def live_version_number(app_id: str) -> int:
    with transaction() as connection:
        row = connection.execute(
            """
            SELECT app_versions.version_no
            FROM apps JOIN app_versions ON app_versions.id = apps.live_version_id
            WHERE apps.id = ? AND apps.status = 'published'
            """,
            (app_id,),
        ).fetchone()
    return int(row["version_no"]) if row else 0


def _flatten(value: object, prefix: str = "") -> dict[str, object]:
    """把嵌套配置摊平成 {路径: 值}。列表整体当作一个值，对比时按「整项变了」处理。"""
    if isinstance(value, dict):
        flat: dict[str, object] = {}
        for key, item in value.items():
            flat.update(_flatten(item, f"{prefix}.{key}" if prefix else key))
        return flat
    return {prefix: value}


def _show(path: str, value: object, names: dict[str, dict[str, str]]) -> str:
    """把值变成给人看的文字：知识库、模型显示名称，布尔显示 开/关。"""
    if path == "knowledgeBaseIds" and isinstance(value, list):
        return "、".join(names["kb"].get(item, item) for item in value) or "（无）"
    if path == "model.modelConfigId":
        return names["model"].get(str(value), "（使用时自选）") if value else "（使用时自选）"
    if path == "agent.tools" and isinstance(value, list):
        names_map = names.get("tool", {})
        return "、".join(
            names_map.get(item["toolId"], item["toolId"]) + ("（需确认）" if item.get("confirm") else "") for item in value
        ) or "（无）"
    if path == "fields" and isinstance(value, list):
        return "、".join(f"{item['label']}{'*' if item.get('required') else ''}" for item in value) or "（无）"
    if isinstance(value, bool):
        return "开" if value else "关"
    if isinstance(value, list):
        return "、".join(str(item) for item in value) or "（无）"
    if value is None or value == "":
        return "（空）"
    return str(value)


def diff_configs(before: dict, after: dict, names: dict[str, dict[str, str]]) -> list[dict]:
    """逐项对比两份配置，只返回有变化的项。"""
    left, right = _flatten(before), _flatten(after)
    changes = []
    is_flow = bool((before.get("flow") or {}).get("nodes") or (after.get("flow") or {}).get("nodes"))
    for path in [*LABELS, *[key for key in {**left, **right} if key not in LABELS]]:
        if is_flow and path in ("fields", "experience.allowUpload"):
            # Chat Flow 的表单和上传开关来自「开始」节点，已经在图对比里体现。
            continue
        if path.startswith("flow."):
            # 流程图单独做「图对比」（见 flow_diff.py），不按普通配置项逐条比。
            continue
        if path not in left and path not in right:
            continue
        if left.get(path) == right.get(path):
            continue
        changes.append(
            {
                "path": path,
                "label": LABELS.get(path, path),
                "before": _show(path, left.get(path), names),
                "after": _show(path, right.get(path), names),
            }
        )
    changes.extend(diff_flows(before.get("flow"), after.get("flow"), names))
    return changes
