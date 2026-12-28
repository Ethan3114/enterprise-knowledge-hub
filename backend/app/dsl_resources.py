"""原生应用 DSL 资源目录、权限感知解析、敏感配置扫描与导出别名化。

核心规则：
1. 模型、知识库、工具、子应用统一通过资源别名（@alias）引用；
2. 导入预览与提交时严格按当前登录用户权限解析到目标环境真实 ID；
3. 缺失、重名、类型不符、无权访问均给出明确诊断与候选列表，绝不静默误绑定；
4. 密钥始终留在中台密钥库，扫描 HTTP 请求头及变量默认值中的明文凭据。
"""

from __future__ import annotations

import copy
import re
from typing import Any

from . import access
from .app_store import get_app_row, list_apps
from .app_versions import live_config
from .auth import User
from .dsl_schema import diag
from .store import get_knowledge_base_row, get_model_bundle, list_knowledge_bases, list_models
from .store_tools import get_tool_row, list_tools

# 常见明文密钥/凭据特征（忽略 {{...}} 变量引用）
_SECRET_VALUE_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("Bearer 令牌", re.compile(r"(?i)\bbearer\s+(?!\{\{)[A-Za-z0-9._\-]{8,}")),
    ("Basic 凭据", re.compile(r"(?i)\bbasic\s+(?!\{\{)[A-Za-z0-9+/=]{8,}")),
    ("API Key 头部", re.compile(r"(?im)^\s*(?:authorization|x-api-key|api-key|x-auth-token|x-access-token)\s*:\s*(?!\s*\{\{)\S{6,}")),
    ("疑似 OpenAI/DeepSeek 密钥", re.compile(r"\bsk-[A-Za-z0-9_\-]{12,}\b")),
    ("疑似云访问密钥", re.compile(r"\b(?:AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|zs-app-[A-Za-z0-9_\-]{8,})\b")),
    ("疑似内联凭据赋值", re.compile(r"(?i)\b(?:api[_-]?key|access[_-]?token|secret[_-]?key|password|passwd|private[_-]?key)\b\s*[:=]\s*['\"]?(?!\{\{)[A-Za-z0-9._\-/+]{6,}")),
]
_SENSITIVE_VAR_NAME_RE = re.compile(r"(?i)(?:secret|token|apikey|api_key|password|passwd|credential|密钥|口令|密码)")


def _slug(text: str, fallback: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_.-]+", "_", (text or "").strip()).strip("_.-")
    return (cleaned[:40] or fallback).lower()


def _unique_alias(base: str, used: set[str]) -> str:
    candidate = base
    idx = 2
    while candidate in used:
        candidate = f"{base}_{idx}"
        idx += 1
    used.add(candidate)
    return candidate


def list_accessible_resources(user: User) -> dict[str, list[dict[str, Any]]]:
    """按当前用户权限列出可用模型、知识库、工具和已发布子应用（不返回任何密钥）。"""
    models = [
        {
            "id": item["id"],
            "name": item["displayName"],
            "modelId": item["modelId"],
            "capability": item["capability"],
            "isDefault": item["isDefault"],
            "supportsTools": item["supportsTools"],
            "supportsVision": item["supportsVision"],
        }
        for item in list_models()
        if item["capability"] == "llm"
    ]

    kb_perms = access.kb_perm_map(user)
    knowledge_bases = [
        {
            "id": kb["id"],
            "name": kb["name"],
            "type": kb.get("type", "general"),
            "status": kb.get("status", ""),
            "perm": kb_perms[kb["id"]],
        }
        for kb in list_knowledge_bases()
        if kb["id"] in kb_perms
    ]

    tools = [
        {
            "id": item["id"],
            "key": item["key"],
            "name": item["name"],
            "kind": item["kind"],
            "enabled": bool(item.get("enabled", True)),
            "description": item.get("description", ""),
        }
        for item in list_tools()
        if item.get("enabled", True)
    ]

    subapps = [
        {
            "id": app["id"],
            "name": app["name"],
            "type": app["type"],
            "status": app["status"],
            "liveVersion": app.get("liveVersion"),
        }
        for app in list_apps(status="published", viewer=user)
        if live_config(app["id"]) is not None
    ]

    return {
        "models": models,
        "knowledgeBases": knowledge_bases,
        "tools": tools,
        "subapps": subapps,
    }


def _strip_at(ref: str) -> str:
    return ref[1:] if ref.startswith("@") else ref


def _normalize_bindings(raw_bindings: dict[str, Any] | None) -> dict[str, dict[str, str]]:
    result: dict[str, dict[str, str]] = {"models": {}, "knowledgeBases": {}, "tools": {}, "subapps": {}}
    if not isinstance(raw_bindings, dict):
        return result
    for section in result:
        mapping = raw_bindings.get(section)
        if isinstance(mapping, dict):
            for key, value in mapping.items():
                if isinstance(key, str) and isinstance(value, str) and value.strip():
                    result[section][_strip_at(key.strip())] = value.strip()
    return result


def _collect_draft_refs(draft: dict[str, Any]) -> list[dict[str, Any]]:
    """收集 draft 中所有模型、知识库、工具、子应用引用点。"""
    refs: list[dict[str, Any]] = []
    app_model = (draft.get("model") or {}).get("modelConfigId")
    if app_model:
        refs.append({"kind": "models", "ref": str(app_model), "path": "draft.model.modelConfigId", "nodeId": None})
    for idx, kb_id in enumerate(draft.get("knowledgeBaseIds") or []):
        if kb_id:
            refs.append({"kind": "knowledgeBases", "ref": str(kb_id), "path": f"draft.knowledgeBaseIds[{idx}]", "nodeId": None})
    for idx, item in enumerate((draft.get("agent") or {}).get("tools") or []):
        if item.get("toolId"):
            refs.append({"kind": "tools", "ref": str(item["toolId"]), "path": f"draft.agent.tools[{idx}].toolId", "nodeId": None})

    flow = draft.get("flow") or {}
    for idx, var in enumerate((flow.get("settings") or {}).get("variables") or []):
        if var.get("valueType") == "llm" and str(var.get("defaultValue") or "").strip():
            refs.append({
                "kind": "models",
                "ref": str(var["defaultValue"]).strip(),
                "path": f"draft.flow.settings.variables[{idx}].defaultValue",
                "nodeId": None,
            })

    for idx, node in enumerate(flow.get("nodes") or []):
        nid = node.get("id")
        ntype = node.get("type")
        cfg = node.get("config") or {}
        if ntype in ("llm", "agent", "classify", "extract", "rewrite"):
            model_id = cfg.get("modelConfigId")
            if model_id:
                refs.append({
                    "kind": "models",
                    "ref": str(model_id),
                    "path": f"draft.flow.nodes[{idx}].config.modelConfigId",
                    "nodeId": nid,
                })
        if ntype == "knowledge":
            for k_idx, kb_id in enumerate(cfg.get("knowledgeBaseIds") or []):
                if kb_id:
                    refs.append({
                        "kind": "knowledgeBases",
                        "ref": str(kb_id),
                        "path": f"draft.flow.nodes[{idx}].config.knowledgeBaseIds[{k_idx}]",
                        "nodeId": nid,
                    })
        if ntype == "tool" and cfg.get("toolId"):
            refs.append({
                "kind": "tools",
                "ref": str(cfg["toolId"]),
                "path": f"draft.flow.nodes[{idx}].config.toolId",
                "nodeId": nid,
            })
        if ntype == "agent":
            for t_idx, tool_id in enumerate(cfg.get("toolIds") or []):
                if tool_id:
                    refs.append({
                        "kind": "tools",
                        "ref": str(tool_id),
                        "path": f"draft.flow.nodes[{idx}].config.toolIds[{t_idx}]",
                        "nodeId": nid,
                    })
        if ntype == "subapp" and cfg.get("appId"):
            refs.append({
                "kind": "subapps",
                "ref": str(cfg["appId"]),
                "path": f"draft.flow.nodes[{idx}].config.appId",
                "nodeId": nid,
            })
    return refs


def _resolve_single(
    kind: str,
    raw_ref: str,
    manifest: dict[str, Any],
    accessible: dict[str, list[dict[str, Any]]],
    bindings: dict[str, dict[str, str]],
    user: User,
    path: str,
    node_id: str | None,
) -> tuple[str | None, dict[str, Any], dict[str, Any] | None]:
    """解析单个资源引用。返回 (real_id 或 None, 绑定摘要项, 错误诊断或 None)。"""
    is_alias = raw_ref.startswith("@")
    alias_key = _strip_at(raw_ref)
    section_manifest = manifest.get(kind) or {}
    decl = section_manifest.get(alias_key) or section_manifest.get(raw_ref) or {}
    avail = accessible[kind]
    by_id = {item["id"]: item for item in avail}
    kind_labels = {
        "models": "对话模型",
        "knowledgeBases": "知识库",
        "tools": "工具",
        "subapps": "已发布子应用",
    }
    kind_label = kind_labels[kind]

    def _check_target_id(target_id: str, source: str) -> tuple[str | None, dict[str, Any] | None]:
        if target_id in by_id:
            return target_id, None
        # 目标 ID 不在当前用户的可用集合里：进一步区分「无权访问 / 类型不符 / 不存在」
        if kind == "models":
            bundle = get_model_bundle(target_id)
            if bundle is not None:
                cap = bundle[1]["capability"]
                return None, diag(
                    f"{kind_label}「{raw_ref}」绑定的模型能力类型为「{cap}」，不是对话模型（llm）",
                    path=path,
                    node_id=node_id,
                    code="resource.type_mismatch",
                    hint="请绑定 capability 为 llm 的对话模型，可运行 `./zhishu-app resources` 查看可用模型",
                    extra={"resourceKind": kind, "alias": raw_ref, "candidates": avail[:10]},
                )
        elif kind == "knowledgeBases":
            row = get_knowledge_base_row(target_id)
            if row is not None:
                return None, diag(
                    f"当前账号无权访问{kind_label}「{row['name']}」（{target_id}）",
                    path=path,
                    node_id=node_id,
                    code="resource.forbidden",
                    hint="请向知识库管理员申请权限，或显式绑定到当前账号有权访问的知识库",
                    extra={"resourceKind": kind, "alias": raw_ref, "candidates": avail[:10]},
                )
        elif kind == "tools":
            row = get_tool_row(target_id)
            if row is not None and not row["enabled"]:
                return None, diag(
                    f"工具「{row['name']}」（{target_id}）已停用，无法绑定",
                    path=path,
                    node_id=node_id,
                    code="resource.disabled",
                    hint="请启用该工具或绑定其他可用工具",
                    extra={"resourceKind": kind, "alias": raw_ref, "candidates": avail[:10]},
                )
        elif kind == "subapps":
            row = get_app_row(target_id)
            if row is not None:
                if row["status"] != "published" or live_config(target_id) is None:
                    return None, diag(
                        f"子应用「{row['name']}」（{target_id}）尚未发布，只能绑定已发布应用",
                        path=path,
                        node_id=node_id,
                        code="resource.type_mismatch",
                        hint="请先发布目标子应用，或绑定其他已发布应用",
                        extra={"resourceKind": kind, "alias": raw_ref, "candidates": avail[:10]},
                    )
                if not access.can_use_app(user, row):
                    return None, diag(
                        f"当前账号无权使用子应用「{row['name']}」（{target_id}）",
                        path=path,
                        node_id=node_id,
                        code="resource.forbidden",
                        hint="请调整子应用可见范围或绑定其他有权限的已发布应用",
                        extra={"resourceKind": kind, "alias": raw_ref, "candidates": avail[:10]},
                    )
        return None, diag(
            f"未找到{kind_label}「{raw_ref}」（{source} ID={target_id} 不存在）",
            path=path,
            node_id=node_id,
            code="resource.missing",
            hint=f"请通过 --binding {kind}.{alias_key}=<真实ID> 指定目标环境的{kind_label}",
            extra={"resourceKind": kind, "alias": raw_ref, "candidates": avail[:10]},
        )

    # 1. 优先使用显式绑定
    explicit_id = bindings[kind].get(alias_key) or bindings[kind].get(raw_ref)
    if explicit_id:
        real_id, err = _check_target_id(explicit_id, "显式绑定")
        summary = {
            "kind": kind,
            "ref": raw_ref,
            "alias": alias_key,
            "status": "bound" if real_id else "unresolved",
            "resolvedId": real_id,
            "resolvedName": by_id[real_id]["name"] if real_id else None,
            "source": "explicit_binding",
            "path": path,
            "nodeId": node_id,
            "candidates": [] if real_id else avail[:10],
        }
        return real_id, summary, err

    # 2. 若直接写了真实 ID（非 @alias 且不在 manifest 里），直接按真实 ID 校验权限与类型
    if not is_alias and alias_key not in section_manifest:
        real_id, err = _check_target_id(raw_ref, "直接引用")
        summary = {
            "kind": kind,
            "ref": raw_ref,
            "alias": alias_key,
            "status": "bound" if real_id else "unresolved",
            "resolvedId": real_id,
            "resolvedName": by_id[real_id]["name"] if real_id else None,
            "source": "direct_id",
            "path": path,
            "nodeId": node_id,
            "candidates": [] if real_id else avail[:10],
        }
        return real_id, summary, err

    # 3. 按 resources 声明的 id / key / name 在可用资源里解析
    decl_id = str(decl.get("id") or "").strip()
    if decl_id:
        if decl_id in by_id:
            return (
                decl_id,
                {
                    "kind": kind,
                    "ref": raw_ref,
                    "alias": alias_key,
                    "status": "bound",
                    "resolvedId": decl_id,
                    "resolvedName": by_id[decl_id]["name"],
                    "source": "manifest_id",
                    "path": path,
                    "nodeId": node_id,
                    "candidates": [],
                },
                None,
            )
        # 如果该 ID 存在于库中但无权访问或类型不符，立刻报错，不得静默改绑
        _, err = _check_target_id(decl_id, "清单声明")
        if err and err["code"] in ("resource.forbidden", "resource.type_mismatch", "resource.disabled"):
            return (
                None,
                {
                    "kind": kind,
                    "ref": raw_ref,
                    "alias": alias_key,
                    "status": "unresolved",
                    "resolvedId": None,
                    "resolvedName": None,
                    "source": "manifest_id",
                    "path": path,
                    "nodeId": node_id,
                    "candidates": avail[:10],
                },
                err,
            )

    # 按工具 key 匹配（工具 key 全库唯一）
    decl_key = str(decl.get("key") or "").strip()
    if kind == "tools" and (decl_key or alias_key):
        lookup_key = decl_key or alias_key
        key_hits = [item for item in avail if item.get("key") == lookup_key]
        if len(key_hits) == 1:
            hit = key_hits[0]
            return (
                hit["id"],
                {
                    "kind": kind,
                    "ref": raw_ref,
                    "alias": alias_key,
                    "status": "bound",
                    "resolvedId": hit["id"],
                    "resolvedName": hit["name"],
                    "source": "tool_key",
                    "path": path,
                    "nodeId": node_id,
                    "candidates": [],
                },
                None,
            )

    # 按名称匹配（包含 modelId / displayName）
    lookup_name = str(decl.get("name") or "").strip() or alias_key
    if kind == "models":
        matches = [item for item in avail if item["name"] == lookup_name or item.get("modelId") == lookup_name]
        # 检查是否命中了非 llm 能力的同名模型
        if not matches:
            wrong_cap = [
                m for m in list_models()
                if m["capability"] != "llm" and (m["displayName"] == lookup_name or m["modelId"] == lookup_name)
            ]
            if wrong_cap:
                return (
                    None,
                    {
                        "kind": kind,
                        "ref": raw_ref,
                        "alias": alias_key,
                        "status": "unresolved",
                        "resolvedId": None,
                        "resolvedName": None,
                        "source": "name_lookup",
                        "path": path,
                        "nodeId": node_id,
                        "candidates": avail[:10],
                    },
                    diag(
                        f"模型别名「{raw_ref}」匹配的「{wrong_cap[0]['displayName']}」能力为 {wrong_cap[0]['capability']}，不是对话模型（llm）",
                        path=path,
                        node_id=node_id,
                        code="resource.type_mismatch",
                        hint="请绑定 capability 为 llm 的对话模型",
                        extra={"resourceKind": kind, "alias": raw_ref, "candidates": avail[:10]},
                    ),
                )
    else:
        matches = [item for item in avail if item["name"] == lookup_name]

    if len(matches) == 1:
        hit = matches[0]
        return (
            hit["id"],
            {
                "kind": kind,
                "ref": raw_ref,
                "alias": alias_key,
                "status": "bound",
                "resolvedId": hit["id"],
                "resolvedName": hit["name"],
                "source": "name_match",
                "path": path,
                "nodeId": node_id,
                "candidates": [],
            },
            None,
        )
    if len(matches) > 1:
        return (
            None,
            {
                "kind": kind,
                "ref": raw_ref,
                "alias": alias_key,
                "status": "ambiguous",
                "resolvedId": None,
                "resolvedName": None,
                "source": "name_match",
                "path": path,
                "nodeId": node_id,
                "candidates": matches,
            },
            diag(
                f"{kind_label}「{raw_ref}」（名称「{lookup_name}」）在目标环境中存在 {len(matches)} 个重名项，无法自动决定",
                path=path,
                node_id=node_id,
                code="resource.ambiguous",
                hint=f"请显式绑定 --binding {kind}.{alias_key}=<目标ID>，候选：{'、'.join(m['id'] for m in matches)}",
                extra={"resourceKind": kind, "alias": raw_ref, "candidates": matches},
            ),
        )

    # 进一步检查是否「存在但无权限 / 未发布」
    if kind == "knowledgeBases":
        hidden_kbs = [kb for kb in list_knowledge_bases() if kb["name"] == lookup_name]
        if hidden_kbs:
            return (
                None,
                {
                    "kind": kind,
                    "ref": raw_ref,
                    "alias": alias_key,
                    "status": "forbidden",
                    "resolvedId": None,
                    "resolvedName": None,
                    "source": "permission_check",
                    "path": path,
                    "nodeId": node_id,
                    "candidates": avail[:10],
                },
                diag(
                    f"知识库「{lookup_name}」存在，但当前账号没有访问权限",
                    path=path,
                    node_id=node_id,
                    code="resource.forbidden",
                    hint="请联系知识库管理员授权，或改绑到当前账号可访问的知识库",
                    extra={"resourceKind": kind, "alias": raw_ref, "candidates": avail[:10]},
                ),
            )
    elif kind == "subapps":
        all_apps = list_apps(viewer=None)
        named_apps = [a for a in all_apps if a["name"] == lookup_name]
        if named_apps:
            app_hit = named_apps[0]
            if app_hit["status"] != "published" or live_config(app_hit["id"]) is None:
                return (
                    None,
                    {
                        "kind": kind,
                        "ref": raw_ref,
                        "alias": alias_key,
                        "status": "unresolved",
                        "resolvedId": None,
                        "resolvedName": None,
                        "source": "status_check",
                        "path": path,
                        "nodeId": node_id,
                        "candidates": avail[:10],
                    },
                    diag(
                        f"子应用「{lookup_name}」尚未发布，无法作为子应用绑定",
                        path=path,
                        node_id=node_id,
                        code="resource.type_mismatch",
                        hint="请先发布目标子应用，或绑定其他已发布应用",
                        extra={"resourceKind": kind, "alias": raw_ref, "candidates": avail[:10]},
                    ),
                )
            return (
                None,
                {
                    "kind": kind,
                    "ref": raw_ref,
                    "alias": alias_key,
                    "status": "forbidden",
                    "resolvedId": None,
                    "resolvedName": None,
                    "source": "permission_check",
                    "path": path,
                    "nodeId": node_id,
                    "candidates": avail[:10],
                },
                diag(
                    f"子应用「{lookup_name}」存在且已发布，但当前账号不在可见范围内",
                    path=path,
                    node_id=node_id,
                    code="resource.forbidden",
                    hint="请调整子应用可见范围或改绑其他已发布应用",
                    extra={"resourceKind": kind, "alias": raw_ref, "candidates": avail[:10]},
                ),
            )

    return (
        None,
        {
            "kind": kind,
            "ref": raw_ref,
            "alias": alias_key,
            "status": "missing",
            "resolvedId": None,
            "resolvedName": None,
            "source": "not_found",
            "path": path,
            "nodeId": node_id,
            "candidates": avail[:10],
        },
        diag(
            f"目标环境中找不到{kind_label}「{raw_ref}」（查找名：{lookup_name}）",
            path=path,
            node_id=node_id,
            code="resource.missing",
            hint=f"请先创建对应{kind_label}，或通过 --binding {kind}.{alias_key}=<目标ID> 显式绑定",
            extra={"resourceKind": kind, "alias": raw_ref, "candidates": avail[:10]},
        ),
    )


def resolve_resources(
    document: dict[str, Any],
    user: User,
    raw_bindings: dict[str, Any] | None = None,
) -> tuple[dict[str, Any], list[dict[str, Any]], list[dict[str, Any]]]:
    """把 draft 中的资源别名按当前用户权限解析为目标环境真实 ID。

    返回 (替换真实 ID 后的 draft 副本, 资源绑定清单, 诊断列表)。
    """
    draft = copy.deepcopy(document["draft"])
    manifest = document.get("resources") or {}
    accessible = list_accessible_resources(user)
    bindings = _normalize_bindings(raw_bindings)

    refs = _collect_draft_refs(draft)
    resolved_map: dict[tuple[str, str], str] = {}
    binding_rows: list[dict[str, Any]] = []
    diagnostics: list[dict[str, Any]] = []
    seen_summary: set[tuple[str, str, str]] = set()

    for item in refs:
        kind, ref_val, path, node_id = item["kind"], item["ref"], item["path"], item["nodeId"]
        real_id, summary, err = _resolve_single(kind, ref_val, manifest, accessible, bindings, user, path, node_id)
        if real_id:
            resolved_map[(kind, ref_val)] = real_id
        key = (kind, ref_val, path)
        if key not in seen_summary:
            seen_summary.add(key)
            binding_rows.append(summary)
        if err:
            diagnostics.append(err)

    # 将成功解析的资源 ID 写回 draft 副本
    if (draft.get("model") or {}).get("modelConfigId"):
        cur = str(draft["model"]["modelConfigId"])
        if ("models", cur) in resolved_map:
            draft["model"]["modelConfigId"] = resolved_map[("models", cur)]
    if draft.get("knowledgeBaseIds"):
        draft["knowledgeBaseIds"] = [
            resolved_map.get(("knowledgeBases", str(k)), str(k)) for k in draft["knowledgeBaseIds"]
        ]
    for item in (draft.get("agent") or {}).get("tools") or []:
        cur = str(item.get("toolId") or "")
        if ("tools", cur) in resolved_map:
            item["toolId"] = resolved_map[("tools", cur)]

    flow = draft.get("flow") or {}
    for var in (flow.get("settings") or {}).get("variables") or []:
        if var.get("valueType") == "llm" and str(var.get("defaultValue") or "").strip():
            cur = str(var["defaultValue"]).strip()
            if ("models", cur) in resolved_map:
                var["defaultValue"] = resolved_map[("models", cur)]

    for node in flow.get("nodes") or []:
        ntype = node.get("type")
        cfg = node.get("config") or {}
        if ntype in ("llm", "agent", "classify", "extract", "rewrite") and cfg.get("modelConfigId"):
            cur = str(cfg["modelConfigId"])
            if ("models", cur) in resolved_map:
                cfg["modelConfigId"] = resolved_map[("models", cur)]
        if ntype == "knowledge" and cfg.get("knowledgeBaseIds"):
            cfg["knowledgeBaseIds"] = [
                resolved_map.get(("knowledgeBases", str(k)), str(k)) for k in cfg["knowledgeBaseIds"]
            ]
        if ntype == "tool" and cfg.get("toolId"):
            cur = str(cfg["toolId"])
            if ("tools", cur) in resolved_map:
                cfg["toolId"] = resolved_map[("tools", cur)]
        if ntype == "agent" and cfg.get("toolIds"):
            cfg["toolIds"] = [
                resolved_map.get(("tools", str(t)), str(t)) for t in cfg["toolIds"]
            ]
        if ntype == "subapp" and cfg.get("appId"):
            cur = str(cfg["appId"])
            if ("subapps", cur) in resolved_map:
                cfg["appId"] = resolved_map[("subapps", cur)]

    return draft, binding_rows, diagnostics


def scan_sensitive_config(draft: dict[str, Any]) -> list[dict[str, Any]]:
    """检查 HTTP 请求头、URL、正文及全局变量默认值中的明文敏感配置。"""
    issues: list[dict[str, Any]] = []
    flow = draft.get("flow") or {}

    def _scan_text(text: str, path: str, node_id: str | None) -> None:
        if not text:
            return
        for label, pattern in _SECRET_VALUE_PATTERNS:
            if pattern.search(text):
                issues.append(
                    diag(
                        f"检测到疑似明文凭据（{label}），禁止写入应用文件或应用包",
                        path=path,
                        node_id=node_id,
                        code="security.plaintext_secret",
                        hint="请将密钥存入中台「密钥库」并通过工具鉴权引用，或在运行时通过变量传入，不要在 YAML 中硬编码明文凭据",
                    )
                )
                break

    for idx, var in enumerate((flow.get("settings") or {}).get("variables") or []):
        key = str(var.get("key") or "")
        val = str(var.get("defaultValue") or "").strip()
        path = f"draft.flow.settings.variables[{idx}].defaultValue"
        if val and not val.startswith("{{"):
            if _SENSITIVE_VAR_NAME_RE.search(key):
                issues.append(
                    diag(
                        f"全局变量「{key}」包含疑似敏感默认明文值",
                        path=path,
                        code="security.sensitive_default",
                        hint="请清空该变量的 defaultValue，将密钥托管在中台密钥库中",
                    )
                )
            else:
                _scan_text(val, path, None)

    for idx, node in enumerate(flow.get("nodes") or []):
        nid = node.get("id")
        ntype = node.get("type")
        cfg = node.get("config") or {}
        if ntype == "http":
            for field in ("headers", "url", "body"):
                _scan_text(str(cfg.get(field) or ""), f"draft.flow.nodes[{idx}].config.{field}", nid)
        elif ntype == "code":
            _scan_text(str(cfg.get("code") or ""), f"draft.flow.nodes[{idx}].config.code", nid)
        elif ntype == "tool":
            for arg_k, arg_v in (cfg.get("args") or {}).items():
                _scan_text(str(arg_v or ""), f"draft.flow.nodes[{idx}].config.args.{arg_k}", nid)
    return issues


def extract_resources_for_export(draft: dict[str, Any]) -> tuple[dict[str, Any], dict[str, dict[str, Any]]]:
    """导出时把 draft 里的真实资源 ID 转为可读的 @alias，并生成不含密钥的 resources 清单。"""
    exported = copy.deepcopy(draft)
    resources: dict[str, dict[str, Any]] = {
        "models": {},
        "knowledgeBases": {},
        "tools": {},
        "subapps": {},
    }
    used_aliases: dict[str, set[str]] = {k: set() for k in resources}
    id_to_alias: dict[tuple[str, str], str] = {}

    models_by_id = {item["id"]: item for item in list_models()}
    kbs_by_id = {item["id"]: item for item in list_knowledge_bases()}
    tools_by_id = {item["id"]: item for item in list_tools()}
    apps_by_id = {item["id"]: item for item in list_apps(viewer=None)}

    def _alias_for(kind: str, real_id: str) -> str:
        if not real_id or real_id.startswith("@"):
            return real_id
        cache_key = (kind, real_id)
        if cache_key in id_to_alias:
            return "@" + id_to_alias[cache_key]
        if kind == "models":
            item = models_by_id.get(real_id)
            alias = _unique_alias(_slug(item["displayName"] if item else real_id, "model"), used_aliases[kind])
            resources[kind][alias] = {
                "id": real_id,
                "name": item["displayName"] if item else real_id,
                "capability": "llm",
            }
        elif kind == "knowledgeBases":
            item = kbs_by_id.get(real_id)
            alias = _unique_alias(_slug(item["name"] if item else real_id, "kb"), used_aliases[kind])
            resources[kind][alias] = {
                "id": real_id,
                "name": item["name"] if item else real_id,
            }
        elif kind == "tools":
            item = tools_by_id.get(real_id)
            alias = _unique_alias(_slug((item.get("key") or item["name"]) if item else real_id, "tool"), used_aliases[kind])
            resources[kind][alias] = {
                "id": real_id,
                "key": item["key"] if item else None,
                "name": item["name"] if item else real_id,
            }
        else:
            item = apps_by_id.get(real_id)
            alias = _unique_alias(_slug(item["name"] if item else real_id, "subapp"), used_aliases[kind])
            resources[kind][alias] = {
                "id": real_id,
                "name": item["name"] if item else real_id,
                "type": item["type"] if item else None,
            }
        # 去掉 None 字段让导出的 YAML 更整洁
        resources[kind][alias] = {k: v for k, v in resources[kind][alias].items() if v is not None}
        id_to_alias[cache_key] = alias
        return "@" + alias

    if (exported.get("model") or {}).get("modelConfigId"):
        exported["model"]["modelConfigId"] = _alias_for("models", str(exported["model"]["modelConfigId"]))
    if exported.get("knowledgeBaseIds"):
        exported["knowledgeBaseIds"] = [_alias_for("knowledgeBases", str(k)) for k in exported["knowledgeBaseIds"]]
    for item in (exported.get("agent") or {}).get("tools") or []:
        if item.get("toolId"):
            item["toolId"] = _alias_for("tools", str(item["toolId"]))

    flow = exported.get("flow") or {}
    for var in (flow.get("settings") or {}).get("variables") or []:
        if var.get("valueType") == "llm" and str(var.get("defaultValue") or "").strip():
            var["defaultValue"] = _alias_for("models", str(var["defaultValue"]).strip())

    for node in flow.get("nodes") or []:
        ntype = node.get("type")
        cfg = node.get("config") or {}
        if ntype in ("llm", "agent", "classify", "extract", "rewrite") and cfg.get("modelConfigId"):
            cfg["modelConfigId"] = _alias_for("models", str(cfg["modelConfigId"]))
        if ntype == "knowledge" and cfg.get("knowledgeBaseIds"):
            cfg["knowledgeBaseIds"] = [_alias_for("knowledgeBases", str(k)) for k in cfg["knowledgeBaseIds"]]
        if ntype == "tool":
            if cfg.get("toolId"):
                cfg["toolId"] = _alias_for("tools", str(cfg["toolId"]))
            cfg.pop("credentialId", None)
        if ntype == "agent" and cfg.get("toolIds"):
            cfg["toolIds"] = [_alias_for("tools", str(t)) for t in cfg["toolIds"]]
        if ntype == "subapp" and cfg.get("appId"):
            cfg["appId"] = _alias_for("subapps", str(cfg["appId"]))

    return exported, {k: v for k, v in resources.items() if v}
