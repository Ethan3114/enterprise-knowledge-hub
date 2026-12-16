from pathlib import Path

import pymupdf

from strip_slanted_text import _parse_dict, strip_watermarks

HANDBOOK = Path(
    "/Users/ethan/Downloads/中建八局施工资料/02 技术质量手册/2022局系列技术质量管理手册汇总/局科技函字〔2022〕77 号  附件：项目质量验收管理手册.pdf"
)


def _text(path: Path) -> str:
    doc = pymupdf.open(path)
    try:
        return "\n".join(page.get_text() for page in doc)
    finally:
        doc.close()


def _save(doc: pymupdf.Document, path: Path) -> None:
    doc.save(path)
    doc.close()


def test_resource_dict_reads_refs_and_inline_opacity():
    parsed = _parse_dict("<</ExtGState<</GS7 939 0 R/Xi38 3 0 R>>/Properties<</MC0 11 0 R>>>>")
    assert parsed["/ExtGState"]["/Xi38"] == ("ref", 3)
    assert parsed["/Properties"]["/MC0"] == ("ref", 11)
    inline = _parse_dict("<</fitzca9930<</CA 1/ca .3>>>>")
    assert inline["/fitzca9930"]["/ca"] == ("num", 0.3)


def test_slanted_text_goes_and_vertical_body_stays(tmp_path: Path):
    source = tmp_path / "slant.pdf"
    dest = tmp_path / "out.pdf"
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 120), "正文必须留下", fontsize=12, fontname="china-s")
    page.insert_text((72, 220), "竖排留下", fontsize=12, fontname="china-s", rotate=90)
    pivot = pymupdf.Point(120, 500)
    page.insert_text(pivot, "斜向水印样本", fontsize=18, fontname="china-s", morph=(pivot, pymupdf.Matrix(40)))
    _save(doc, source)
    assert "斜向水印样本" in _text(source)
    strip_watermarks(source, dest)
    text = _text(dest)
    assert "正文必须留下" in text
    assert "竖排留下" in text
    assert "斜向水印样本" not in text


def test_repeated_pale_text_goes_and_one_off_or_black_header_stays(tmp_path: Path):
    source = tmp_path / "pale.pdf"
    dest = tmp_path / "out.pdf"
    doc = pymupdf.open()
    for index in range(3):
        page = doc.new_page()
        page.insert_text((72, 40), "页眉标题", fontsize=11, fontname="china-s")
        page.insert_text((72, 140), f"第{index}页正文", fontsize=12, fontname="china-s")
        page.insert_text(
            (72, 420),
            "机密资料请勿外传",
            fontsize=26,
            fontname="china-s",
            color=(0.85, 0.85, 0.85),
            fill_opacity=0.3,
        )
    doc[0].insert_text(
        (72, 520),
        "只出现一次的浅色说明",
        fontsize=16,
        fontname="china-s",
        color=(0.86, 0.86, 0.86),
        fill_opacity=0.35,
    )
    _save(doc, source)
    strip_watermarks(source, dest)
    text = _text(dest)
    assert "机密资料请勿外传" not in text
    assert "页眉标题" in text
    assert "第0页正文" in text
    assert "第2页正文" in text
    assert "只出现一次的浅色说明" in text


def test_watermark_layer_goes_and_other_layer_stays(tmp_path: Path):
    source = tmp_path / "layer.pdf"
    dest = tmp_path / "out.pdf"
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 120), "图层正文", fontsize=12, fontname="china-s")
    watermark = doc.add_ocg("Watermark")
    note = doc.add_ocg("备注")
    page.insert_text((72, 240), "图层里的水印", fontsize=18, fontname="china-s", oc=watermark)
    page.insert_text((72, 320), "备注层留下", fontsize=14, fontname="china-s", oc=note)
    _save(doc, source)
    strip_watermarks(source, dest)
    text = _text(dest)
    assert "图层正文" in text
    assert "备注层留下" in text
    assert "图层里的水印" not in text


def test_watermark_annotation_goes_and_stamp_stays(tmp_path: Path):
    source = tmp_path / "annot.pdf"
    dest = tmp_path / "out.pdf"
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 120), "注释正文", fontsize=12, fontname="china-s")
    note = page.add_text_annot((200, 200), "水印注释")
    doc.xref_set_key(note.xref, "Subtype", "/Watermark")
    page.add_stamp_annot(pymupdf.Rect(300, 300, 380, 360), stamp=0)
    _save(doc, source)
    strip_watermarks(source, dest)
    opened = pymupdf.open(dest)
    try:
        kinds = [opened.xref_get_key(annot.xref, "Subtype")[1] for annot in opened[0].annots()]
    finally:
        opened.close()
    assert "/Watermark" not in kinds
    assert "/Stamp" in kinds
    assert "注释正文" in _text(dest)


def test_repeated_transparent_logo_goes_and_opaque_image_stays(tmp_path: Path):
    source = tmp_path / "image.pdf"
    dest = tmp_path / "out.pdf"
    doc = pymupdf.open()
    logo = pymupdf.Pixmap(pymupdf.csRGB, pymupdf.IRect(0, 0, 24, 12), 0)
    logo.set_rect(logo.irect, (170, 170, 170))
    photo = pymupdf.Pixmap(pymupdf.csRGB, pymupdf.IRect(0, 0, 20, 20), 0)
    photo.set_rect(photo.irect, (20, 40, 80))
    logo_xref = 0
    for _ in range(3):
        page = doc.new_page()
        page.insert_text((72, 80), "图片页正文", fontsize=12, fontname="china-s")
        page.insert_image(pymupdf.Rect(300, 400, 460, 560), pixmap=photo)
        logo_xref = page.insert_image(pymupdf.Rect(70, 620, 130, 660), pixmap=logo, xref=logo_xref)
        _make_last_image_transparent(doc, page)
    _save(doc, source)
    strip_watermarks(source, dest)
    assert "图片页正文" in _text(dest)
    opened = pymupdf.open(dest)
    try:
        for page in opened:
            chunks = [(xref, opened.xref_stream(xref)) for xref in page.get_contents()]
            faded = [raw for _xref, raw in chunks if b"/ca0 gs" in raw]
            solid = [raw for _xref, raw in chunks if b"/ca0 gs" not in raw and b" Do" in raw]
            assert faded and b" Do" not in faded[0]
            assert solid
    finally:
        opened.close()


def test_slanted_text_inside_a_form_goes(tmp_path: Path):
    source = tmp_path / "form.pdf"
    dest = tmp_path / "out.pdf"
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 120), "表单外正文", fontsize=12, fontname="china-s")
    form = doc.get_new_xref()
    doc.update_object(
        form,
        "<< /Type /XObject /Subtype /Form /BBox [0 0 400 120] "
        "/Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> >>",
    )
    doc.update_stream(form, b"BT 0.76604 0.64279 -0.64279 0.76604 20 20 Tm (SLANTFORM) Tj ET\n")
    resources = int(doc.xref_get_key(page.xref, "Resources")[1].split()[0])
    doc.xref_set_key(resources, "XObject", f"<< /WmForm {form} 0 R >>")
    content = page.get_contents()[0]
    doc.update_stream(content, doc.xref_stream(content) + b"\n/WmForm Do\n")
    _save(doc, source)
    strip_watermarks(source, dest)
    assert b"SLANTFORM" not in _streams(dest)
    assert b"SLANTFORM" in _streams(source)
    assert "表单外正文" in _text(dest)


def test_handbook_keeps_body_and_drops_diagonal_watermark():
    if not HANDBOOK.is_file():
        return
    dest = Path("/Users/ethan/Documents/二次结构清洗/八局/项目质量验收管理手册-去水印.pdf")
    before = pymupdf.open(HANDBOOK)
    result = strip_watermarks(HANDBOOK, dest)
    after = pymupdf.open(dest)
    try:
        assert result["slantedBlocks"] >= 300
        assert result["annotations"] == 0
        assert "503A2885" in _joined(before)
        assert "503A2885" not in _joined(after)
        assert _flat_text(before) == _flat_text(after)
        assert "检验批" in _joined(after)
        assert "联合监理、建设单位验收意见" in _joined(after)
        assert _image_draws(before) == _image_draws(after)
    finally:
        before.close()
        after.close()


def _joined(doc: pymupdf.Document) -> str:
    return "\n".join(page.get_text() for page in doc)


def _flat_text(doc: pymupdf.Document) -> str:
    """横排和竖排的字。斜向水印不计入，方便比较删之前和删之后。"""
    parts: list[str] = []
    for page in doc:
        data = page.get_text("dict")
        for block in data["blocks"]:
            if block.get("type") != 0:
                continue
            for line in block["lines"]:
                direction = line.get("dir") or (1, 0)
                if abs(direction[0]) > 0.2 and abs(direction[1]) > 0.2:
                    continue
                parts.append("".join(span.get("text", "") for span in line["spans"]))
    return "".join(parts)


def _streams(path: Path) -> bytes:
    doc = pymupdf.open(path)
    try:
        parts = [doc.xref_stream(xref) for xref in range(1, doc.xref_length()) if doc.xref_is_stream(xref)]
    finally:
        doc.close()
    return b"\n".join(parts)


def _image_draws(doc: pymupdf.Document) -> int:
    total = 0
    for page in doc:
        for xref in page.get_contents():
            total += doc.xref_stream(xref).count(b" Do")
    return total


def _make_last_image_transparent(doc: pymupdf.Document, page: pymupdf.Page) -> None:
    xref = page.get_contents()[-1]
    raw = doc.xref_stream(xref)
    doc.update_stream(xref, raw.replace(b"q\n", b"q\n/ca0 gs\n", 1))
    resources = int(doc.xref_get_key(page.xref, "Resources")[1].split()[0])
    doc.xref_set_key(resources, "ExtGState", "<< /ca0 << /ca 0.3 /CA 0.3 >> >>")
