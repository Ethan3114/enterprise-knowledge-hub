"""启动时放好「资料清洗」应用。已经有的不覆盖，避免把人改过的流程冲掉。

旧版用了专用清洗节点。那种节点已经拿掉，启动时如果还看见它们，就换成代码节点。
只改这一条内置应用，不改别人画的流程。
"""

import json

from .app_schema import validate_draft
from .app_store import _insert
from .app_templates import template_draft
from .clean_flow import CLEAN_TEMPLATE, clean_flow
from .db import transaction
from .store import now

CLEAN_APP_ID = "clean-pdf"
REMOVED_NODE_TYPES = {"clean_split", "clean_submit", "clean_fetch", "parallel", "join"}


def seed_clean_app() -> None:
    with transaction() as connection:
        if connection.execute("SELECT 1 FROM apps WHERE id = ?", (CLEAN_APP_ID,)).fetchone():
            return
        _insert(
            connection,
            owner=None,
            app_id=CLEAN_APP_ID,
            name=CLEAN_TEMPLATE["name"],
            description=CLEAN_TEMPLATE["description"],
            app_type="chatflow",
            scene=CLEAN_TEMPLATE["scene"],
            icon=CLEAN_TEMPLATE["icon"],
            color=CLEAN_TEMPLATE["color"],
            status="published",
            draft=template_draft(CLEAN_TEMPLATE),
            builtin=True,
            template_key=CLEAN_TEMPLATE["key"],
        )


def _has_removed(flow: object) -> bool:
    if not isinstance(flow, dict):
        return False
    return any(isinstance(node, dict) and node.get("type") in REMOVED_NODE_TYPES for node in flow.get("nodes") or [])


def upgrade_clean_app() -> None:
    """把还在用旧节点的资料清洗换成代码节点。草稿和已发布版本都改，否则线上会按旧类型运行。"""
    with transaction() as connection:
        row = connection.execute(
            "SELECT draft_config, live_version_id FROM apps WHERE id = ?",
            (CLEAN_APP_ID,),
        ).fetchone()
        if row is None:
            return
        draft = json.loads(row["draft_config"])
        if _has_removed(draft.get("flow")):
            draft["flow"] = clean_flow()
            draft = validate_draft(draft)
            stamp = now()
            connection.execute(
                "UPDATE apps SET draft_config = ?, draft_saved_at = ?, updated_at = ? WHERE id = ?",
                (json.dumps(draft, ensure_ascii=False), stamp, stamp, CLEAN_APP_ID),
            )
        live_id = row["live_version_id"]
        if not live_id:
            return
        version = connection.execute("SELECT config FROM app_versions WHERE id = ?", (live_id,)).fetchone()
        if version is None:
            return
        live = json.loads(version["config"])
        if not _has_removed(live.get("flow")):
            return
        live["flow"] = clean_flow()
        live = validate_draft(live)
        connection.execute(
            "UPDATE app_versions SET config = ? WHERE id = ?",
            (json.dumps(live, ensure_ascii=False), live_id),
        )
