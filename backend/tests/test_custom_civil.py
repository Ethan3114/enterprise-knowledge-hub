"""定制应用「土建施工方案生成」程序级全链路测试（对标 PRD V2.2 程序检查项）。"""

from __future__ import annotations

import io
import json

import pymupdf
import pytest
from docx import Document
from docx.enum.text import WD_COLOR_INDEX
from fastapi.testclient import TestClient

from app.custom_civil import engine
from app.main import create_app

from helpers import admin_headers, make_department, make_user


@pytest.fixture
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def actors(client):
    admin = admin_headers(client)
    dept = make_department(client, admin, "土建工程部")
    dev = make_user(client, admin, "civildev", "developer", dept["id"])["headers"]
    return {"admin": admin, "dev": dev}


def _make_blank_pdf() -> bytes:
    doc = pymupdf.open()
    doc.new_page()
    data = doc.tobytes()
    doc.close()
    return data


def test_custom_civil_masonry_full_pipeline_and_guardrails(client, actors, monkeypatch):
    # 1. 创建定制应用（type="custom", templateKey="civil_plan"）
    created = client.post(
        "/api/apps",
        headers=actors["dev"],
        json={
            "name": "土建施工方案生成",
            "description": "面向砌体及各分部分项工程的定制方案生成工作台",
            "type": "custom",
            "templateKey": "civil_plan",
            "scene": "report",
        },
    )
    assert created.status_code == 200, created.text
    app_data = created.json()
    assert app_data["type"] == "custom"
    assert app_data["templateKey"] == "civil_plan"
    app_id = app_data["id"]

    # 2. 获取三级分部分项树，确认包含 主体结构 -> 砌体结构 -> 蒸压加气混凝土砌块填充墙砌体工程
    cat = client.get("/api/custom/civil/catalog", headers=actors["dev"]).json()
    d1 = next(x for x in cat["tree"] if x["name"] == "主体结构")
    d2 = next(x for x in d1["children"] if x["name"] == "砌体结构")
    assert any(x["name"] == "蒸压加气混凝土砌块填充墙砌体工程" for x in d2["children"])

    # 3. 上传项目资料：正常文字稿入库；无文字扫描 PDF 标 no_text 不入库；非法格式拒绝
    design_md = (
        "# 建筑设计总说明（砌体工程）\n"
        "本工程位于南京江北新区，框架-剪力墙结构，地上18层，标准层层高3.0m，总建筑面积28500㎡。\n"
        "外墙采用200mm厚蒸压加气混凝土砌块（A3.5、B06），采用专用薄层粘结砂浆M5.0砌筑，灰缝厚度3-5mm。\n"
        "卫生间、厨房及阳台底部均设200mm高C20素混凝土反坎。拉结筋为2Φ6@500，植筋锚固深度≥100mm。\n"
        "构造柱截面200×200mm，纵筋4Φ12，箍筋Φ6@200，混凝土强度等级C25。墙顶砌筑完成静置14天后斜砌顶砖塞缝。\n"
        "严格执行GB 50203-2011与GB 50924-2014。砌体施工工期45天。\n"
    ).encode("utf-8")
    up_ok = client.post(
        f"/api/custom/civil/apps/{app_id}/docs",
        headers=actors["dev"],
        files={"file": ("设计总说明.md", design_md, "text/markdown")},
    )
    assert up_ok.status_code == 200, up_ok.text
    assert up_ok.json()["status"] == "ready"
    assert up_ok.json()["chunkCount"] >= 1

    up_scan = client.post(
        f"/api/custom/civil/apps/{app_id}/docs",
        headers=actors["dev"],
        files={"file": ("扫描件.pdf", _make_blank_pdf(), "application/pdf")},
    )
    assert up_scan.status_code == 200
    assert up_scan.json()["status"] == "no_text"
    assert up_scan.json()["chunkCount"] == 0

    up_bad = client.post(
        f"/api/custom/civil/apps/{app_id}/docs",
        headers=actors["dev"],
        files={"file": ("bad.exe", b"mz", "application/octet-stream")},
    )
    assert up_bad.status_code == 400

    # 4. 创建方案：目标字数超 18,000 拒绝；合法目标字数成功
    bad_plan = client.post(
        f"/api/custom/civil/apps/{app_id}/plans",
        headers=actors["dev"],
        json={"title": "超长方案", "targetWords": 20000},
    )
    assert bad_plan.status_code == 400

    plan_res = client.post(
        f"/api/custom/civil/apps/{app_id}/plans",
        headers=actors["dev"],
        json={
            "title": "江北A区住宅楼砌体工程专项施工方案",
            "div1": "主体结构",
            "div2": "砌体结构",
            "div3": "蒸压加气混凝土砌块填充墙砌体工程",
            "targetWords": 9000,
            "requirements": "按250mm反坎写",
        },
    )
    assert plan_res.status_code == 200, plan_res.text
    plan_id = plan_res.json()["id"]

    # 5. 注入假模型测试完整四段闭环：大纲校验、truth_base 锁死与只提炼一次、超长压缩+截断、CRITICAL 重写与待人工、断点续跑
    counters = {"outline": 0, "truth_base": 0, "audit_c2": 0, "c3_fail_once": 0}
    seen_prompts: dict[str, list[str]] = {}

    def fake_llm(step: str, chapter_id: int | None, sys_p: str, user_p: str) -> str:
        seen_prompts.setdefault(f"{step}:{chapter_id}", []).append(user_p)
        if step == "outline":
            counters["outline"] += 1
            if counters["outline"] == 1:
                # 第一次故意只出 3 章，验证程序自动重生成一次
                return json.dumps({"full_outline": [
                    {"chapter_id": 1, "title": "编制依据", "key_points": ["规范"], "data_needed": ["规范"], "suggested_words": 1000},
                    {"chapter_id": 2, "title": "工程概况", "key_points": ["参数"], "data_needed": ["墙厚"], "suggested_words": 1000},
                    {"chapter_id": 3, "title": "施工工艺", "key_points": ["工艺"], "data_needed": ["砂浆"], "suggested_words": 1000},
                ]}, ensure_ascii=False)
            return json.dumps({"full_outline": [
                {"chapter_id": i, "title": f"砌体第{i}章", "key_points": [f"要点{i}"], "data_needed": ["砌块等级"], "suggested_words": 1000}
                for i in range(1, 10)
            ]}, ensure_ascii=False)

        if step == "truth_base":
            counters["truth_base"] += 1
            return json.dumps({
                "validated_data": {
                    "project_overview": "南京江北新区框架-剪力墙结构18层，总建筑面积28500㎡",
                    "masonry_materials": "200mm厚蒸压加气混凝土砌块（A3.5、B06）",
                    "mortar_specs": "专用薄层粘结砂浆M5.0，灰缝3-5mm",
                    "curb_and_waterproof": "200mm高C20素混凝土反坎",
                    "extra_illegal_field": "应被程序丢弃",
                },
                "sources": {
                    "masonry_materials": "设计总说明.md",
                    "curb_and_waterproof": "设计总说明.md",
                },
                "global_terminology": ["蒸压加气混凝土砌块", "专用薄层粘结砂浆"],
            }, ensure_ascii=False)

        if step == "write":
            if chapter_id == 1:
                # 故意超长（> 1100 字）触发压缩
                long_body = ("本工程采用200mm厚蒸压加气混凝土砌块（A3.5、B06）[设计总说明.md]。" * 45)
                return json.dumps({
                    "body": long_body,
                    "summary": "第1章概要：A3.5/B06砌块。",
                    "missing": [],
                    "user_notice": "你要求的250mm反坎与项目资料里的200mm高C20素混凝土反坎不一致，本章按项目资料撰写",
                }, ensure_ascii=False)
            if chapter_id == 2:
                return json.dumps({
                    "body": "本工程厨卫采用250mm反坎。其余参数见设计说明[设计总说明.md]。",
                    "summary": "第2章初稿摘要",
                    "missing": [],
                    "user_notice": "你要求的250mm反坎与项目资料里的200mm高C20素混凝土反坎不一致，本章按项目资料撰写",
                }, ensure_ascii=False)
            if chapter_id == 3:
                counters["c3_fail_once"] += 1
                if counters["c3_fail_once"] <= 3:
                    # 连续 3 次返回非法 JSON，触发第 3 章暂停断点
                    return "NOT_VALID_JSON"
                return json.dumps({
                    "body": "本工程砌块采用错误等级A5.0，现场需核实[待补充：需要门窗洞口过梁详图数据][设计总说明.md]。",
                    "summary": "第3章概要：含待补充。",
                    "missing": ["门窗洞口过梁详图数据"],
                    "user_notice": "",
                }, ensure_ascii=False)
            return json.dumps({
                "body": f"第{chapter_id}章正文承接上文，按专用薄层粘结砂浆M5.0施工[设计总说明.md]。",
                "summary": f"第{chapter_id}章摘要。",
                "missing": [],
                "user_notice": "",
            }, ensure_ascii=False)

        if step == "compress":
            # 压缩后仍故意超长，测试程序按句号硬截断并标记 truncated=True
            return json.dumps({
                "body": ("压缩后仍超长的施工说明句子，确保采用200mm厚蒸压加气混凝土砌块[设计总说明.md]。" * 35),
                "summary": "第1章压缩后摘要。",
                "missing": [],
                "user_notice": "",
            }, ensure_ascii=False)

        if step == "audit":
            if chapter_id == 2:
                counters["audit_c2"] += 1
                if counters["audit_c2"] == 1:
                    return json.dumps({
                        "critical_count": 1,
                        "warning_count": 0,
                        "issues": [{"severity": "CRITICAL", "quote": "本工程厨卫采用250mm反坎", "expected": "200mm高C20素混凝土反坎", "basis": "curb_and_waterproof"}],
                        "unverifiable": [],
                    }, ensure_ascii=False)
                return json.dumps({"critical_count": 0, "warning_count": 0, "issues": [], "unverifiable": []}, ensure_ascii=False)
            if chapter_id == 3:
                # 持续 CRITICAL，验证重写 2 次后停止并标 manual
                return json.dumps({
                    "critical_count": 1,
                    "warning_count": 1,
                    "issues": [
                        {"severity": "CRITICAL", "quote": "本工程砌块采用错误等级A5.0", "expected": "A3.5、B06", "basis": "masonry_materials"},
                        {"severity": "WARNING", "quote": "砌块", "expected": "蒸压加气混凝土砌块", "basis": "masonry_materials"},
                    ],
                    "unverifiable": [],
                }, ensure_ascii=False)
            return json.dumps({"critical_count": 0, "warning_count": 0, "issues": [], "unverifiable": []}, ensure_ascii=False)

        if step == "rewrite":
            if chapter_id == 2:
                return json.dumps({
                    "body": "本工程厨卫采用200mm高C20素混凝土反坎。其余参数见设计说明[设计总说明.md]。",
                    "summary": "第2章定稿摘要：200mm反坎。",
                    "missing": [],
                    "user_notice": "",
                }, ensure_ascii=False)
            return json.dumps({
                "body": "本工程砌块采用错误等级A5.0，现场需核实[待补充：需要门窗洞口过梁详图数据][设计总说明.md]。",
                "summary": "第3章重写后摘要。",
                "missing": ["门窗洞口过梁详图数据"],
                "user_notice": "",
            }, ensure_ascii=False)

        raise AssertionError(f"Unexpected step: {step}")

    monkeypatch.setattr(engine, "_TEST_LLM_HOOK", fake_llm)

    # 生成大纲（9 章，自动重生成第 2 次成功，字数调平为 9000）
    out_res = client.post(f"/api/custom/civil/plans/{plan_id}/outline/generate", headers=actors["dev"])
    assert out_res.status_code == 200, out_res.text
    out_data = out_res.json()
    assert counters["outline"] == 2
    assert len(out_data["outline"]) == 9
    assert sum(x["suggested_words"] for x in out_data["outline"]) == 9000

    # 保存精简后的 4 章大纲（用于快速验证后续全流程）
    four_ch = [
        {"chapter_id": i, "title": f"砌体第{i}章", "key_points": [f"要点{i}"], "data_needed": ["砌块等级"], "suggested_words": 1000}
        for i in range(1, 5)
    ]
    saved_out = client.put(f"/api/custom/civil/plans/{plan_id}/outline", headers=actors["dev"], json={"outline": four_ch})
    assert saved_out.status_code == 200

    # 第一次同步跑写全文：第 1、2 章完成，第 3 章因连续 3 次非法 JSON 暂停
    paused = engine.start_writing_job(plan_id, sync=True)
    assert paused["status"] == "paused"
    assert counters["truth_base"] == 1
    assert "truth_base" not in paused  # truth_base 不暴露给页面
    ch1, ch2, ch3 = paused["chapters"][0], paused["chapters"][1], paused["chapters"][2]
    assert ch1["status"] == "passed" and ch1["truncated"] is True and ch1["wordCount"] <= 1100
    assert ch2["status"] == "passed" and ch2["rewriteCount"] == 1
    assert ch3["status"] == "failed"

    # 断点续跑：从第 3 章继续，truth_base 不重新提炼（仍为 1 次！），第 3 章重写 2 次后标待人工，第 4 章通过
    finished = engine.start_writing_job(plan_id, sync=True)
    assert finished["status"] == "done"
    assert counters["truth_base"] == 1
    # 冲突提示已去重为 1 条
    assert len(finished["userNotices"]) == 1
    ch3_done = finished["chapters"][2]
    assert ch3_done["status"] == "manual" and ch3_done["rewriteCount"] == 2
    assert ch3_done["issues"][0]["basisFile"] == "设计总说明.md"
    assert any("门窗洞口过梁详图数据" in m["item"] for m in finished["allMissing"])
    # 第 4 章 Prompt 携带了前文第 2 章定稿摘要（而非初稿摘要）
    assert "第2章定稿摘要" in seen_prompts["write:4"][0]

    # 6. 在线编辑第 3 章 + 导出 Word (.docx) + 校验黄色高亮与改动比例埋点
    edited = client.put(
        f"/api/custom/civil/plans/{plan_id}/chapters/3",
        headers=actors["dev"],
        json={"body": "本工程砌块采用A3.5、B06等级，[待补充：需要门窗洞口过梁详图数据][设计总说明.md]。"},
    )
    assert edited.status_code == 200

    exp = client.get(f"/api/custom/civil/plans/{plan_id}/export.docx", headers=actors["dev"])
    assert exp.status_code == 200
    assert "X-Edit-Ratio" in exp.headers
    doc = Document(io.BytesIO(exp.content))
    full_doc_text = "\n".join(p.text for p in doc.paragraphs)
    assert "江北A区住宅楼砌体工程专项施工方案" in full_doc_text
    assert "[设计总说明.md]" in full_doc_text
    has_yellow = any(
        run.font.highlight_color == WD_COLOR_INDEX.YELLOW and "待补充" in run.text
        for p in doc.paragraphs for run in p.runs
    )
    assert has_yellow, "导出的 Word 中 [待补充] 必须是黄色高亮"

    # 运行日志完整可查
    logs = client.get(f"/api/custom/civil/plans/{plan_id}/logs", headers=actors["dev"]).json()
    assert len(logs) >= 10
