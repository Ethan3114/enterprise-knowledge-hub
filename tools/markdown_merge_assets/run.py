"""多片 Markdown 与图片合并工具：按序拼接 Markdown，图片加片号防重名打包。"""

from __future__ import annotations

import json
import zipfile
from pathlib import Path

from app.cleaning.normalize import _IMAGE
from app.errors import AppError


def _parse_list(raw: object) -> list:
    if raw is None or raw == "":
        return []
    if isinstance(raw, list):
        return raw
    text = str(raw).strip()
    if not text:
        return []
    if text.startswith("["):
        try:
            parsed = json.loads(text)
            if isinstance(parsed, list):
                return parsed
        except Exception:
            pass
    return [text]


def execute(args: dict, ctx) -> dict:
    pieces_raw = _parse_list(args.get("markdown_list"))
    if not pieces_raw:
        raise AppError("markdown_list 不能为空")
    img_groups = _parse_list(args.get("image_groups"))
    stem = str(args.get("filename") or "merged").strip().replace("/", "_") or "merged"

    merged_pieces: list[str] = []
    packed_files: list[tuple[str, Path]] = []

    for index, raw_piece in enumerate(pieces_raw, start=1):
        prefix = f"p{index}"
        text = str(raw_piece or "")
        group = img_groups[index - 1] if index - 1 < len(img_groups) else []
        if isinstance(group, str):
            group = _parse_list(group)
        if isinstance(group, dict):
            group = [group]
        name_map: dict[str, str] = {}
        for item in group or []:
            if not item:
                continue
            path, fname = ctx.read_file(item)
            orig = item.get("originalName") if isinstance(item, dict) else None
            target = fname if fname.startswith(f"{prefix}_") else f"{prefix}_{orig or fname}"
            packed_files.append((target, path))
            if orig:
                name_map[orig] = target
            name_map[fname] = target

        def replace(match):
            alt = match.group(1) or ""
            url = match.group(2) or match.group(3) or ""
            base = Path(url.split("?")[0]).name
            if base and base in name_map:
                return f"![{alt}](images/{name_map[base]})"
            return match.group(0)

        rewritten = _IMAGE.sub(replace, text).strip()
        if rewritten:
            merged_pieces.append(rewritten)

    combined = "\n\n".join(merged_pieces).strip()
    if not combined:
        raise AppError("合并后没有有效内容")

    md_path = ctx.work_dir / f"{stem}.md"
    md_path.write_text(combined, encoding="utf-8")
    merged_file = ctx.save_file(f"{stem}.md", md_path)

    images_zip = {}
    if packed_files:
        zip_path = ctx.work_dir / f"{stem}_images.zip"
        seen_names: set[str] = set()
        with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as pkg:
            for target, src in packed_files:
                if target in seen_names:
                    continue
                seen_names.add(target)
                pkg.write(src, arcname=f"images/{target}")
        images_zip = ctx.save_file(f"{stem}_images.zip", zip_path)

    return {
        "merged_markdown": combined,
        "merged_file": merged_file,
        "images_zip": images_zip,
        "image_count": len(packed_files),
        "char_count": len(combined),
        "summary": f"已合并 {len(merged_pieces)} 片，共 {len(combined)} 字，保留图片 {len(packed_files)} 张。",
    }
