"""土建施工方案生成引擎（完全对标 PRD V2.2 程序控四段 JSON Agent 闭环）。

链路（每一步顺序由程序严格控制，模型只按 JSON 输出，不自主调工具）：
  1. 大纲生成：结合 GB 50300 三级分部分项专业范本出 8–13 章大纲，程序校验编号与字数合计（<=18,000）
  2. 关键事实提炼（truth_base）：开始写全文时按固定字段各检索 3 段提炼一次并永久锁定，断点续跑复用同一份
  3. 逐章闭环：双源检索 6 段 → 写章（锁死 truth_base + 前文摘要与尾句）→ 控字数（>1.1× 压缩 1 次，仍超按句号截断）
              → 独立审计（只核对 truth_base 与术语）→ CRITICAL 触发定点重写（最多 2 次）→ 定稿写入记忆
  4. 导出 Word（.docx）：保留黄色高亮 [待补充] 与句末 [文件名]，程序计算改动比例并记录 E1/E2/E3 埋点
"""

from __future__ import annotations

import difflib
import io
import json
import math
import re
import threading
import time
from typing import Callable

from langchain_core.messages import HumanMessage, SystemMessage

from .. import clients
from ..auth import User
from ..db import transaction
from ..errors import AppError, redact
from ..store import get_model_bundle, list_models, new_id, now
from .catalog import resolve_engineering_item
from .docs_rag import retrieve_dual_source

MAX_TARGET_WORDS = 18000
DEFAULT_TARGET_WORDS = 12000
MIN_OUTLINE_CHAPTERS = 8
MAX_OUTLINE_CHAPTERS = 13
MAX_REWRITES = 2
MAX_LLM_ATTEMPTS = 3
RETRY_BACKOFF_SECS = (2.0, 5.0, 10.0)

_ACTIVE_JOBS: set[str] = set()
_ACTIVE_LOCK = threading.Lock()

# 测试可注入假模型函数：fn(step, chapter_id, system_prompt, user_prompt) -> str
_TEST_LLM_HOOK: Callable[[str, int | None, str, str], str] | None = None


def count_words(text: str) -> int:
    """字数统计：正文去掉空格和换行后的字符数（[待补充] 和句末 [文件名] 也算）。"""
    return len(re.sub(r"\s+", "", text or ""))


def extract_last_sentence(text: str) -> str:
    """从定稿正文中截取最后一句，供下一章自然承接。"""
    cleaned = (text or "").strip()
    if not cleaned:
        return ""
    lines = [ln.strip() for ln in cleaned.splitlines() if ln.strip()]
    tail = lines[-1] if lines else cleaned
    parts = [p.strip() for p in re.split(r"(?<=[。！？!?])", tail) if p.strip()]
    last = parts[-1] if parts else tail
    return last[-120:]


def truncate_to_sentence(text: str, max_words: int) -> str:
    """在上限以内最后一个句号处截断；若上限内没有句号，按上限硬截断。"""
    if count_words(text) <= max_words:
        return text
    # 找到去空白后恰好达到 max_words 的原始字符索引
    non_ws = 0
    cut_idx = len(text)
    for idx, ch in enumerate(text):
        if not ch.isspace():
            non_ws += 1
        if non_ws >= max_words:
            cut_idx = idx + 1
            break
    candidate = text[:cut_idx]
    last_period = max(candidate.rfind("。"), candidate.rfind("！"), candidate.rfind("？"))
    if last_period >= int(len(candidate) * 0.45):
        return candidate[: last_period + 1].rstrip()
    return candidate.rstrip()


def _extract_json_dict(raw: str) -> dict:
    text = (raw or "").strip()
    if not text:
        raise ValueError("模型返回为空")
    # 剥离可能的 markdown 代码块包裹
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", text, re.IGNORECASE)
    if fence:
        text = fence.group(1).strip()
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start < 0 or end <= start:
            raise ValueError("模型输出不是合法 JSON") from None
        parsed = json.loads(text[start : end + 1])
    if not isinstance(parsed, dict):
        raise ValueError("模型输出的 JSON 根节点必须是对象")
    return parsed


def _resolve_llm_bundle(model_config_id: str | None) -> tuple[dict, dict]:
    if model_config_id:
        bundle = get_model_bundle(model_config_id)
        if bundle and bundle[1]["capability"] == "llm":
            return bundle
    for m in list_models(capability="llm"):
        if m.get("enabled", True):
            bundle = get_model_bundle(m["id"])
            if bundle:
                return bundle
    raise AppError("平台尚未配置可用的对话大模型（LLM），请先在「工具与模型」中接入模型")


def _record_llm_log(
    plan_id: str,
    step: str,
    chapter_id: int | None,
    attempt: int,
    model_name: str,
    prompt_text: str,
    response_text: str,
    status: str,
    error: str,
    duration_ms: int,
) -> None:
    with transaction() as conn:
        conn.execute(
            """
            INSERT INTO civil_llm_logs(
              id, plan_id, step, chapter_id, attempt, model_name,
              prompt_text, response_text, status, error, duration_ms, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                new_id(), plan_id, step, chapter_id, attempt, model_name,
                prompt_text, response_text, status, error[:300], duration_ms, now(),
            ),
        )


def _record_metric(plan_id: str, event: str, payload: dict) -> None:
    with transaction() as conn:
        conn.execute(
            "INSERT INTO civil_metrics(id, plan_id, event, payload_json, created_at) VALUES (?, ?, ?, ?, ?)",
            (new_id(), plan_id, event, json.dumps(payload, ensure_ascii=False), now()),
        )


def _call_json_llm(
    plan_id: str,
    step: str,
    chapter_id: int | None,
    system_prompt: str,
    user_prompt: str,
    model_config_id: str | None,
    *,
    temperature: float = 0.2,
    backoff: tuple[float, ...] = RETRY_BACKOFF_SECS,
) -> dict:
    """统一 JSON 模型调用：报错/超时/非法 JSON 自动重试 3 次，每次完整落库到 civil_llm_logs。"""
    full_prompt = f"[SYSTEM]\n{system_prompt}\n\n[USER]\n{user_prompt}"
    last_err = ""
    model_name = "mock" if _TEST_LLM_HOOK is not None else ""
    provider: dict | None = None
    model: dict | None = None
    if _TEST_LLM_HOOK is None:
        provider, model = _resolve_llm_bundle(model_config_id)
        model_name = model.get("display_name") or model.get("model_id") or ""

    for attempt in range(1, MAX_LLM_ATTEMPTS + 1):
        t0 = time.perf_counter()
        raw_out = ""
        try:
            if _TEST_LLM_HOOK is not None:
                raw_out = _TEST_LLM_HOOK(step, chapter_id, system_prompt, user_prompt)
            else:
                assert provider is not None and model is not None
                llm = clients.chat_model(
                    provider,
                    model,
                    temperature=temperature,
                    response_format={"type": "json_object"},
                )
                reply = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
                raw_out = clients.message_text(reply.content)
            parsed = _extract_json_dict(raw_out)
            ms = int((time.perf_counter() - t0) * 1000)
            _record_llm_log(plan_id, step, chapter_id, attempt, model_name, full_prompt, raw_out, "ok", "", ms)
            return parsed
        except Exception as err:
            ms = int((time.perf_counter() - t0) * 1000)
            last_err = err.message if isinstance(err, AppError) else redact(str(err))
            _record_llm_log(plan_id, step, chapter_id, attempt, model_name, full_prompt, raw_out, "failed", last_err, ms)
            if attempt < MAX_LLM_ATTEMPTS and _TEST_LLM_HOOK is None:
                delay = backoff[min(attempt - 1, len(backoff) - 1)]
                time.sleep(delay)
    raise AppError(f"模型调用重试 {MAX_LLM_ATTEMPTS} 次后仍失败：{last_err[:120]}")


# ---------- 方案读写与格式化 ----------


def _load_plan_row(plan_id: str):
    with transaction() as conn:
        row = conn.execute("SELECT * FROM civil_plans WHERE id = ?", (plan_id,)).fetchone()
    if row is None:
        raise AppError("施工方案不存在", 404)
    return row


def _normalize_outline_items(raw_items: list, target_words: int) -> tuple[list[dict], bool]:
    """校验大纲：按顺序从 1 编号、按比例调平字数合计等于 target_words。"""
    cleaned: list[dict] = []
    for item in raw_items or []:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()
        if not title:
            continue
        kps = [str(x).strip() for x in (item.get("key_points") or item.get("keyPoints") or []) if str(x).strip()]
        dns = [str(x).strip() for x in (item.get("data_needed") or item.get("dataNeeded") or []) if str(x).strip()]
        sw = item.get("suggested_words") if item.get("suggested_words") is not None else item.get("suggestedWords")
        try:
            words = max(300, int(sw or 1200))
        except Exception:
            words = 1200
        cleaned.append({
            "chapter_id": len(cleaned) + 1,
            "title": title[:60],
            "key_points": kps[:6],
            "data_needed": dns[:8],
            "suggested_words": words,
        })
    rebalanced = False
    if cleaned and target_words > 0:
        total = sum(x["suggested_words"] for x in cleaned)
        if total != target_words and total > 0:
            rebalanced = True
            ratio = target_words / total
            for item in cleaned:
                item["suggested_words"] = max(300, int(round(item["suggested_words"] * ratio / 50.0) * 50))
            diff = target_words - sum(x["suggested_words"] for x in cleaned)
            cleaned[-1]["suggested_words"] = max(300, cleaned[-1]["suggested_words"] + diff)
    return cleaned, rebalanced


def create_plan(
    *,
    app_id: str,
    title: str,
    div1: str,
    div2: str,
    div3: str,
    target_words: int,
    requirements: str,
    kb_ids: list[str],
    model_config_id: str | None,
    user: User,
) -> dict:
    clean_title = (title or "").strip()
    if not clean_title or len(clean_title) > 100:
        raise AppError("方案标题需要在 1 到 100 个字符之间")
    if target_words < 2000 or target_words > MAX_TARGET_WORDS:
        raise AppError(f"全文不能超过 2 万字，目标字数需在 2,000 到 {MAX_TARGET_WORDS} 之间")
    eng = resolve_engineering_item(div1, div2, div3)
    plan_id = new_id()
    ts = now()
    with transaction() as conn:
        conn.execute(
            """
            INSERT INTO civil_plans(
              id, app_id, title, div1, div2, div3, engineering_path,
              target_words, requirements, kb_ids, model_config_id,
              status, current_step, current_chapter_no, current_rewrite_no,
              outline_json, truth_base_json, user_notices_json, error,
              created_by, created_by_name, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'outline', '', 0, 0, '[]', NULL, '[]', '', ?, ?, ?, ?)
            """,
            (
                plan_id, app_id, clean_title, eng["div1"], eng["div2"], eng["div3"], eng["path"],
                int(target_words), (requirements or "").strip()[:1500],
                json.dumps(list(dict.fromkeys(kb_ids or [])), ensure_ascii=False),
                model_config_id or None, user.id, user.name, ts, ts,
            ),
        )
    return get_plan_detail(plan_id)


def list_plans(app_id: str) -> list[dict]:
    with transaction() as conn:
        rows = conn.execute(
            "SELECT * FROM civil_plans WHERE app_id = ? ORDER BY updated_at DESC, rowid DESC", (app_id,)
        ).fetchall()
        chap_stats = {
            r["plan_id"]: dict(r)
            for r in conn.execute(
                """
                SELECT plan_id,
                       COUNT(*) AS total_chapters,
                       SUM(CASE WHEN status IN ('passed', 'manual') THEN 1 ELSE 0 END) AS done_chapters,
                       SUM(CASE WHEN status = 'manual' THEN 1 ELSE 0 END) AS manual_chapters
                FROM civil_chapters GROUP BY plan_id
                """
            )
        }
    out = []
    for r in rows:
        st = chap_stats.get(r["id"]) or {}
        out.append({
            "id": r["id"],
            "appId": r["app_id"],
            "title": r["title"],
            "div1": r["div1"],
            "div2": r["div2"],
            "div3": r["div3"],
            "engineeringPath": r["engineering_path"],
            "targetWords": r["target_words"],
            "status": r["status"],
            "currentStep": r["current_step"],
            "currentChapterNo": r["current_chapter_no"],
            "totalChapters": int(st.get("total_chapters") or len(json.loads(r["outline_json"] or "[]"))),
            "doneChapters": int(st.get("done_chapters") or 0),
            "manualChapters": int(st.get("manual_chapters") or 0),
            "createdByName": r["created_by_name"],
            "createdAt": r["created_at"],
            "updatedAt": r["updated_at"],
        })
    return out


def delete_plan(app_id: str, plan_id: str) -> None:
    with transaction() as conn:
        row = conn.execute("SELECT id FROM civil_plans WHERE id = ? AND app_id = ?", (plan_id, app_id)).fetchone()
        if row is None:
            raise AppError("施工方案不存在", 404)
        conn.execute("DELETE FROM civil_plans WHERE id = ?", (plan_id,))


def get_plan_detail(plan_id: str) -> dict:
    row = _load_plan_row(plan_id)
    with transaction() as conn:
        ch_rows = conn.execute(
            "SELECT * FROM civil_chapters WHERE plan_id = ? ORDER BY chapter_id", (plan_id,)
        ).fetchall()
    truth_base = json.loads(row["truth_base_json"]) if row["truth_base_json"] else None
    sources_map = (truth_base or {}).get("sources") or {}

    chapters: list[dict] = []
    all_missing: list[dict] = []
    manual_chapters: list[dict] = []
    total_words = 0

    for cr in ch_rows:
        audit = json.loads(cr["audit_json"]) if cr["audit_json"] else None
        enriched_issues: list[dict] = []
        if isinstance(audit, dict):
            for iss in audit.get("issues") or []:
                if not isinstance(iss, dict):
                    continue
                basis_key = str(iss.get("basis") or "").strip()
                basis_file = sources_map.get(basis_key) or (basis_key if basis_key else "项目资料")
                enriched_issues.append({
                    "severity": str(iss.get("severity") or "WARNING").upper(),
                    "quote": str(iss.get("quote") or ""),
                    "expected": str(iss.get("expected") or ""),
                    "basisFile": basis_file,
                })
        missing = json.loads(cr["missing_json"] or "[]")
        for m in missing:
            all_missing.append({"chapterId": cr["chapter_id"], "chapterTitle": cr["title"], "item": m})
        body = cr["body"] or ""
        w_cnt = count_words(body)
        total_words += w_cnt
        ch_item = {
            "chapterId": cr["chapter_id"],
            "title": cr["title"],
            "keyPoints": json.loads(cr["key_points_json"] or "[]"),
            "dataNeeded": json.loads(cr["data_needed_json"] or "[]"),
            "suggestedWords": cr["suggested_words"],
            "wordCount": w_cnt,
            "body": body,
            "summary": cr["summary"] or "",
            "status": cr["status"],
            "rewriteCount": cr["rewrite_count"],
            "truncated": bool(cr["truncated"]),
            "issues": enriched_issues,
            "criticalCount": sum(1 for x in enriched_issues if x["severity"] == "CRITICAL"),
            "warningCount": sum(1 for x in enriched_issues if x["severity"] == "WARNING"),
            "retrieved": json.loads(cr["retrieved_json"] or "[]"),
            "missing": missing,
            "error": cr["error"] or "",
        }
        if cr["status"] == "manual":
            manual_chapters.append({"chapterId": cr["chapter_id"], "title": cr["title"], "criticalCount": ch_item["criticalCount"]})
        chapters.append(ch_item)

    outline = json.loads(row["outline_json"] or "[]")
    user_notices = json.loads(row["user_notices_json"] or "[]")
    with _ACTIVE_LOCK:
        is_running = plan_id in _ACTIVE_JOBS

    # 注意：按 PRD V2.2 约定，truth_base 不暴露给页面展示，仅用于写章和审计
    return {
        "id": row["id"],
        "appId": row["app_id"],
        "title": row["title"],
        "div1": row["div1"],
        "div2": row["div2"],
        "div3": row["div3"],
        "engineeringPath": row["engineering_path"],
        "targetWords": row["target_words"],
        "requirements": row["requirements"],
        "kbIds": json.loads(row["kb_ids"] or "[]"),
        "modelConfigId": row["model_config_id"],
        "status": row["status"],
        "isRunning": is_running,
        "currentStep": row["current_step"],
        "currentChapterNo": row["current_chapter_no"],
        "currentRewriteNo": row["current_rewrite_no"],
        "outline": outline,
        "chapters": chapters,
        "totalWords": total_words,
        "manualChapters": manual_chapters,
        "allMissing": all_missing,
        "userNotices": user_notices,
        "error": row["error"] or "",
        "outlineMs": row["outline_ms"],
        "writingMs": row["writing_ms"],
        "createdByName": row["created_by_name"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def list_plan_logs(plan_id: str) -> list[dict]:
    _load_plan_row(plan_id)
    with transaction() as conn:
        rows = conn.execute(
            "SELECT * FROM civil_llm_logs WHERE plan_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 200",
            (plan_id,),
        ).fetchall()
    return [
        {
            "id": r["id"],
            "step": r["step"],
            "chapterId": r["chapter_id"],
            "attempt": r["attempt"],
            "modelName": r["model_name"],
            "promptText": r["prompt_text"],
            "responseText": r["response_text"],
            "status": r["status"],
            "error": r["error"],
            "durationMs": r["duration_ms"],
            "createdAt": r["created_at"],
        }
        for r in rows
    ]


# ---------- 步骤 1：大纲生成与保存 ----------


def generate_outline(plan_id: str) -> dict:
    row = _load_plan_row(plan_id)
    eng = resolve_engineering_item(row["div1"], row["div2"], row["div3"])
    t0 = time.perf_counter()

    sys_prompt = "你是一名拥有 15 年现场总工与技术负责人经验的土建施工方案架构专家，精通 GB 50300 及各分部分项工程专项施工方案编制。你必须严格输出合法 JSON，不要输出任何额外解释。"
    user_prompt = f"""# Inputs
方案标题：{row['title']}
分部分项工程：{eng['path']}
适用核心规范：{eng['standards']}
文档风格：正式、工程施工技术文件风格
目标总字数：{row['target_words']}
额外要求：{row['requirements'] or '无'}
编写大纲范本（程序内置专业范本）：
{eng['template']}

# Action Path
1. 以编写大纲范本为准，结合「{eng['div3']}」施工工艺与质量安全管控特点调整章节结构。
2. 每章写 2 到 4 个关键编制要点（key_points），列出本章要用到的关键工程数据/规范名称（data_needed）。
3. 按目标总字数 {row['target_words']} 给每章分配建议字数（suggested_words），合计尽量等于目标总字数。

# Output
只输出 JSON，不要任何开场白：
{{"full_outline": [{{"chapter_id": 1, "title": "章节名称", "key_points": ["要点1", "要点2"], "data_needed": ["砌块强度等级"], "suggested_words": 1200}}]}}

# Constraints
- 一级章节严格控制在 {MIN_OUTLINE_CHAPTERS} 到 {MAX_OUTLINE_CHAPTERS} 个，逻辑从「编制依据与工程概况」到「施工部署与准备」到「核心工艺节点」再到「质量通病与安全环保」。
- data_needed 只写数据或规范名称，不写具体数值。数值一律由后续正文从项目资料核对取得。
- 章节标题专业、干练，不用「关于……」这类前缀。"""

    outline_items: list[dict] = []
    for try_idx in range(2):
        parsed = _call_json_llm(plan_id, "outline", None, sys_prompt, user_prompt, row["model_config_id"], temperature=0.25)
        raw_list = parsed.get("full_outline") or parsed.get("outline") or []
        outline_items, _ = _normalize_outline_items(raw_list, int(row["target_words"]))
        if MIN_OUTLINE_CHAPTERS <= len(outline_items) <= MAX_OUTLINE_CHAPTERS:
            break
        if try_idx == 0:
            user_prompt += f"\n\n注意：上次输出章数为 {len(outline_items)}，请严格保证一级章节数量在 {MIN_OUTLINE_CHAPTERS} 到 {MAX_OUTLINE_CHAPTERS} 之间。"

    ms = int((time.perf_counter() - t0) * 1000)
    warning = ""
    if not (MIN_OUTLINE_CHAPTERS <= len(outline_items) <= MAX_OUTLINE_CHAPTERS):
        warning = f"当前大纲章数为 {len(outline_items)}，不在 {MIN_OUTLINE_CHAPTERS}–{MAX_OUTLINE_CHAPTERS} 章范围内，请手动增删章节。"

    with transaction() as conn:
        conn.execute(
            "UPDATE civil_plans SET outline_json = ?, status = 'outline', outline_ms = ?, error = ?, updated_at = ? WHERE id = ?",
            (json.dumps(outline_items, ensure_ascii=False), ms, warning, now(), plan_id),
        )
    _record_metric(plan_id, "E1_OUTLINE", {"durationMs": ms, "chapterCount": len(outline_items)})
    return get_plan_detail(plan_id)


def save_outline(plan_id: str, items: list[dict]) -> dict:
    row = _load_plan_row(plan_id)
    cleaned: list[dict] = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()
        if not title:
            continue
        kps = item.get("key_points") if item.get("key_points") is not None else item.get("keyPoints")
        dns = item.get("data_needed") if item.get("data_needed") is not None else item.get("dataNeeded")
        sw = item.get("suggested_words") if item.get("suggested_words") is not None else item.get("suggestedWords")
        if isinstance(kps, str):
            kps = [x.strip() for x in re.split(r"[\n；;]", kps) if x.strip()]
        if isinstance(dns, str):
            dns = [x.strip() for x in re.split(r"[\n、，,;；]", dns) if x.strip()]
        words = max(300, int(sw or 1000))
        cleaned.append({
            "chapter_id": len(cleaned) + 1,
            "title": title[:60],
            "key_points": [str(x).strip() for x in (kps or []) if str(x).strip()][:8],
            "data_needed": [str(x).strip() for x in (dns or []) if str(x).strip()][:10],
            "suggested_words": words,
        })
    if not cleaned:
        raise AppError("大纲至少需要保留 1 个章节")
    total_words = sum(x["suggested_words"] for x in cleaned)
    if total_words > MAX_TARGET_WORDS:
        raise AppError(f"大纲建议字数合计为 {total_words}，超过上限 {MAX_TARGET_WORDS}（全文不能超过 2 万字）")
    with transaction() as conn:
        conn.execute(
            "UPDATE civil_plans SET outline_json = ?, target_words = ?, error = '', updated_at = ? WHERE id = ?",
            (json.dumps(cleaned, ensure_ascii=False), total_words, now(), plan_id),
        )
    return get_plan_detail(plan_id)


# ---------- 步骤 2：关键事实提炼（truth_base，只提炼一次并锁定） ----------


def _extract_truth_base(plan_row, eng: dict) -> dict:
    plan_id = plan_row["id"]
    app_id = plan_row["app_id"]
    field_defs: list[tuple[str, str]] = eng["truthFields"]

    # 每个字段从本项目资料检索 3 段并去重（绝不把通用规范库或他项目数据混成“本项目事实”）
    seen_ids: set[str] = set()
    ctx_blocks: list[str] = []
    for _fkey, fdesc in field_defs:
        hits = retrieve_dual_source(app_id, [], fdesc, limit=3, project_only=True)
        for h in hits:
            if h["id"] not in seen_ids:
                seen_ids.add(h["id"])
                ctx_blocks.append(f"【来源：{h['filename']}】\n{h['content']}")

    if not ctx_blocks:
        # 项目资料为空时，所有字段直接记 null（不调用模型幻觉编造）
        empty_tb = {
            "validated_data": {k: None for k, _ in field_defs},
            "sources": {},
            "global_terminology": [],
        }
        return empty_tb

    fields_text = "\n".join(f"- {k}：{desc}" for k, desc in field_defs)
    context_text = "\n\n".join(ctx_blocks[:36])

    sys_prompt = "你是一名土建工程施工方案数据核对专家，负责从本项目资料中精确提取工程核心参数。严格输出 JSON，绝不编造或推算任何数字。"
    user_prompt = f"""# Inputs
方案标题：{plan_row['title']}
分部分项工程：{eng['path']}
要找的字段（字段名：含义）：
{fields_text}

项目资料（每段开头标了【来源：文件名】）：
{context_text}

# Action Path
1. 逐个字段，在项目资料里找描述本项目的句子。
2. 同一字段找到几个不同的数，按取数规则选一个。
3. 找不到的字段填 null。

# 取数规则（冲突时听前面的）
- 施工图纸设计说明、地勘报告、正式合同 > 参数表、工程量清单 > 会议纪要与草稿。
- 会上已作废或更正的数不取；比选方案不取，只取最终实施方案。
- 只取本项目的数。其他项目案例、通用行业统计不取。

# Output
只输出 JSON：
{{
  "validated_data": {{"{field_defs[0][0]}": "资料原文里的值或null"}},
  "sources": {{"{field_defs[0][0]}": "文件名"}},
  "global_terminology": ["标准术语写法1", "标准术语写法2"]
}}

# Constraints
- validated_data 只用给定的字段名，不加、不删、不改名，每个字段都要出现。
- 值照资料原文的数字和单位写，不换算、不推算、不用常识补。
- sources 写每个有值字段出自哪份文件。
- global_terminology 列本项目材料、构件、工艺的标准写法，10 个以内。"""

    parsed = _call_json_llm(plan_id, "truth_base", None, sys_prompt, user_prompt, plan_row["model_config_id"], temperature=0.0)
    raw_vd = parsed.get("validated_data") if isinstance(parsed.get("validated_data"), dict) else {}
    raw_src = parsed.get("sources") if isinstance(parsed.get("sources"), dict) else {}
    raw_terms = parsed.get("global_terminology") if isinstance(parsed.get("global_terminology"), list) else []

    # 程序严格校验：多出字段丢弃，缺失字段补 null，非字符串按 null，有值无来源记「未标注」
    validated_data: dict[str, str | None] = {}
    sources: dict[str, str] = {}
    for fkey, _ in field_defs:
        val = raw_vd.get(fkey)
        if isinstance(val, str) and val.strip() and val.strip().lower() not in {"null", "none", "无"}:
            validated_data[fkey] = val.strip()
            src = str(raw_src.get(fkey) or "").strip()
            sources[fkey] = src or "未标注"
        else:
            validated_data[fkey] = None

    terminology = [str(x).strip() for x in raw_terms if isinstance(x, str) and str(x).strip()][:10]
    return {
        "validated_data": validated_data,
        "sources": sources,
        "global_terminology": terminology,
    }


# ---------- 步骤 3：写章 / 压缩 / 审计 / 重写 ----------


def _write_chapter_call(
    plan_row,
    eng: dict,
    chapter: dict,
    total_chapters: int,
    max_words: int,
    truth_base: dict,
    chapter_summaries: list[str],
    last_ending: str,
    retrieved: list[dict],
    *,
    mode: str = "write",
    previous_body: str = "",
    audit_report: dict | None = None,
) -> dict:
    non_null_truth = {k: v for k, v in (truth_base.get("validated_data") or {}).items() if v is not None}
    terminology = truth_base.get("global_terminology") or []
    ch_desc = (
        f"第 {chapter['chapter_id']} 章：{chapter['title']}\n"
        f"关键编制要点：{'；'.join(chapter.get('key_points') or [])}\n"
        f"所需数据/规范：{'、'.join(chapter.get('data_needed') or [])}\n"
        f"建议字数：{chapter['suggested_words']} 字"
    )
    ctx_text = "\n\n".join(f"【来源：{r['sourceLabel']}】\n{r['content']}" for r in retrieved) or "（资料库中暂无直接匹配段落，请对缺失的本项目具体参数使用 [待补充：需要××数据] 标注）"
    summaries_text = "\n".join(chapter_summaries) if chapter_summaries else "（本章为第 1 章，无前文摘要）"

    sys_prompt = "你是一名资深土建施工总工与专项施工方案编写专家。必须严格遵守工程参数一致性、严禁编造本项目数据，且只输出合法 JSON。"
    user_prompt = f"""# Inputs
方案标题：{plan_row['title']}
分部分项工程：{eng['path']}
文档风格：正式工程技术方案
用户额外要求：{plan_row['requirements'] or '无'}
本章任务（第 {chapter['chapter_id']} / {total_chapters} 章）：
{ch_desc}
本章字数上限：{max_words} 字
全局事实（truth_base）：{json.dumps(non_null_truth, ensure_ascii=False)}
标准术语：{json.dumps(terminology, ensure_ascii=False)}
前面各章摘要：
{summaries_text}
上一章最后一句：{last_ending or '（无）'}
本章参考资料（每段开头标了【来源：文件名】）：
{ctx_text}

# Action Path
1. 读本章任务，明确必须写到的施工要点、节点做法、质量安全指标和数据。
2. 涉及本项目具体工程参数时，先在全局事实里找；全局事实里没有，再从标注「项目资料」的参考资料里找。
3. 如果「上一章最后一句」不为空，第一段自然承接前文。
4. 按建议字数和正式施工方案文风写正文，严格不超过字数上限 {max_words} 字。

# 数据优先级（冲突时听前面的）
全局事实 > 前面各章摘要 > 参考资料。

# Output
只输出 JSON：
{{
  "body": "本章正文（支持小节编号如 6.1、6.2 及条文/表格，不含摘要和冲突提示）",
  "summary": "本章摘要，100 字以内，写清本章用到的关键工程参数与指标",
  "missing": ["标了 [待补充] 的数据名称"],
  "user_notice": "用户额外要求与全局事实冲突时写在这里，没有冲突写空字符串"
}}

# Constraints
- 事实锁死：描述本项目自身的材质等级、墙厚、砂浆等级、反坎高度、拉结筋、构造柱、工期、设备型号等参数时，只用全局事实里的数，不改动、不换算。
- 禁止幻觉：全局事实和项目资料里都没有的本项目数据，写成「[待补充：需要××数据]」，并记入 missing，绝不自行假设或编造。
- 冲突处理：用户额外要求与全局事实冲突时，正文照全局事实写，在 user_notice 里写「你要求的 ××× 与项目资料里的 ××× 不一致，本章按项目资料撰写」。不要在提示里出现「全局事实」「truth_base」。
- 溯源：引用参考资料或规范条文的句子，句末用方括号标注来源文件名，如 [设计总说明.pdf] 或 [GB 50203-2011]。
- 正文不超过本章字数上限 {max_words} 字。
- 术语只用标准术语里的写法；正式风格下不出现「我认为」「可能」「大概」。"""

    if mode == "rewrite" and audit_report is not None:
        user_prompt += f"""

上一版正文：
{previous_body}

审计结果：
{json.dumps(audit_report, ensure_ascii=False)}

# Rewrite Rules
- 逐条修改审计结果里 CRITICAL 点名的句子，改成审计给出的正确值。
- 没被点名的句子原样保留；其他数字、[待补充] 和句末 [文件名] 一个字不动。
- 输出格式不变，summary 按改后的正文重写。"""
    elif mode == "compress":
        prev_words = count_words(previous_body)
        user_prompt += f"""

上一版正文：
{previous_body}

上一版字数：{prev_words}，超过了本章上限 {max_words}。

# Shorten Rules
- 压缩到 {chapter['suggested_words']} 字左右，严格不超过 {max_words} 字。
- 删重复和铺陈的句子，不加新内容。
- 所有工程数字、[待补充] 和句末 [文件名] 原样保留。
- 输出格式不变，summary 按改后的正文重写。"""

    parsed = _call_json_llm(
        plan_row["id"], mode, chapter["chapter_id"], sys_prompt, user_prompt,
        plan_row["model_config_id"], temperature=0.2 if mode == "write" else 0.1,
    )
    body = str(parsed.get("body") or "").strip()
    summary = str(parsed.get("summary") or "").strip()[:120]
    missing_raw = parsed.get("missing") if isinstance(parsed.get("missing"), list) else []
    missing = [str(x).strip() for x in missing_raw if str(x).strip()]
    # 同步扫描正文里所有 [待补充：...] 保证不漏记
    for m in re.findall(r"\[待补充[：:]\s*([^\]]+)\]", body):
        clean_m = m.strip()
        if clean_m and clean_m not in missing:
            missing.append(clean_m)
    user_notice = str(parsed.get("user_notice") or "").strip()
    return {"body": body, "summary": summary, "missing": missing, "user_notice": user_notice}


def _audit_chapter_call(plan_row, chapter_id: int, body: str, truth_base: dict) -> dict:
    non_null_truth = {k: v for k, v in (truth_base.get("validated_data") or {}).items() if v is not None}
    terminology = truth_base.get("global_terminology") or []
    # 若项目资料无核心事实且无术语表，直接通过（无需空跑审计）
    if not non_null_truth and not terminology:
        return {"critical_count": 0, "warning_count": 0, "issues": [], "unverifiable": []}

    sys_prompt = "你是一名土建施工方案技术审计专家。你只负责逐项核对工程事实与术语一致性，只挑错、不修改正文，严格输出 JSON。"
    user_prompt = f"""# Inputs
全局事实（truth_base，唯一可信的本项目数据来源）：{json.dumps(non_null_truth, ensure_ascii=False)}
标准术语：{json.dumps(terminology, ensure_ascii=False)}
待审计正文（第 {chapter_id} 章）：
{body}

# Action Path
1. 提取正文里所有关于本项目的材料等级、墙厚、尺寸、配筋、砂浆等级、反坎高度、工期、设备型号、规范编号等描述。
2. 逐一与全局事实比对。
3. 检查术语写法是否与标准术语一致。

# Audit Rules
- 与全局事实矛盾：CRITICAL。
- 术语写法不一致：WARNING。WARNING 不触发重写，只在页面上提示。
- 同一个数的等价写法（如 200mm = 0.2m，14天 = 14d）不算问题。
- 全局事实里没有、没法核对的数，不算错误，放进 unverifiable；不能写「一致」。
- 一处错误只报一次，由它连带出来的句子不单独再报。
- [待补充]，以及引用通用规范或其他项目案例的数字，不算问题。

# Output
只输出 JSON：
{{
  "critical_count": 0,
  "warning_count": 0,
  "issues": [{{"severity": "CRITICAL", "quote": "正文原句", "expected": "应为什么", "basis": "全局事实里的字段名"}}],
  "unverifiable": ["没法核对的数"]
}}"""

    parsed = _call_json_llm(plan_row["id"], "audit", chapter_id, sys_prompt, user_prompt, plan_row["model_config_id"], temperature=0.0)
    raw_issues = parsed.get("issues") if isinstance(parsed.get("issues"), list) else []
    issues: list[dict] = []
    for item in raw_issues:
        if not isinstance(item, dict):
            continue
        sev = str(item.get("severity") or "WARNING").upper()
        if sev not in {"CRITICAL", "WARNING"}:
            sev = "WARNING"
        issues.append({
            "severity": sev,
            "quote": str(item.get("quote") or "").strip(),
            "expected": str(item.get("expected") or "").strip(),
            "basis": str(item.get("basis") or "").strip(),
        })
    crit = sum(1 for x in issues if x["severity"] == "CRITICAL")
    warn = sum(1 for x in issues if x["severity"] == "WARNING")
    unverifiable = parsed.get("unverifiable") if isinstance(parsed.get("unverifiable"), list) else []
    return {
        "critical_count": crit,
        "warning_count": warn,
        "issues": issues,
        "unverifiable": [str(x) for x in unverifiable],
    }


def _update_plan_state(plan_id: str, **fields) -> None:
    if not fields:
        return
    cols = ", ".join(f"{k} = ?" for k in fields)
    vals = list(fields.values()) + [now(), plan_id]
    with transaction() as conn:
        conn.execute(f"UPDATE civil_plans SET {cols}, updated_at = ? WHERE id = ?", vals)


def _update_chapter(plan_id: str, chapter_id: int, **fields) -> None:
    if not fields:
        return
    cols = ", ".join(f"{k} = ?" for k in fields)
    vals = list(fields.values()) + [now(), plan_id, chapter_id]
    with transaction() as conn:
        conn.execute(f"UPDATE civil_chapters SET {cols}, updated_at = ? WHERE plan_id = ? AND chapter_id = ?", vals)


def _enforce_word_limit(
    plan_row, eng: dict, ch_spec: dict, total_chapters: int, max_words: int,
    truth_base: dict, summaries: list[str], last_ending: str, retrieved: list[dict],
    draft_res: dict, compress_counter: list[int],
) -> tuple[dict, bool]:
    body = draft_res["body"]
    if count_words(body) <= max_words:
        return draft_res, False
    _update_chapter(plan_row["id"], ch_spec["chapter_id"], status="compressing")
    _update_plan_state(plan_row["id"], current_step=f"正在压缩第 {ch_spec['chapter_id']} / {total_chapters} 章：{ch_spec['title']}")
    compress_counter[0] += 1
    compressed = _write_chapter_call(
        plan_row, eng, ch_spec, total_chapters, max_words, truth_base, summaries, last_ending, retrieved,
        mode="compress", previous_body=body,
    )
    if not compressed.get("user_notice") and draft_res.get("user_notice"):
        compressed["user_notice"] = draft_res["user_notice"]
    if count_words(compressed["body"]) <= max_words:
        return compressed, False
    # 压缩一次仍超，在上限内最后一个句号处截断
    compressed["body"] = truncate_to_sentence(compressed["body"], max_words)
    return compressed, True


def _run_writing_pipeline(plan_id: str) -> None:
    t0 = time.perf_counter()
    compress_counter = [0]
    try:
        row = _load_plan_row(plan_id)
        eng = resolve_engineering_item(row["div1"], row["div2"], row["div3"])
        outline: list[dict] = json.loads(row["outline_json"] or "[]")
        if not outline:
            raise AppError("大纲为空，请先生成并确认大纲")
        total_chapters = len(outline)
        kb_ids: list[str] = json.loads(row["kb_ids"] or "[]")

        # 初始化缺失的章节记录（支持断点续跑，已定稿章节保持不动）
        with transaction() as conn:
            existing_ch = {
                r["chapter_id"]: dict(r)
                for r in conn.execute("SELECT * FROM civil_chapters WHERE plan_id = ?", (plan_id,))
            }
            for item in outline:
                cid = int(item["chapter_id"])
                if cid not in existing_ch:
                    conn.execute(
                        """
                        INSERT INTO civil_chapters(
                          id, plan_id, chapter_id, title, key_points_json, data_needed_json,
                          suggested_words, status, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
                        """,
                        (
                            new_id(), plan_id, cid, item["title"],
                            json.dumps(item.get("key_points") or [], ensure_ascii=False),
                            json.dumps(item.get("data_needed") or [], ensure_ascii=False),
                            int(item.get("suggested_words") or 1200), now(),
                        ),
                    )
            # 清理已被删掉的大纲章号
            valid_ids = {int(x["chapter_id"]) for x in outline}
            for old_cid in existing_ch:
                if old_cid not in valid_ids:
                    conn.execute("DELETE FROM civil_chapters WHERE plan_id = ? AND chapter_id = ?", (plan_id, old_cid))

        # 1. 关键事实提炼（每份方案只提炼一次，断点续跑沿用同一份）
        if row["truth_base_json"]:
            truth_base = json.loads(row["truth_base_json"])
        else:
            _update_plan_state(plan_id, status="writing", current_step="正在读取项目资料…", current_chapter_no=0, current_rewrite_no=0, error="")
            truth_base = _extract_truth_base(row, eng)
            _update_plan_state(plan_id, truth_base_json=json.dumps(truth_base, ensure_ascii=False))

        # 2. 逐章顺序执行
        summaries: list[str] = []
        last_ending = ""
        notices_seen: list[str] = json.loads(row["user_notices_json"] or "[]")

        with transaction() as conn:
            ch_map = {
                r["chapter_id"]: dict(r)
                for r in conn.execute("SELECT * FROM civil_chapters WHERE plan_id = ? ORDER BY chapter_id", (plan_id,))
            }

        for ch_spec in outline:
            cid = int(ch_spec["chapter_id"])
            cur = ch_map.get(cid)
            if cur and cur["status"] in {"passed", "manual"}:
                if cur["summary"]:
                    summaries.append(f"第 {cid} 章（{cur['title']}）：{cur['summary']}")
                if cur["last_ending"]:
                    last_ending = cur["last_ending"]
                continue

            max_words = max(300, int(math.floor(int(ch_spec["suggested_words"]) * 1.1)))
            _update_plan_state(
                plan_id,
                status="writing",
                current_step=f"正在写第 {cid} / {total_chapters} 章：{ch_spec['title']}",
                current_chapter_no=cid,
                current_rewrite_no=0,
                error="",
            )
            _update_chapter(plan_id, cid, status="writing", error="")

            # 检索 6 段（重写时沿用，不重复检索）
            query = " ".join([
                ch_spec["title"],
                " ".join(ch_spec.get("key_points") or []),
                " ".join(ch_spec.get("data_needed") or []),
                eng["div3"],
            ])
            retrieved = retrieve_dual_source(row["app_id"], kb_ids, query, limit=6, project_only=False)
            _update_chapter(plan_id, cid, retrieved_json=json.dumps(retrieved, ensure_ascii=False))

            # 初稿写作 + 控字数
            draft_res = _write_chapter_call(
                row, eng, ch_spec, total_chapters, max_words, truth_base, summaries, last_ending, retrieved, mode="write"
            )
            draft_res, truncated = _enforce_word_limit(
                row, eng, ch_spec, total_chapters, max_words, truth_base, summaries, last_ending, retrieved,
                draft_res, compress_counter,
            )

            # 审计 + 最多 2 次定点重写
            rewrite_count = 0
            while True:
                _update_chapter(plan_id, cid, status="auditing")
                _update_plan_state(plan_id, current_step=f"正在审计第 {cid} / {total_chapters} 章：{ch_spec['title']}")
                audit_res = _audit_chapter_call(row, cid, draft_res["body"], truth_base)
                if audit_res["critical_count"] == 0 or rewrite_count >= MAX_REWRITES:
                    break
                rewrite_count += 1
                _update_chapter(plan_id, cid, status="rewriting", rewrite_count=rewrite_count)
                _update_plan_state(
                    plan_id,
                    current_step=f"正在重写第 {cid} / {total_chapters} 章：{ch_spec['title']}（第 {rewrite_count} 次重写）",
                    current_rewrite_no=rewrite_count,
                )
                prev_notice = draft_res.get("user_notice") or ""
                draft_res = _write_chapter_call(
                    row, eng, ch_spec, total_chapters, max_words, truth_base, summaries, last_ending, retrieved,
                    mode="rewrite", previous_body=draft_res["body"], audit_report=audit_res,
                )
                if not draft_res.get("user_notice") and prev_notice:
                    draft_res["user_notice"] = prev_notice
                draft_res, trunc2 = _enforce_word_limit(
                    row, eng, ch_spec, total_chapters, max_words, truth_base, summaries, last_ending, retrieved,
                    draft_res, compress_counter,
                )
                truncated = truncated or trunc2

            # 定稿写入记忆（只有审计通过或重写 2 次放弃后才写入！）
            final_status = "passed" if audit_res["critical_count"] == 0 else "manual"
            ending = extract_last_sentence(draft_res["body"])
            notice = draft_res.get("user_notice") or ""
            if notice and notice not in notices_seen:
                notices_seen.append(notice)

            _update_chapter(
                plan_id,
                cid,
                body=draft_res["body"],
                original_body=draft_res["body"],
                summary=draft_res["summary"],
                last_ending=ending,
                status=final_status,
                audit_json=json.dumps(audit_res, ensure_ascii=False),
                rewrite_count=rewrite_count,
                truncated=1 if truncated else 0,
                missing_json=json.dumps(draft_res["missing"], ensure_ascii=False),
                user_notice=notice,
                error="",
            )
            _update_plan_state(plan_id, user_notices_json=json.dumps(notices_seen, ensure_ascii=False))
            summaries.append(f"第 {cid} 章（{ch_spec['title']}）：{draft_res['summary']}")
            last_ending = ending

        # 全部完成，记录 E2 埋点
        total_ms = int((time.perf_counter() - t0) * 1000)
        detail = get_plan_detail(plan_id)
        null_facts = sum(1 for v in (truth_base.get("validated_data") or {}).values() if v is None)
        _update_plan_state(
            plan_id,
            status="done",
            current_step="全部章节写作完成",
            current_chapter_no=total_chapters,
            current_rewrite_no=0,
            writing_ms=int(row["writing_ms"] or 0) + total_ms,
            error="",
        )
        _record_metric(plan_id, "E2_FULLTEXT", {
            "durationMs": total_ms,
            "totalWords": detail["totalWords"],
            "manualChapters": len(detail["manualChapters"]),
            "totalRewrites": sum(c["rewriteCount"] for c in detail["chapters"]),
            "compressCount": compress_counter[0],
            "truncatedChapters": sum(1 for c in detail["chapters"] if c["truncated"]),
            "missingCount": len(detail["allMissing"]),
            "nullTruthFields": null_facts,
        })
    except Exception as err:
        msg = err.message if isinstance(err, AppError) else redact(str(err))
        row_cur = _load_plan_row(plan_id)
        ch_no = int(row_cur["current_chapter_no"] or 0)
        if ch_no > 0:
            _update_chapter(plan_id, ch_no, status="failed", error=msg[:240])
            step_msg = f"第 {ch_no} 章生成失败：{msg[:120]}"
        else:
            step_msg = f"读取资料失败：{msg[:120]}"
        _update_plan_state(plan_id, status="paused", current_step=step_msg, error=msg[:240])
    finally:
        with _ACTIVE_LOCK:
            _ACTIVE_JOBS.discard(plan_id)


def start_writing_job(plan_id: str, *, sync: bool = False) -> dict:
    row = _load_plan_row(plan_id)
    outline = json.loads(row["outline_json"] or "[]")
    if not outline:
        raise AppError("请先生成并确认大纲")
    total_w = sum(int(x.get("suggested_words") or 0) for x in outline)
    if total_w > MAX_TARGET_WORDS:
        raise AppError(f"大纲建议字数合计 {total_w} 超过 {MAX_TARGET_WORDS}，请调整后再开始写全文")
    with _ACTIVE_LOCK:
        if plan_id in _ACTIVE_JOBS:
            return get_plan_detail(plan_id)
        _ACTIVE_JOBS.add(plan_id)
    _update_plan_state(plan_id, status="writing", current_step="正在启动后台写作任务…", error="")
    if sync:
        _run_writing_pipeline(plan_id)
        return get_plan_detail(plan_id)
    threading.Thread(target=_run_writing_pipeline, args=(plan_id,), name=f"civil-write-{plan_id[:8]}", daemon=True).start()
    return get_plan_detail(plan_id)


def update_chapter_body(plan_id: str, chapter_id: int, body: str) -> dict:
    _load_plan_row(plan_id)
    text = (body or "").strip()
    missing = [m.strip() for m in re.findall(r"\[待补充[：:]\s*([^\]]+)\]", text) if m.strip()]
    with transaction() as conn:
        found = conn.execute(
            "SELECT 1 FROM civil_chapters WHERE plan_id = ? AND chapter_id = ?", (plan_id, chapter_id)
        ).fetchone()
        if found is None:
            raise AppError("章节不存在", 404)
        conn.execute(
            "UPDATE civil_chapters SET body = ?, missing_json = ?, updated_at = ? WHERE plan_id = ? AND chapter_id = ?",
            (text, json.dumps(missing, ensure_ascii=False), now(), plan_id, chapter_id),
        )
    return get_plan_detail(plan_id)


# ---------- 步骤 4：导出 Word (.docx) + 改动比例（采纳率）埋点 E3 ----------


_MISSING_SPLIT_RE = re.compile(r"(\[待补充(?:[：:][^\]]+)?\])")


def export_plan_docx(plan_id: str) -> tuple[bytes, str, dict]:
    """生成 Word (.docx)：报告标题 + 工程信息表 + 每章一级标题 + 正文段落 + [待补充] 黄色高亮 + 保留 [文件名]。"""
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_COLOR_INDEX
    from docx.shared import Pt

    row = _load_plan_row(plan_id)
    with transaction() as conn:
        ch_rows = conn.execute(
            "SELECT * FROM civil_chapters WHERE plan_id = ? ORDER BY chapter_id", (plan_id,)
        ).fetchall()
    if not ch_rows:
        raise AppError("该方案还没有生成章节内容，无法导出")

    doc = Document()
    title_p = doc.add_heading(row["title"], level=0)
    title_p.alignment = WD_ALIGN_PARAGRAPH.CENTER

    meta_p = doc.add_paragraph()
    meta_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    meta_run = meta_p.add_run(f"分部分项工程：{row['engineering_path']}    |    编制人：{row['created_by_name'] or '工程师'}")
    meta_run.font.size = Pt(10.5)

    orig_parts: list[str] = []
    curr_parts: list[str] = []

    for cr in ch_rows:
        doc.add_heading(f"{cr['chapter_id']} {cr['title']}", level=1)
        body = (cr["body"] or "").strip()
        orig_parts.append((cr["original_body"] or "").strip())
        curr_parts.append(body)
        for line in body.splitlines():
            ln = line.strip()
            if not ln:
                continue
            if ln.startswith("### "):
                doc.add_heading(ln[4:].strip(), level=3)
                continue
            if ln.startswith("## "):
                doc.add_heading(ln[3:].strip(), level=2)
                continue
            p = doc.add_paragraph()
            for part in _MISSING_SPLIT_RE.split(ln):
                if not part:
                    continue
                run = p.add_run(part)
                if _MISSING_SPLIT_RE.fullmatch(part):
                    run.font.highlight_color = WD_COLOR_INDEX.YELLOW

    buf = io.BytesIO()
    doc.save(buf)

    orig_full = "\n".join(orig_parts)
    curr_full = "\n".join(curr_parts)
    if orig_full:
        sim = difflib.SequenceMatcher(None, orig_full, curr_full).ratio()
        edit_ratio = round(max(0.0, 1.0 - sim), 4)
    else:
        edit_ratio = 0.0
    adopted = edit_ratio < 0.15

    metrics = {
        "editRatio": edit_ratio,
        "adopted": adopted,
        "totalWords": count_words(curr_full),
        "createdAt": row["created_at"],
    }
    _record_metric(plan_id, "E3_EXPORT", metrics)
    filename = f"{row['title']}.docx"
    return buf.getvalue(), filename, metrics
