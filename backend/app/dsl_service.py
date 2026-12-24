"""原生应用 DSL 的校验、预检预览、差异对比、事务导入与导出服务。

严格复用现有的 app_schema、flow_schema、flow_service、flow_diff、app_store 与 access 权限校验：
- 导入默认新建未发布草稿；
- 更新必须显式指定 targetAppId 并核对原草稿指纹或保存时间，发生并发修改时拒绝覆盖；
- 所有数据库写入在单个事务内完成，失败不留残缺数据；
- 导入本身绝不执行流程、不启用触发器、不发布。
"""

from __future__ import annotations

import hashlib
import json
from typing import Any

from . import access, audit
from .app_schema import SCENES, validate_draft
from .app_store import CANVAS_TYPES, _insert, get_app, get_app_row
from .db import transaction
from .dsl_layout import auto_layout_flow
from .dsl_package import build_package_bytes, read_package_bytes
from .dsl_resources import (
    extract_resources_for_export,
    list_accessible_resources,
    resolve_resources,
    scan_sensitive_config,
)
from .dsl_schema import (
    NATIVE_DSL_VERSION,
    diag,
    dump_dsl_yaml,
    parse_dsl_yaml,
)
from .errors import AppError
from .flow_diff import diff_flows
from .flow_schema import sync_start_fields
from .flow_service import live_refs
from .flow_validate import validate_flow
from .store import list_knowledge_bases, list_models, new_id, now
from .store_tools import list_tools
from .auth import User


def draft_fingerprint(draft: dict[str, Any]) -> str:
    """计算草稿规范化后的 SHA-256 指纹，用于并发修改检测。"""
    canonical = json.dumps(validate_draft(draft), ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _diff_names() -> dict[str, dict[str, str]]:
    return {
        "kb": {item["id"]: item["name"] for item in list_knowledge_bases()},
        "model": {item["id"]: item["displayName"] for item in list_models()},
        "tool": {item["id"]: item["name"] for item in list_tools()},
    }


def _meta_diff(existing: dict[str, Any], incoming_meta: dict[str, Any]) -> list[dict[str, Any]]:
    labels = {
        "name": "应用名称",
        "description": "简介",
        "scene": "业务场景",
        "icon": "图标",
        "color": "主题色",
    }
    changes: list[dict[str, Any]] = []
    for key, label in labels.items():
        before = existing.get(key, "")
        after = incoming_meta.get(key, "")
        if before != after:
            b_show = SCENES.get(before, before) if key == "scene" else (before or "（空）")
            a_show = SCENES.get(after, after) if key == "scene" else (after or "（空）")
            changes.append(
                {
                    "path": f"app.{key}",
                    "label": label,
                    "before": str(b_show),
                    "after": str(a_show),
                    "kind": "changed",
                    "nodeId": None,
                }
            )
    return changes


def _validate_tests_against_flow(tests: list[dict[str, Any]], flow: dict[str, Any]) -> list[dict[str, Any]]:
    node_ids = {node["id"] for node in flow.get("nodes") or []}
    diags: list[dict[str, Any]] = []
    for idx, case in enumerate(tests):
        prefix = f"tests[{idx}]"
        for field_name in ("mustVisit", "forbidVisit", "expectedOrder"):
            for n_idx, nid in enumerate(case.get(field_name) or []):
                if nid not in node_ids:
                    diags.append(
                        diag(
                            f"测试用例「{case.get('name') or idx + 1}」的 {field_name} 引用了不存在的节点「{nid}」",
                            path=f"{prefix}.{field_name}[{n_idx}]",
                            node_id=nid,
                            code="test.unknown_node",
                            hint=f"当前流程图可用节点 ID：{', '.join(sorted(node_ids))}",
                        )
                    )
        for nid in (case.get("expectedBranches") or {}):
            if nid not in node_ids:
                diags.append(
                    diag(
                        f"测试用例「{case.get('name') or idx + 1}」的 expectedBranches 引用了不存在的节点「{nid}」",
                        path=f"{prefix}.expectedBranches.{nid}",
                        node_id=nid,
                        code="test.unknown_node",
                        hint=f"当前流程图可用节点 ID：{', '.join(sorted(node_ids))}",
                    )
                )
        for a_idx, assertion in enumerate(case.get("assertions") or []):
            a_nid = assertion.get("nodeId")
            if a_nid and a_nid not in node_ids:
                diags.append(
                    diag(
                        f"测试用例「{case.get('name') or idx + 1}」的断言引用了不存在的节点「{a_nid}」",
                        path=f"{prefix}.assertions[{a_idx}].nodeId",
                        node_id=a_nid,
                        code="test.unknown_node",
                        hint=f"当前流程图可用节点 ID：{', '.join(sorted(node_ids))}",
                    )
                )
    return diags


def _flow_issue_hint(message: str) -> str:
    if "变量" in message:
        return "检查 {{节点名称.字段}} 写法，确保引用节点位于当前节点上游且字段名与节点输出一致"
    if "出口" in message or "连线" in message:
        return "使用 `./zhishu-app nodes --type <节点类型>` 核对合法出口（sourceHandle）与连线终点"
    if "模型" in message or "知识库" in message or "工具" in message or "子应用" in message:
        return "使用 `./zhishu-app resources` 查询可用资源并在 resources 中声明别名或通过 --binding 绑定"
    if "入口" in message or "结束" in message:
        return "确认流程包含合法入口节点（start / trigger_schedule / trigger_webhook）且每条路径可达结束/转人工节点"
    return "根据节点配置要求修正对应字段后重新执行校验"


def evaluate_dsl(
    *,
    yaml_text: str | None,
    package_bytes: bytes | None,
    user: User,
    target_app_id: str | None = None,
    bindings: dict[str, Any] | None = None,
    apply_auto_layout: bool = True,
) -> dict[str, Any]:
    """统一校验管线：支持单文件 YAML 或 ZIP 应用包。"""
    source_kind = "zip" if package_bytes is not None else "yaml"
    assets: dict[str, bytes] = {}

    if package_bytes is not None:
        extracted_yaml, assets, pkg_diags = read_package_bytes(package_bytes)
        if pkg_diags:
            return {
                "ok": False,
                "sourceKind": source_kind,
                "diagnostics": pkg_diags,
                "bindings": [],
                "layout": {"applied": False, "laidOutNodeIds": [], "preservedNodeIds": []},
                "app": None,
                "document": None,
                "resolvedDraft": None,
                "assets": [],
            }
        yaml_text = extracted_yaml

    document, missing_positions, parse_diags = parse_dsl_yaml(yaml_text or "")
    if parse_diags:
        return {
            "ok": False,
            "sourceKind": source_kind,
            "diagnostics": parse_diags,
            "bindings": [],
            "layout": {"applied": False, "laidOutNodeIds": [], "preservedNodeIds": []},
            "app": None,
            "document": None,
            "resolvedDraft": None,
            "assets": sorted(assets),
        }

    diagnostics: list[dict[str, Any]] = []
    # 1. 敏感明文凭据扫描
    diagnostics.extend(scan_sensitive_config(document["draft"]))

    # 2. 按当前用户权限解析资源别名
    resolved_draft, binding_rows, res_diags = resolve_resources(document, user, bindings)
    diagnostics.extend(res_diags)

    # 3. 自动排版（仅对省略坐标或全部重叠在原点的节点）
    all_node_ids = [node["id"] for node in resolved_draft["flow"]["nodes"]]
    if apply_auto_layout:
        laid_flow, applied, laid_out_ids = auto_layout_flow(resolved_draft["flow"], missing_positions)
        resolved_draft["flow"] = laid_flow
    else:
        applied, laid_out_ids = False, []
    preserved_ids = [nid for nid in all_node_ids if nid not in set(laid_out_ids)]
    resolved_draft = sync_start_fields(validate_draft(resolved_draft))

    # 4. 校验应用类型与入口节点匹配（chatflow 必须包含 start 入口）
    app_type = document["app"]["type"]
    flow = resolved_draft["flow"]
    if app_type == "chatflow" and not any(node["type"] == "start" for node in flow["nodes"]):
        diagnostics.append(
            diag(
                "Chatflow 应用必须包含一个「用户输入（start）」入口节点",
                path="draft.flow.nodes",
                code="flow.missing_start",
                hint="请添加一个 type: start 的入口节点，或将 app.type 改为 workflow",
            )
        )

    # 5. 复用 flow_validate + flow_service.live_refs 做结构、出口、变量、可达性与循环检查
    #    已经在资源解析阶段报错的未解析资源，避免在同一节点重复报「已被删除」噪音
    unresolved_nodes = {item["nodeId"] for item in res_diags if item.get("nodeId")}
    flow_issues = validate_flow(flow, live_refs(target_app_id))
    for issue in flow_issues:
        msg = issue["message"]
        if issue.get("nodeId") in unresolved_nodes and ("已被删除" in msg or "尚未发布或不存在" in msg):
            continue
        diagnostics.append(
            diag(
                msg,
                level=issue["level"],
                path="draft.flow",
                node_id=issue.get("nodeId"),
                edge_id=issue.get("edgeId"),
                code="flow.validate",
                hint=_flow_issue_hint(msg),
            )
        )

    # 6. 校验内嵌业务测试用例引用的节点 ID 是否合法
    diagnostics.extend(_validate_tests_against_flow(document.get("tests") or [], flow))

    has_error = any(item["level"] == "error" for item in diagnostics)
    app_meta = document["app"]
    summary = {
        **app_meta,
        "nodeCount": len(flow["nodes"]),
        "edgeCount": len(flow["edges"]),
        "variableCount": len((flow.get("settings") or {}).get("variables") or []),
        "testCount": len(document.get("tests") or []),
        "assetCount": len(assets) if source_kind == "zip" else len(document.get("assets") or []),
    }
    return {
        "ok": not has_error,
        "sourceKind": source_kind,
        "diagnostics": diagnostics,
        "bindings": binding_rows,
        "layout": {
            "applied": applied,
            "laidOutNodeIds": laid_out_ids,
            "preservedNodeIds": preserved_ids,
        },
        "app": summary,
        "document": document,
        "resolvedDraft": resolved_draft,
        "candidateFingerprint": draft_fingerprint(resolved_draft),
        "assets": sorted(assets),
    }


def preview_import(
    *,
    yaml_text: str | None,
    package_bytes: bytes | None,
    user: User,
    target_app_id: str | None = None,
    expected_fingerprint: str | None = None,
    expected_saved_at: str | None = None,
    bindings: dict[str, Any] | None = None,
    apply_auto_layout: bool = True,
) -> dict[str, Any]:
    """导入前预检：输出应用摘要、资源绑定、布局预览、冲突检查与变更差异。"""
    result = evaluate_dsl(
        yaml_text=yaml_text,
        package_bytes=package_bytes,
        user=user,
        target_app_id=target_app_id,
        bindings=bindings,
        apply_auto_layout=apply_auto_layout,
    )
    diagnostics = list(result["diagnostics"])
    mode = "update" if target_app_id else "create"
    diff_items: list[dict[str, Any]] = []
    target_info: dict[str, Any] | None = None
    conflict = False

    if target_app_id:
        row = get_app_row(target_app_id)
        if row is None:
            raise AppError("目标应用不存在", 404)
        access.ensure_can_edit_app(user, row)
        existing = get_app(target_app_id)
        assert existing is not None
        current_fp = draft_fingerprint(existing["draft"])
        current_saved_at = existing["draftSavedAt"]
        target_info = {
            "id": existing["id"],
            "name": existing["name"],
            "type": existing["type"],
            "status": existing["status"],
            "draftSavedAt": current_saved_at,
            "draftFingerprint": current_fp,
            "liveVersion": existing.get("liveVersion"),
        }
        if existing["type"] not in CANVAS_TYPES:
            diagnostics.append(
                diag(
                    f"目标应用「{existing['name']}」类型为 {existing['type']}，仅支持导入更新 Chatflow 或 Workflow 应用",
                    path="app.type",
                    code="target.unsupported_type",
                )
            )
        elif result["app"] and existing["type"] != result["app"]["type"]:
            diagnostics.append(
                diag(
                    f"目标应用类型为 {existing['type']}，与导入文件的类型 {result['app']['type']} 不一致，禁止跨类型覆盖",
                    path="app.type",
                    code="target.type_mismatch",
                    hint="请新建草稿导入，或选择同类型的目标应用",
                )
            )

        if expected_fingerprint and expected_fingerprint.strip() != current_fp:
            conflict = True
            diagnostics.append(
                diag(
                    "目标应用草稿已被其他人或会话修改（内容指纹不一致），已拒绝覆盖",
                    path="expectedFingerprint",
                    code="concurrency.conflict",
                    hint=f"请先重新导出或预览核对最新变更，最新指纹为 {current_fp}",
                )
            )
        if expected_saved_at and expected_saved_at.strip() != (current_saved_at or ""):
            conflict = True
            diagnostics.append(
                diag(
                    "目标应用草稿保存时间已变化（存在并发修改），已拒绝覆盖",
                    path="expectedSavedAt",
                    code="concurrency.conflict",
                    hint=f"请刷新目标应用草稿后重新确认，最新保存时间为 {current_saved_at}",
                )
            )

        if result["resolvedDraft"] is not None and result["app"] is not None:
            diff_items.extend(_meta_diff(existing, result["app"]))
            diff_items.extend(diff_flows(existing["draft"].get("flow"), result["resolvedDraft"].get("flow"), _diff_names()))

    has_error = any(item["level"] == "error" for item in diagnostics)
    return {
        "ok": not has_error,
        "mode": mode,
        "conflict": conflict,
        "sourceKind": result["sourceKind"],
        "app": result["app"],
        "target": target_info,
        "bindings": result["bindings"],
        "layout": result["layout"],
        "diff": diff_items,
        "diagnostics": diagnostics,
        "candidateFingerprint": result.get("candidateFingerprint"),
        "assets": result.get("assets", []),
        "accessibleResources": list_accessible_resources(user),
    }


def commit_import(
    *,
    yaml_text: str | None,
    package_bytes: bytes | None,
    user: User,
    target_app_id: str | None = None,
    expected_fingerprint: str | None = None,
    expected_saved_at: str | None = None,
    bindings: dict[str, Any] | None = None,
    apply_auto_layout: bool = True,
) -> dict[str, Any]:
    """执行受事务保护的导入：新建未发布草稿，或带并发校验更新指定目标草稿。"""
    if target_app_id and not (expected_fingerprint or expected_saved_at):
        raise AppError("更新已有应用时必须提供 expectedFingerprint 或 expectedSavedAt，防止覆盖并发修改", 409)

    evaluated = evaluate_dsl(
        yaml_text=yaml_text,
        package_bytes=package_bytes,
        user=user,
        target_app_id=target_app_id,
        bindings=bindings,
        apply_auto_layout=apply_auto_layout,
    )
    preview = preview_import(
        yaml_text=yaml_text,
        package_bytes=package_bytes,
        user=user,
        target_app_id=target_app_id,
        expected_fingerprint=expected_fingerprint,
        expected_saved_at=expected_saved_at,
        bindings=bindings,
        apply_auto_layout=apply_auto_layout,
    )
    if preview["conflict"]:
        return {
            "ok": False,
            "statusCode": 409,
            "mode": preview["mode"],
            "conflict": True,
            "diagnostics": preview["diagnostics"],
            "bindings": preview["bindings"],
            "target": preview["target"],
        }
    if not preview["ok"] or evaluated["resolvedDraft"] is None or evaluated["document"] is None:
        return {
            "ok": False,
            "statusCode": 422,
            "mode": preview["mode"],
            "conflict": False,
            "diagnostics": preview["diagnostics"],
            "bindings": preview["bindings"],
            "target": preview["target"],
        }

    meta = evaluated["document"]["app"]
    resolved_draft = evaluated["resolvedDraft"]

    if not target_app_id:
        # 新建未发布草稿：整个写入在单一 SQLite 事务内完成，不发布、不执行、不启用触发器
        with transaction() as connection:
            app_id = new_id()
            _insert(
                connection,
                owner=user,
                app_id=app_id,
                name=meta["name"],
                description=meta["description"],
                app_type=meta["type"],
                scene=meta["scene"],
                icon=meta["icon"],
                color=meta["color"],
                status="draft",
                draft=resolved_draft,
                builtin=False,
                template_key=None,
            )
        created = get_app(app_id)
        assert created is not None
        audit.record(user, "导入新建应用", "app", created["id"], created["name"], f"来源：{preview['sourceKind']}")
        return {
            "ok": True,
            "statusCode": 200,
            "mode": "create",
            "app": created,
            "draftFingerprint": draft_fingerprint(created["draft"]),
            "draftSavedAt": created["draftSavedAt"],
            "bindings": preview["bindings"],
            "layout": preview["layout"],
            "diff": [],
            "diagnostics": preview["diagnostics"],
        }

    # 更新已有应用：事务内复核指纹和保存时间，杜绝并发覆盖或半写入
    timestamp = now()
    encoded_draft = json.dumps(validate_draft(resolved_draft), ensure_ascii=False)
    with transaction() as connection:
        row = connection.execute("SELECT * FROM apps WHERE id = ?", (target_app_id,)).fetchone()
        if row is None:
            raise AppError("目标应用不存在", 404)
        access.ensure_can_edit_app(user, row)
        live_fp = draft_fingerprint(json.loads(row["draft_config"]))
        live_saved = row["draft_saved_at"] or ""
        if (expected_fingerprint and expected_fingerprint.strip() != live_fp) or (
            expected_saved_at and expected_saved_at.strip() != live_saved
        ):
            return {
                "ok": False,
                "statusCode": 409,
                "mode": "update",
                "conflict": True,
                "diagnostics": [
                    diag(
                        "提交时检测到目标草稿发生并发修改，已中止写入并保留原草稿",
                        code="concurrency.conflict",
                        hint=f"最新指纹：{live_fp}，最新保存时间：{live_saved}",
                    )
                ],
                "bindings": preview["bindings"],
                "target": {"id": target_app_id, "draftFingerprint": live_fp, "draftSavedAt": live_saved},
            }
        connection.execute(
            """
            UPDATE apps
            SET name = ?, description = ?, scene = ?, icon = ?, color = ?,
                draft_config = ?, draft_saved_at = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                meta["name"],
                meta["description"],
                meta["scene"],
                meta["icon"],
                meta["color"],
                encoded_draft,
                timestamp,
                timestamp,
                target_app_id,
            ),
        )

    updated = get_app(target_app_id)
    assert updated is not None
    audit.record(user, "导入更新草稿", "app", updated["id"], updated["name"], f"来源：{preview['sourceKind']}，变更 {len(preview['diff'])} 项")
    return {
        "ok": True,
        "statusCode": 200,
        "mode": "update",
        "app": updated,
        "draftFingerprint": draft_fingerprint(updated["draft"]),
        "draftSavedAt": updated["draftSavedAt"],
        "bindings": preview["bindings"],
        "layout": preview["layout"],
        "diff": preview["diff"],
        "diagnostics": preview["diagnostics"],
    }


def export_app_dsl(app_id: str, user: User, *, export_format: str = "yaml") -> tuple[bytes, str, str]:
    """导出指定 Chatflow / Workflow 应用为 app.yaml 或 ZIP 应用包。

    返回 (文件内容字节, media_type, 下载文件名)。不导出密钥、运行记录或知识库原文。
    """
    row = get_app_row(app_id)
    if row is None:
        raise AppError("应用不存在", 404)
    access.ensure_can_edit_app(user, row)
    app = get_app(app_id)
    assert app is not None
    if app["type"] not in CANVAS_TYPES:
        raise AppError("仅支持导出 Chatflow 或 Workflow 应用", 400)
    if export_format not in ("yaml", "zip"):
        raise AppError("导出格式仅支持 yaml 或 zip", 400)

    # 导出前扫描明文凭据，防止意外泄露密钥
    sensitive = scan_sensitive_config(app["draft"])
    if sensitive:
        raise AppError(f"导出已拦截：{sensitive[0]['message']}（{sensitive[0]['path']}）", 422)

    exported_draft, resources = extract_resources_for_export(app["draft"])
    document: dict[str, Any] = {
        "formatVersion": NATIVE_DSL_VERSION,
        "app": {
            "name": app["name"],
            "type": app["type"],
            "description": app["description"],
            "scene": app["scene"],
            "icon": app["icon"],
            "color": app["color"],
        },
        "resources": resources,
        "draft": exported_draft,
    }
    yaml_text = dump_dsl_yaml(document)
    safe_base = "".join(ch if ch.isalnum() or ch in ("-", "_", "\u4e00-\u9fff") else "_" for ch in app["name"]).strip("_") or app["id"]
    audit.record(user, "导出应用", "app", app["id"], app["name"], f"格式：{export_format}")
    if export_format == "yaml":
        return yaml_text.encode("utf-8"), "application/x-yaml; charset=utf-8", f"{safe_base}.app.yaml"
    return build_package_bytes(yaml_text), "application/zip", f"{safe_base}.zhishu-app.zip"
