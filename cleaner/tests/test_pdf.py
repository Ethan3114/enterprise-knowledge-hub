import pymupdf
import pytest

from extract_pdf import PdfRejected, ensure_readable
from pipeline import CleanError, clean_file, clean_sample, search_job


def _page(document, lines: list[str], footer: str = "PAGEFOOT"):
    page = document.new_page()
    top = 72
    for line in lines:
        page.insert_text((72, top), line, fontsize=12, fontname="helv")
        top += 18
    page.insert_text((72, 780), footer, fontsize=10, fontname="helv")
    return page


def _draw_table(page):
    rows = [["No", "Item", "Rule"], ["1", "Test", "Plan"], ["2", "Check", ""]]
    widths = [40, 80, 80]
    row_height = 22
    y = 160
    for row in rows:
        x = 72
        for index, cell in enumerate(row):
            rect = pymupdf.Rect(x, y, x + widths[index], y + row_height)
            page.draw_rect(rect, color=(0, 0, 0), width=0.8)
            page.insert_textbox(pymupdf.Rect(x + 2, y + 4, x + widths[index] - 2, y + row_height - 2), cell, fontsize=9, fontname="helv")
            x += widths[index]
        y += row_height


def test_pdf_keeps_figure_and_table_and_drops_repeated_footer(tmp_path):
    pdf_path = tmp_path / "demo.pdf"
    document = pymupdf.open()
    _page(document, ["COVER"])
    _page(document, ["1 General", "Keep this sentence."])
    page = _page(document, ["1 General"])
    _draw_table(page)
    page.insert_text((72, 250), "Fig 1 node", fontsize=11, fontname="helv")
    pixmap = pymupdf.Pixmap(pymupdf.csRGB, pymupdf.IRect(0, 0, 80, 48), 0)
    pixmap.set_rect(pixmap.irect, (20, 90, 160))
    figure = tmp_path / "fig.png"
    pixmap.save(figure)
    page.insert_image(pymupdf.Rect(72, 260, 152, 308), filename=str(figure))
    _page(document, ["Tail page stays."])
    document.save(pdf_path)
    document.close()

    result = clean_file(pdf_path, "pdftest")
    text = "\n".join(chunk["content"] for chunk in result["chunks"])
    assert "PAGEFOOT" not in text
    assert "COVER" not in text
    assert "Keep this sentence." in text
    assert "Item：Test" in text
    assert "Rule：/" in text
    assert result["stats"]["images"] >= 1
    image_hits = search_job("pdftest", "Fig 1 node")
    assert image_hits["hits"]
    assert image_hits["hits"][0]["images"]
    assert "配图：" in image_hits["modelContext"]


def test_locked_pdf_is_refused(tmp_path):
    plain = tmp_path / "plain.pdf"
    locked = tmp_path / "locked.pdf"
    document = pymupdf.open()
    document.new_page().insert_text((72, 72), "secret body", fontname="helv")
    document.save(plain)
    document.close()
    document = pymupdf.open(plain)
    document.save(locked, encryption=pymupdf.PDF_ENCRYPT_AES_256, user_pw="secret", owner_pw="secret")
    document.close()
    with pytest.raises(PdfRejected):
        ensure_readable(locked)
    with pytest.raises(CleanError, match="密码"):
        clean_file(locked, "lockedtest")


def test_sample_recall_keeps_table_columns_and_image():
    clean_sample("sampledemo")
    image_hits = search_job("sampledemo", "节点大样")
    assert image_hits["hits"][0]["images"]
    assert "配图：节点大样" in image_hits["modelContext"]
    row = search_job("sampledemo", "检试验")
    assert row["hits"][0]["kind"] == "table_row"
    assert "相关内容：检试验" in row["hits"][0]["content"]
    assert "允许偏差" not in row["hits"][0]["content"]
    assert "相关内容：检试验" in row["modelContext"]
    blank = search_job("sampledemo", "验收内容")
    assert "相关要求：/" in blank["hits"][0]["content"]
    tilde = search_job("sampledemo", "r~")
    assert "r~" in tilde["hits"][0]["content"]
    assert "后半句" not in tilde["hits"][0]["content"]
