"""原生应用包（ZIP）的安全打包与解包。

应用包格式约束：
1. 根目录必须包含 app.yaml；
2. assets/ 目录只允许存放 app.yaml 实际声明或测试用例引用的本地附件；
3. 严禁越界路径（..、绝对路径、反斜杠、空字节）、符号链接、ZIP 炸弹或超限文件；
4. 绝不自动执行包内任何内容，也不打包凭据、运行记录或知识库原文。
"""

from __future__ import annotations

import hashlib
import io
import posixpath
import stat
import zipfile
from pathlib import Path
from typing import Any

from .dsl_schema import diag, dump_dsl_yaml, parse_dsl_yaml

MAX_ZIP_BYTES = 20 * 1024 * 1024
MAX_UNCOMPRESSED_BYTES = 30 * 1024 * 1024
MAX_SINGLE_FILE_BYTES = 10 * 1024 * 1024
MAX_ZIP_ENTRIES = 64
MAX_COMPRESSION_RATIO = 100
FORBIDDEN_ASSET_SUFFIXES = {".exe", ".dll", ".so", ".dylib", ".sh", ".zsh", ".bat", ".cmd", ".ps1"}


def _is_symlink(info: zipfile.ZipInfo) -> bool:
    mode = info.external_attr >> 16
    return stat.S_ISLNK(mode)


def _validate_zip_member_path(name: str) -> str | None:
    """校验 ZIP 条目路径；不安全时返回中文错误原因，安全时返回 None。"""
    if not name or "\x00" in name:
        return "压缩包内包含空路径或非法空字节"
    if "\\" in name:
        return f"压缩包条目「{name}」包含反斜杠，仅允许 POSIX 相对路径"
    if name.startswith("/") or name.startswith("~"):
        return f"压缩包条目「{name}」使用了绝对路径，已拒绝"
    parts = name.split("/")
    if any(part in ("..", ".") for part in parts if part != ""):
        return f"压缩包条目「{name}」包含越界路径段，已拒绝"
    norm = posixpath.normpath(name)
    if norm == "app.yaml":
        return None
    if norm == "assets" and name.endswith("/"):
        return None
    if norm.startswith("assets/"):
        suffix = posixpath.splitext(norm)[1].lower()
        if suffix in FORBIDDEN_ASSET_SUFFIXES:
            return f"压缩包附件「{name}」是可执行脚本或二进制文件，禁止打包或导入"
        return None
    return f"压缩包包含未授权路径「{name}」，根目录只允许 app.yaml，附件只允许位于 assets/ 下"


def declared_asset_paths(document: dict[str, Any]) -> set[str]:
    """收集 app.yaml 显式声明以及测试引用的本地附件相对路径。"""
    paths: set[str] = set()
    for item in document.get("assets") or []:
        path = str(item.get("path") or "").strip()
        if path:
            paths.add(path)
    for case in document.get("tests") or []:
        for path in case.get("uploadAssets") or []:
            clean = str(path or "").strip()
            if clean:
                paths.add(clean)
    return paths


def read_package_bytes(data: bytes) -> tuple[str, dict[str, bytes], list[dict[str, Any]]]:
    """安全读取应用包字节流。返回 (app_yaml_text, assets_map, diagnostics)。"""
    if len(data) > MAX_ZIP_BYTES:
        return "", {}, [
            diag(
                f"应用包体积超过上限（最大 {MAX_ZIP_BYTES // (1024 * 1024)} MB）",
                code="package.too_large",
                hint="请仅打包应用实际引用的小型本地附件，勿打包知识库原文或大文件",
            )
        ]
    try:
        zf = zipfile.ZipFile(io.BytesIO(data), "r")
    except zipfile.BadZipFile:
        return "", {}, [diag("文件不是合法的 ZIP 应用包", code="package.invalid_zip", hint="请上传有效的 .zip 应用包或单文件 app.yaml")]

    diagnostics: list[dict[str, Any]] = []
    yaml_text = ""
    assets: dict[str, bytes] = {}
    total_uncompressed = 0

    with zf:
        infos = zf.infolist()
        if len(infos) > MAX_ZIP_ENTRIES:
            return "", {}, [
                diag(
                    f"应用包条目数量过多（{len(infos)} > {MAX_ZIP_ENTRIES}）",
                    code="package.too_many_entries",
                    hint="请只保留 app.yaml 与实际引用的 assets/ 附件",
                )
            ]

        seen_names: set[str] = set()
        for info in infos:
            name = info.filename
            if _is_symlink(info):
                diagnostics.append(
                    diag(
                        f"应用包包含符号链接「{name}」，已拒绝",
                        path=name,
                        code="package.symlink_forbidden",
                        hint="请删除符号链接后重新打包",
                    )
                )
                continue
            path_err = _validate_zip_member_path(name)
            if path_err:
                diagnostics.append(diag(path_err, path=name, code="package.unsafe_path", hint="仅保留根目录 app.yaml 与 assets/ 下附件"))
                continue
            if info.is_dir():
                continue
            norm = posixpath.normpath(name)
            if norm in seen_names:
                diagnostics.append(diag(f"应用包存在重复条目「{norm}」", path=norm, code="package.duplicate_entry"))
                continue
            seen_names.add(norm)

            if info.file_size > MAX_SINGLE_FILE_BYTES:
                diagnostics.append(
                    diag(
                        f"应用包条目「{norm}」超过单文件大小上限（{MAX_SINGLE_FILE_BYTES // (1024 * 1024)} MB）",
                        path=norm,
                        code="package.file_too_large",
                    )
                )
                continue
            if info.compress_size > 0 and (info.file_size / info.compress_size) > MAX_COMPRESSION_RATIO and info.file_size > 1024 * 1024:
                diagnostics.append(
                    diag(
                        f"应用包条目「{norm}」压缩比异常，疑似 ZIP 炸弹，已拒绝",
                        path=norm,
                        code="package.zip_bomb",
                    )
                )
                continue

            # 流式限额读取，防止伪造 header 中的 file_size
            with zf.open(info, "r") as stream:
                raw = stream.read(MAX_SINGLE_FILE_BYTES + 1)
            if len(raw) > MAX_SINGLE_FILE_BYTES:
                diagnostics.append(diag(f"应用包条目「{norm}」实际体积超过上限", path=norm, code="package.file_too_large"))
                continue
            total_uncompressed += len(raw)
            if total_uncompressed > MAX_UNCOMPRESSED_BYTES:
                return "", {}, [
                    diag(
                        f"应用包解压后总大小超过上限（{MAX_UNCOMPRESSED_BYTES // (1024 * 1024)} MB）",
                        code="package.total_too_large",
                    )
                ]

            if norm == "app.yaml":
                try:
                    yaml_text = raw.decode("utf-8")
                except UnicodeDecodeError:
                    diagnostics.append(diag("app.yaml 必须是 UTF-8 编码文本", path="app.yaml", code="package.encoding"))
            else:
                assets[norm] = raw

    if diagnostics:
        return "", {}, diagnostics
    if not yaml_text:
        return "", {}, [diag("应用包根目录缺少 app.yaml", path="app.yaml", code="package.missing_yaml", hint="请确保 ZIP 根目录直接包含 app.yaml")]

    # 校验 assets 与 app.yaml 声明的一致性（拒绝未引用多余文件 & 缺失声明附件）
    doc, _, parse_diags = parse_dsl_yaml(yaml_text)
    if not parse_diags:
        declared = declared_asset_paths(doc)
        extra_files = sorted(set(assets) - declared)
        missing_files = sorted(declared - set(assets))
        for item in extra_files:
            diagnostics.append(
                diag(
                    f"应用包内存在未被 app.yaml 声明或引用的文件「{item}」",
                    path=item,
                    code="package.unreferenced_asset",
                    hint="assets/ 只允许存放应用实际引用的附件，请删除无关文件或在 app.yaml 的 assets 中声明",
                )
            )
        for item in missing_files:
            diagnostics.append(
                diag(
                    f"app.yaml 引用了附件「{item}」，但应用包中缺少该文件",
                    path=item,
                    code="package.missing_asset",
                    hint="请将该附件打包到 assets/ 对应路径，或从 app.yaml 中移除引用",
                )
            )
        # 若声明了 sha256，校验完整性
        for entry in doc.get("assets") or []:
            expected_sha = entry.get("sha256")
            rel = entry.get("path")
            if expected_sha and rel in assets:
                actual_sha = hashlib.sha256(assets[rel]).hexdigest()
                if actual_sha != expected_sha:
                    diagnostics.append(
                        diag(
                            f"附件「{rel}」的 sha256 校验不一致",
                            path=rel,
                            code="package.checksum_mismatch",
                            hint="请重新打包以更新附件摘要",
                        )
                    )
    return yaml_text, assets, diagnostics


def build_package_bytes(yaml_text: str, assets: dict[str, bytes] | None = None) -> bytes:
    """将标准化 app.yaml 与实际引用的附件打成安全 ZIP 字节流。"""
    assets = assets or {}
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("app.yaml", yaml_text.encode("utf-8"))
        for rel_path in sorted(assets):
            err = _validate_zip_member_path(rel_path)
            if err:
                raise ValueError(err)
            raw = assets[rel_path]
            if len(raw) > MAX_SINGLE_FILE_BYTES:
                raise ValueError(f"附件「{rel_path}」超过单文件大小上限")
            zf.writestr(rel_path, raw)
    return buf.getvalue()


def pack_from_directory(yaml_path: Path, out_zip: Path) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """从本地 app.yaml（及其同级 assets/）安全打包为 ZIP 文件。"""
    if not yaml_path.is_file():
        return {}, [diag(f"找不到文件：{yaml_path}", code="file.not_found")]
    yaml_text = yaml_path.read_text(encoding="utf-8")
    doc, _, diags = parse_dsl_yaml(yaml_text)
    if diags:
        return {}, diags

    base_dir = yaml_path.parent.resolve()
    declared = sorted(declared_asset_paths(doc))
    assets_bytes: dict[str, bytes] = {}
    asset_meta: dict[str, str] = {}
    for rel in declared:
        target = (base_dir / rel).resolve()
        try:
            target.relative_to(base_dir)
        except ValueError:
            return {}, [diag(f"附件路径「{rel}」越出应用目录", path=rel, code="package.unsafe_path")]
        if target.is_symlink():
            return {}, [diag(f"附件「{rel}」不能是符号链接", path=rel, code="package.symlink_forbidden")]
        if not target.is_file():
            return {}, [diag(f"找不到声明的附件文件：{rel}", path=rel, code="package.missing_asset")]
        raw = target.read_bytes()
        if len(raw) > MAX_SINGLE_FILE_BYTES:
            return {}, [diag(f"附件「{rel}」超过单文件大小上限", path=rel, code="package.file_too_large")]
        assets_bytes[rel] = raw
        asset_meta[rel] = hashlib.sha256(raw).hexdigest()

    # 若 app.yaml 写了 assets 列表，更新其 sha256 方便解包校验
    if doc.get("assets"):
        for entry in doc["assets"]:
            if entry["path"] in asset_meta:
                entry["sha256"] = asset_meta[entry["path"]]
        yaml_text = dump_dsl_yaml(doc)

    raw_zip = build_package_bytes(yaml_text, assets_bytes)
    if len(raw_zip) > MAX_ZIP_BYTES:
        return {}, [diag("生成的应用包超过体积上限", code="package.too_large")]
    out_zip.parent.mkdir(parents=True, exist_ok=True)
    out_zip.write_bytes(raw_zip)
    return {
        "packagePath": str(out_zip),
        "sizeBytes": len(raw_zip),
        "assetCount": len(assets_bytes),
        "assets": sorted(assets_bytes),
    }, []


def unpack_to_directory(zip_path: Path, out_dir: Path) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """将 ZIP 应用包安全解压到指定目录（严禁越界写文件）。"""
    if not zip_path.is_file():
        return {}, [diag(f"找不到应用包：{zip_path}", code="file.not_found")]
    yaml_text, assets, diags = read_package_bytes(zip_path.read_bytes())
    if diags:
        return {}, diags
    out_dir.mkdir(parents=True, exist_ok=True)
    root = out_dir.resolve()
    (root / "app.yaml").write_text(yaml_text, encoding="utf-8")
    written: list[str] = ["app.yaml"]
    for rel, raw in sorted(assets.items()):
        dest = (root / rel).resolve()
        dest.relative_to(root)
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(raw)
        written.append(rel)
    return {"outputDir": str(root), "files": written}, []
