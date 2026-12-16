"""按画面特征去掉 PDF 里的水印，另存新文件。

不看固定句子，也不卡死某个角度。只处理还能单独拆开的对象：

- 斜向文字：方向离开横排、竖排
- 每页重复的浅色或半透明横排文字
- 名字里带 Watermark / 水印 的可选图层
- 注释类型就是 Watermark 的批注
- 多数页面上重复出现的半透明小图
- 单独一层（Form）里的上述内容

不处理图章、已经变成线条的字、印进扫描图里的水印。
竖排正文、黑色的页眉页脚留着。原件不改。
"""

from __future__ import annotations

import math
import sys
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path

import pymupdf


@dataclass
class _Tok:
    start: int
    end: int
    kind: str
    text: str
    number: float | None = None
    raw: bytes = b""


@dataclass
class _Mat:
    a: float = 1.0
    b: float = 0.0
    c: float = 0.0
    d: float = 1.0
    e: float = 0.0
    f: float = 0.0

    def mul(self, other: "_Mat") -> "_Mat":
        """左边乘上 other，对应 PDF 里「新矩阵 × 当前矩阵」。"""
        return _Mat(
            self.a * other.a + self.c * other.b,
            self.b * other.a + self.d * other.b,
            self.a * other.c + self.c * other.d,
            self.b * other.c + self.d * other.d,
            self.a * other.e + self.c * other.f + self.e,
            self.b * other.e + self.d * other.f + self.f,
        )

    @property
    def area(self) -> float:
        return math.hypot(self.a, self.b) * math.hypot(self.c, self.d)


@dataclass
class _Ink:
    fill: tuple[float, ...] = (0.0,)
    ca: float = 1.0
    ca_stroke: float = 1.0
    ctm: _Mat = field(default_factory=_Mat)


@dataclass
class _Resources:
    graphics: dict[str, tuple[float, float]] = field(default_factory=dict)
    watermark_layers: set[str] = field(default_factory=set)
    images: dict[str, int] = field(default_factory=dict)
    forms: dict[str, int] = field(default_factory=dict)


@dataclass
class _Hit:
    xref: int
    start: int
    end: int
    pages: set[int]


def strip_watermarks(source: Path, dest: Path) -> dict:
    """读 source，去掉认得出的水印，写到 dest。"""
    if not source.is_file():
        raise FileNotFoundError(source)
    if dest.resolve() == source.resolve():
        raise ValueError("不能覆盖原件，请换一个新文件名。")
    dest.parent.mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open(source)
    page_count = doc.page_count
    deletions: dict[int, list[tuple[int, int]]] = defaultdict(list)
    pale: dict[bytes, list[_Hit]] = defaultdict(list)
    images: dict[int, list[_Hit]] = defaultdict(list)
    counts = {"slantedBlocks": 0, "paleBlocks": 0, "layers": 0, "annotations": 0, "images": 0}
    try:
        form_pages: dict[int, set[int]] = defaultdict(set)
        form_res: dict[int, _Resources] = {}
        for index, page in enumerate(doc):
            resources = _page_resources(doc, page)
            for xref in page.get_contents():
                _scan_stream(
                    doc.xref_stream(xref),
                    xref,
                    {index},
                    resources,
                    page.rect.width * page.rect.height,
                    deletions,
                    pale,
                    images,
                    form_pages,
                    counts,
                )
        seen: set[int] = set()
        while True:
            pending = [xref for xref in form_pages if xref not in seen]
            if not pending:
                break
            for xref in pending:
                seen.add(xref)
                if xref not in form_res:
                    form_res[xref] = _resources_of(doc, xref)
                _scan_stream(
                    doc.xref_stream(xref) if doc.xref_is_stream(xref) else b"",
                    xref,
                    set(form_pages[xref]),
                    form_res[xref],
                    595 * 842,
                    deletions,
                    pale,
                    images,
                    form_pages,
                    counts,
                )
        for payload, hits in pale.items():
            pages = set().union(*(hit.pages for hit in hits)) if hits else set()
            if _repeats(pages, page_count):
                counts["paleBlocks"] += len(hits)
                for hit in hits:
                    deletions[hit.xref].append((hit.start, hit.end))
        for image_xref, hits in images.items():
            pages = set().union(*(hit.pages for hit in hits)) if hits else set()
            placements = sum(len(hit.pages) for hit in hits)
            if _repeats(pages, page_count) or placements >= 4:
                counts["images"] += len(hits)
                for hit in hits:
                    deletions[hit.xref].append((hit.start, hit.end))
        for xref, ranges in deletions.items():
            if not ranges or not doc.xref_is_stream(xref):
                continue
            doc.update_stream(xref, _cut(doc.xref_stream(xref), ranges))
        for page in doc:
            counts["annotations"] += _drop_watermark_annots(doc, page)
        doc.save(dest, garbage=4, deflate=True)
    finally:
        doc.close()
    counts.update(pageCount=page_count, output=str(dest))
    return counts


def strip_slanted_text(source: Path, dest: Path) -> dict:
    """旧名字。现在同样会处理浅色字、水印图层、水印注释和半透明小图。"""
    return strip_watermarks(source, dest)


def _repeats(pages: set[int], page_count: int) -> bool:
    """至少两页，并且盖住一半以上的页，才当成每页都有的水印。"""
    if page_count <= 0 or len(pages) < 2:
        return False
    return len(pages) / page_count >= 0.5


def _scan_stream(
    data: bytes,
    xref: int,
    pages: set[int],
    resources: _Resources,
    page_area: float,
    deletions: dict[int, list[tuple[int, int]]],
    pale: dict[bytes, list[_Hit]],
    images: dict[int, list[_Hit]],
    form_pages: dict[int, set[int]],
    counts: dict[str, int],
) -> None:
    if not data or not pages:
        return
    tokens = _tokenize(data)
    ink = _Ink()
    stack: list[_Ink] = []
    text = _Mat()
    block_start: int | None = None
    shows: list[tuple[bool, bool, bytes]] = []
    payload: list[bytes] = []
    last_name: _Tok | None = None
    layers: list[int | None] = []
    numbers: list[float] = []

    def flush_show(op_end: int) -> None:
        del op_end
        if block_start is None:
            return
        slanted = _is_slanted(ink.ctm.mul(text))
        pale_ink = _is_pale(ink)
        shows.append((slanted, pale_ink, b"".join(payload)))
        payload.clear()

    for token in tokens:
        if token.kind == "num":
            numbers.append(token.number or 0.0)
            continue
        if token.kind == "name":
            last_name = token
            continue
        if token.kind in {"string", "hex"}:
            payload.append(token.raw)
            continue
        op = token.text
        if op == "q":
            stack.append(_copy_ink(ink))
        elif op == "Q" and stack:
            ink = stack.pop()
        elif op == "cm" and len(numbers) >= 6:
            ink.ctm = _Mat(*numbers[-6:]).mul(ink.ctm)
        elif op == "BT":
            text = _Mat()
            block_start = token.start
            shows = []
            payload = []
        elif op == "Tm" and len(numbers) >= 6:
            text = _Mat(*numbers[-6:])
        elif op == "rg" and len(numbers) >= 3:
            ink.fill = tuple(numbers[-3:])
        elif op == "g" and len(numbers) >= 1:
            ink.fill = (numbers[-1],)
        elif op == "gs" and last_name and last_name.text in resources.graphics:
            ink.ca, ink.ca_stroke = resources.graphics[last_name.text]
        elif op == "BDC":
            layers.append(_layer_start(tokens, token, resources))
        elif op == "EMC" and layers:
            start = layers.pop()
            if start is not None:
                deletions[xref].append((start, token.end))
                counts["layers"] += 1
        elif op in {"Tj", "TJ", "'", '"'}:
            flush_show(token.end)
        elif op == "ET" and block_start is not None:
            _close_text_block(xref, pages, block_start, token.end, shows, deletions, pale, counts)
            block_start = None
            shows = []
        elif op == "Do" and last_name is not None:
            _see_xobject(
                last_name,
                token,
                xref,
                pages,
                ink,
                resources,
                page_area,
                images,
                form_pages,
            )
        if token.kind == "op":
            numbers.clear()
            if op not in {"BDC", "gs", "Do"}:
                last_name = None


def _close_text_block(
    xref: int,
    pages: set[int],
    start: int,
    end: int,
    shows: list[tuple[bool, bool, bytes]],
    deletions: dict[int, list[tuple[int, int]]],
    pale: dict[bytes, list[_Hit]],
    counts: dict[str, int],
) -> None:
    if not shows:
        return
    if all(item[0] for item in shows):
        deletions[xref].append((start, end))
        counts["slantedBlocks"] += 1
        return
    if any(item[0] for item in shows) or not all(item[1] for item in shows):
        return
    payload = b"".join(item[2] for item in shows)
    if len(payload) < 4:
        return
    pale[payload].append(_Hit(xref, start, end, set(pages)))


def _see_xobject(
    name: _Tok,
    do: _Tok,
    xref: int,
    pages: set[int],
    ink: _Ink,
    resources: _Resources,
    page_area: float,
    images: dict[int, list[_Hit]],
    form_pages: dict[int, set[int]],
) -> None:
    if name.text in resources.forms:
        form_pages[resources.forms[name.text]].update(pages)
        return
    image = resources.images.get(name.text)
    if image is None or page_area <= 0:
        return
    if not _is_pale(ink):
        return
    if ink.ctm.area / page_area > 0.3:
        return
    images[image].append(_Hit(xref, name.start, do.end, set(pages)))


def _layer_start(tokens: list[_Tok], bdc: _Tok, resources: _Resources) -> int | None:
    position = next(i for i, token in enumerate(tokens) if token is bdc)
    if position < 2:
        return None
    prop = tokens[position - 1]
    marker = tokens[position - 2]
    if prop.kind == "name" and marker.kind == "name" and marker.text == "/OC" and prop.text in resources.watermark_layers:
        return marker.start
    return None


def _is_slanted(matrix: _Mat) -> bool:
    """离开 0°、90°、180°、270° 超过 8° 算斜向。竖排正文不会被删。"""
    angle = math.degrees(math.atan2(matrix.b, matrix.a))
    nearest = round(angle / 90.0) * 90.0
    return abs(angle - nearest) > 8.0


def _is_pale(ink: _Ink) -> bool:
    """浅色，或者透明度已经低到能看成水印。"""
    if ink.ca <= 0.6 or ink.ca_stroke <= 0.6:
        return True
    if len(ink.fill) == 1:
        return ink.fill[0] >= 0.75
    if len(ink.fill) >= 3:
        return min(ink.fill[:3]) >= 0.75
    return False


def _copy_ink(ink: _Ink) -> _Ink:
    return _Ink(ink.fill, ink.ca, ink.ca_stroke, _Mat(ink.ctm.a, ink.ctm.b, ink.ctm.c, ink.ctm.d, ink.ctm.e, ink.ctm.f))


def _cut(data: bytes, ranges: list[tuple[int, int]]) -> bytes:
    merged: list[list[int]] = []
    for start, end in sorted(ranges):
        if start >= end:
            continue
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    for start, end in reversed(merged):
        data = data[:start] + data[end:]
    return data


def _drop_watermark_annots(doc: pymupdf.Document, page: pymupdf.Page) -> int:
    removed = 0
    for annot in list(page.annots() or []):
        kind = doc.xref_get_key(annot.xref, "Subtype")[1]
        if kind == "/Watermark":
            page.delete_annot(annot)
            removed += 1
    return removed


def _page_resources(doc: pymupdf.Document, page: pymupdf.Page) -> _Resources:
    found = _resources_of(doc, page.xref)
    if found.graphics or found.watermark_layers or found.images or found.forms:
        return found
    parent = doc.xref_get_key(page.xref, "Parent")
    if parent[0] == "xref":
        return _resources_of(doc, int(parent[1].split()[0]))
    return found


def _resources_of(doc: pymupdf.Document, owner: int) -> _Resources:
    kind, value = doc.xref_get_key(owner, "Resources")
    if kind == "xref":
        return _object_resources(doc, int(value.split()[0]))
    if kind == "dict":
        return _resources_from_dict(doc, _parse_dict(value))
    return _object_resources(doc, owner)


def _object_resources(doc: pymupdf.Document, xref: int) -> _Resources:
    found = _Resources()
    for key, target in (("ExtGState", "graphics"), ("Properties", "layers"), ("XObject", "xobjects")):
        del target
        kind, value = doc.xref_get_key(xref, key)
        if kind == "null":
            continue
        parsed = _parse_dict(value) if kind == "dict" else {}
        if kind == "xref":
            parsed = _dict_from_xref(doc, int(value.split()[0]))
        if key == "ExtGState":
            found.graphics.update(_graphics(doc, parsed))
        elif key == "Properties":
            found.watermark_layers.update(_watermark_layers(doc, parsed))
        elif key == "XObject":
            images, forms = _xobjects(doc, parsed)
            found.images.update(images)
            found.forms.update(forms)
    return found


def _resources_from_dict(doc: pymupdf.Document, parsed: dict) -> _Resources:
    found = _Resources()
    graphics = parsed.get("/ExtGState")
    if isinstance(graphics, dict):
        found.graphics.update(_graphics(doc, graphics))
    layers = parsed.get("/Properties")
    if isinstance(layers, dict):
        found.watermark_layers.update(_watermark_layers(doc, layers))
    xobjects = parsed.get("/XObject")
    if isinstance(xobjects, dict):
        images, forms = _xobjects(doc, xobjects)
        found.images.update(images)
        found.forms.update(forms)
    return found


def _dict_from_xref(doc: pymupdf.Document, xref: int) -> dict:
    parsed: dict = {}
    for key in doc.xref_get_keys(xref):
        kind, value = doc.xref_get_key(xref, key)
        name = key if key.startswith("/") else f"/{key}"
        if kind == "xref":
            parsed[name] = ("ref", int(value.split()[0]))
        elif kind == "dict":
            parsed[name] = _parse_dict(value)
        elif kind in {"real", "int"}:
            parsed[name] = ("num", float(value))
        elif kind == "name":
            parsed[name] = ("name", value if value.startswith("/") else f"/{value}")
        elif kind == "string":
            parsed[name] = ("str", value)
    return parsed


def _graphics(doc: pymupdf.Document, parsed: dict) -> dict[str, tuple[float, float]]:
    found: dict[str, tuple[float, float]] = {}
    for name, value in parsed.items():
        key = name if name.startswith("/") else f"/{name}"
        fill, stroke = 1.0, 1.0
        if isinstance(value, dict):
            fill = _num(value.get("/ca"), 1.0)
            stroke = _num(value.get("/CA"), 1.0)
        elif isinstance(value, tuple) and value[0] == "ref":
            fill = _key_num(doc, value[1], "ca", 1.0)
            stroke = _key_num(doc, value[1], "CA", 1.0)
        found[key] = (fill, stroke)
    return found


def _watermark_layers(doc: pymupdf.Document, parsed: dict) -> set[str]:
    found: set[str] = set()
    for name, value in parsed.items():
        key = name if name.startswith("/") else f"/{name}"
        label = ""
        if isinstance(value, tuple) and value[0] == "ref":
            kind, raw = doc.xref_get_key(value[1], "Type")
            if kind == "name" and raw not in {"/OCG", "OCG"}:
                continue
            label = doc.xref_get_key(value[1], "Name")[1]
        elif isinstance(value, dict):
            raw_name = value.get("/Name")
            label = raw_name[1] if isinstance(raw_name, tuple) else str(raw_name or "")
        if _watermark_name(label):
            found.add(key)
    return found


def _xobjects(doc: pymupdf.Document, parsed: dict) -> tuple[dict[str, int], dict[str, int]]:
    images: dict[str, int] = {}
    forms: dict[str, int] = {}
    for name, value in parsed.items():
        if not (isinstance(value, tuple) and value[0] == "ref"):
            continue
        key = name if name.startswith("/") else f"/{name}"
        xref = value[1]
        kind = doc.xref_get_key(xref, "Subtype")[1]
        if kind in {"/Image", "Image"}:
            images[key] = xref
        elif kind in {"/Form", "Form"}:
            forms[key] = xref
    return images, forms


def _watermark_name(label: str) -> bool:
    text = label.strip().strip("()")
    folded = text.casefold()
    return "watermark" in folded or "水印" in text


def _num(value: object, default: float) -> float:
    if isinstance(value, tuple) and value and value[0] == "num":
        return float(value[1])
    return default


def _key_num(doc: pymupdf.Document, xref: int, key: str, default: float) -> float:
    kind, value = doc.xref_get_key(xref, key)
    if kind in {"real", "int"}:
        return float(value)
    return default


def _parse_dict(text: str) -> dict:
    value, _index = _parse_value(text.strip(), 0)
    return value if isinstance(value, dict) else {}


def _parse_value(text: str, index: int):
    index = _skip_ws(text, index)
    if index >= len(text):
        return None, index
    if text.startswith("<<", index):
        return _parse_dict_at(text, index)
    if text[index] == "[":
        return _parse_array(text, index)
    if text[index] == "/":
        return _parse_name(text, index)
    if text[index] == "(":
        return _parse_string(text, index)
    if text[index] in "+-.0123456789":
        return _parse_number(text, index)
    return None, index + 1


def _parse_dict_at(text: str, index: int):
    index += 2
    found: dict = {}
    while index < len(text):
        index = _skip_ws(text, index)
        if text.startswith(">>", index):
            return found, index + 2
        name, index = _parse_name(text, index)
        value, index = _parse_value(text, index)
        if isinstance(name, tuple):
            found[name[1]] = value
    return found, index


def _parse_array(text: str, index: int):
    index += 1
    found = []
    while index < len(text):
        index = _skip_ws(text, index)
        if index < len(text) and text[index] == "]":
            return found, index + 1
        value, index = _parse_value(text, index)
        found.append(value)
    return found, index


def _parse_name(text: str, index: int):
    start = index
    index += 1
    while index < len(text) and text[index] not in "\x00 \t\r\n\f()<>[]{}/%":
        index += 1
    return ("name", text[start:index]), index


def _parse_string(text: str, index: int):
    start = index
    depth = 1
    index += 1
    while index < len(text) and depth:
        if text[index] == "\\":
            index += 2
            continue
        if text[index] == "(":
            depth += 1
        elif text[index] == ")":
            depth -= 1
        index += 1
    return ("str", text[start:index]), index


def _parse_number(text: str, index: int):
    start = index
    index += 1
    while index < len(text) and text[index] in "0123456789.":
        index += 1
    number = float(text[start:index])
    probe = _skip_ws(text, index)
    gen_end = probe
    while gen_end < len(text) and text[gen_end].isdigit():
        gen_end += 1
    if gen_end > probe:
        after = _skip_ws(text, gen_end)
        if after < len(text) and text[after] == "R" and (after + 1 == len(text) or text[after + 1] in "\x00 \t\r\n\f()<>[]{}/%"):
            return ("ref", int(number)), after + 1
    return ("num", number), index


def _skip_ws(text: str, index: int) -> int:
    while index < len(text) and text[index] in "\x00 \t\r\n\f":
        index += 1
    return index


def _tokenize(data: bytes) -> list[_Tok]:
    tokens: list[_Tok] = []
    length = len(data)
    index = 0
    while index < length:
        char = data[index]
        if char in b"\x00 \t\r\n\f":
            index += 1
            continue
        if char == ord("%"):
            end = data.find(b"\n", index)
            index = length if end < 0 else end + 1
            continue
        if char == ord("("):
            end = _skip_literal(data, index)
            tokens.append(_Tok(index, end, "string", "", raw=data[index:end]))
            index = end
            continue
        if char == ord("<") and index + 1 < length and data[index + 1] == ord("<"):
            tokens.append(_Tok(index, index + 2, "op", "<<"))
            index += 2
            continue
        if char == ord(">" ) and index + 1 < length and data[index + 1] == ord(">"):
            tokens.append(_Tok(index, index + 2, "op", ">>"))
            index += 2
            continue
        if char == ord("<"):
            end = data.find(b">", index + 1)
            end = length if end < 0 else end + 1
            tokens.append(_Tok(index, end, "hex", "", raw=data[index:end]))
            index = end
            continue
        if char == ord("/"):
            end = index + 1
            while end < length and data[end] not in b"\x00 \t\r\n\f()<>[]{}/%":
                end += 1
            tokens.append(_Tok(index, end, "name", data[index:end].decode("latin-1")))
            index = end
            continue
        if char in b"[]{}":
            tokens.append(_Tok(index, index + 1, "op", chr(char)))
            index += 1
            continue
        if char in b"'":
            tokens.append(_Tok(index, index + 1, "op", "'"))
            index += 1
            continue
        if char == ord('"'):
            tokens.append(_Tok(index, index + 1, "op", '"'))
            index += 1
            continue
        end = index + 1
        while end < length and data[end] not in b"\x00 \t\r\n\f()<>[]{}/%":
            end += 1
        word = data[index:end].decode("latin-1")
        try:
            number = float(word)
        except ValueError:
            tokens.append(_Tok(index, end, "op", word))
        else:
            tokens.append(_Tok(index, end, "num", word, number))
        index = end
    return tokens


def _skip_literal(data: bytes, index: int) -> int:
    depth = 1
    index += 1
    length = len(data)
    while index < length and depth:
        char = data[index]
        if char == ord("\\"):
            index += 2
            continue
        if char == ord("("):
            depth += 1
        elif char == ord(")"):
            depth -= 1
        index += 1
    return index


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("用法：python cleaner/strip_slanted_text.py 原件.pdf 新文件.pdf")
    result = strip_watermarks(Path(sys.argv[1]), Path(sys.argv[2]))
    print(
        f"已处理 {result['pageCount']} 页。"
        f"斜向文字 {result['slantedBlocks']} 段，"
        f"重复浅色文字 {result['paleBlocks']} 段，"
        f"水印图层 {result['layers']} 处，"
        f"水印注释 {result['annotations']} 个，"
        f"半透明小图 {result['images']} 处。"
    )
    print(result["output"])


if __name__ == "__main__":
    main()
