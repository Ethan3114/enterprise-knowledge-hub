from pathlib import Path

from normalize import (
    assemble_markdown,
    clean_cell,
    join_continued_tables,
    model_context,
    recall,
    resolve_merge_marks,
    table_chunks,
)


def test_empty_cell_is_slash_and_existing_words_stay():
    assert clean_cell("  ") == "/"
    assert clean_cell(None) == "/"
    assert clean_cell("r~") == "r~"
    assert clean_cell("未定") == "未定"


def test_merge_mark_copies_neighbor_and_does_not_invent():
    rows = resolve_merge_marks([
        ["序号", "相关内容", "并入左格"],
        ["1", "并入上格", "按方案"],
    ])
    assert rows[0][2] == "相关内容"
    assert rows[1][1] == "相关内容"
    assert rows[1][2] == "按方案"


def test_different_headers_stay_two_tables():
    wide = [
        ["序号", "项目", "单位", "允许偏差", "检验方法", "检查数量", "备注"],
        ["1", "轴线", "mm", "5", "尺量", "10", ""],
    ]
    narrow = [
        ["序号", "相关内容", "相关要求"],
        ["1", "检试验", "按方案"],
        ["2", "验收内容", ""],
        ["3", "图中只写了前半句", "r~"],
    ]
    joined = join_continued_tables([wide, narrow])
    assert len(joined) == 2
    chunks = []
    for index, table in enumerate(joined, start=1):
        chunks.extend(table_chunks(table, location=f"表{index}", title_path="", table_id=f"t{index}"))
    text = "\n".join(chunk.content for chunk in chunks)
    assert "相关内容：检试验" in text
    assert "相关要求：/" in text
    assert "相关要求：r~" in text
    assert "后半句" not in text
    assert "允许偏差：5" in text
    narrow_lines = [chunk.content for chunk in chunks if "检试验" in chunk.content]
    assert len(narrow_lines) == 1
    assert "允许偏差" not in narrow_lines[0]


def test_same_header_joins_across_pages_without_repeating_header():
    one = [["序号", "相关内容"], ["1", "甲"]]
    two = [["序号", "相关内容"], ["2", "乙"]]
    joined = join_continued_tables([one, two])
    assert len(joined) == 1
    assert joined[0] == [["序号", "相关内容"], ["1", "甲"], ["2", "乙"]]


def test_period_inside_a_cell_stays_one_row():
    chunks = table_chunks(
        [["项目", "要求"], ["养护", "28天。强度合格"]],
        location="表",
        title_path="",
        table_id="t",
    )
    assert len(chunks) == 1
    assert chunks[0].content == "项目：养护；要求：28天。强度合格"


def test_markdown_keeps_image_on_its_section_and_recall_shows_it(tmp_path: Path):
    image = tmp_path / "images"
    image.mkdir()
    (image / "node.png").write_bytes(b"png")
    source = """封面

1 总则 ...... 1

1 总则
节点见下图。
![节点大样](images/node.png)

| 序号 | 相关内容 | 相关要求 |
| --- | --- | --- |
| 1 | 检试验 | 按方案 |
| 2 | 验收内容 |  |
"""
    chunks, _warnings = assemble_markdown(source, tmp_path, image)
    prose = [chunk for chunk in chunks if chunk.kind == "prose"]
    assert prose and prose[0].images
    assert prose[0].images[0].path.endswith("node.png")
    assert "封面" not in prose[0].content
    assert "@@TABLE" not in prose[0].content
    hits = recall(chunks, "节点大样")
    assert hits[0].images
    context = model_context(hits[:1], "示例")
    assert "配图：节点大样" in context
    row_hits = recall(chunks, "检试验")
    assert row_hits[0].kind == "table_row"
    assert "相关内容：检试验" in row_hits[0].content
    assert "相关要求：按方案" in row_hits[0].content
    generated = model_context(row_hits[:1], "示例")
    assert "相关内容：检试验" in generated


def test_preface_is_dropped_and_same_header_tables_stay_apart_across_headings(tmp_path: Path):
    image = tmp_path / "images"
    image.mkdir()
    source = """# 项目质量验收管理手册

## 前 言
这是前言，不应留下。

## 1 总则
总则正文。

| 序号 | 关键活动 |
| --- | --- |
| 1 | 甲 |

| 序号 | 关键活动 |
| --- | --- |
| 2 | 续 |

## （2）工作要求

| 序号 | 关键活动 |
| --- | --- |
| 3 | 乙 |
"""
    chunks, _warnings = assemble_markdown(source, tmp_path, image)
    text = "\n".join(chunk.content for chunk in chunks)
    assert "前言" not in text
    assert "总则正文" in text
    assert "关键活动：甲" in text
    assert "关键活动：续" in text
    assert "关键活动：乙" in text
    jia = next(chunk for chunk in chunks if "关键活动：甲" in chunk.content)
    yi = next(chunk for chunk in chunks if "关键活动：乙" in chunk.content)
    assert jia.table_id == next(chunk for chunk in chunks if "关键活动：续" in chunk.content).table_id
    assert jia.table_id != yi.table_id
    assert "总则" in jia.title_path
    assert "工作要求" in yi.title_path
