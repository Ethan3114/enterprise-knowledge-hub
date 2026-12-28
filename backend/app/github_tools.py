"""GitHub 溯源工具体系（zhishu.tool/v1）：清单校验、GitHub/本地仓同步、不可变快照与受控执行。

设计原则：
  - 源码唯一真相源在 GitHub（或本仓 Git 提交），网页端只能查看与同步，不能黑盒改代码；
  - 每次注册/同步都锁定不可变 commitSha 与内容哈希 codeSha256，生成可直达源码的 GitHub permalink；
  - 执行前校验本地快照哈希，通过 ToolContext 提供节点间文件读写（基于 chat_uploads 权限隔离）与平台密钥库访问。
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import httpx
import yaml

from . import agent_store
from .config import data_dir, files_dir
from .errors import AppError
from .store import now
from .store_tools import KEY_PATTERN, RESERVED_KEYS, get_secret, resolve_tool_credential, secret_value
from .tool_params import clean_parameters
from .tool_registry import get_system_tool
from .uploads import chat_upload_dir

TOOL_SCHEMA_VERSION = "zhishu.tool/v1"
REPO_ROOT = Path(__file__).resolve().parents[2]
_REPO_PATTERN = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
_REF_PATTERN = re.compile(r"^[A-Za-z0-9._/\-]{1,120}$")
_PATH_PATTERN = re.compile(r"^[A-Za-z0-9_.\-/]{1,180}$")
_OUTPUT_TYPES = {"string", "number", "integer", "boolean", "file", "file-list", "array", "object"}
_OUTPUT_NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_]{0,39}$")


def snapshots_root() -> Path:
    root = data_dir() / "github-tools"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _normalize_repo(repo: str) -> str:
    cleaned = str(repo or "").strip()
    cleaned = re.sub(r"^https?://github\.com/", "", cleaned).rstrip("/")
    cleaned = re.sub(r"\.git$", "", cleaned)
    if not _REPO_PATTERN.match(cleaned):
        raise AppError("GitHub 仓库格式应为 owner/repo（例如 Ethan3114/enterprise-knowledge-hub）")
    return cleaned


def _normalize_path(path: str) -> str:
    cleaned = str(path or "").strip().strip("/")
    if not cleaned or ".." in Path(cleaned).parts or not _PATH_PATTERN.match(cleaned):
        raise AppError("工具目录路径不合法（例如 tools/pdf_strip_watermark）")
    return cleaned


def _normalize_ref(ref: str) -> str:
    cleaned = str(ref or "main").strip() or "main"
    if not _REF_PATTERN.match(cleaned) or ".." in cleaned:
        raise AppError("Git 分支、Tag 或 Commit SHA 格式不合法")
    return cleaned


def _local_git_meta() -> tuple[str, str]:
    """读取本机仓库的 GitHub owner/repo 与当前 HEAD commit SHA（容器内回退读 SOURCE_SHA）。"""
    import os

    repo = os.environ.get("ZHISHU_GITHUB_REPO", "").strip()
    sha = os.environ.get("ZHISHU_SOURCE_SHA", "").strip()
    if not repo:
        try:
            url = subprocess.check_output(
                ["git", "remote", "get-url", "origin"], cwd=REPO_ROOT, stderr=subprocess.DEVNULL, text=True
            ).strip()
            match = re.search(r"github\.com[:/]([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+?)(?:\.git)?$", url)
            if match:
                repo = match.group(1)
        except Exception:
            pass
    if not sha:
        try:
            sha = subprocess.check_output(
                ["git", "rev-parse", "HEAD"], cwd=REPO_ROOT, stderr=subprocess.DEVNULL, text=True
            ).strip()
        except Exception:
            pass
    if not sha:
        sha_file = REPO_ROOT / "SOURCE_SHA"
        if sha_file.is_file():
            sha = sha_file.read_text(encoding="utf-8").strip()
    return repo or "Ethan3114/enterprise-knowledge-hub", sha or "0000000000000000000000000000000000000000"


def _compute_sha256(manifest_text: str, code_text: str) -> str:
    digest = hashlib.sha256()
    digest.update(manifest_text.encode("utf-8"))
    digest.update(b"\n---ZHISHU-TOOL---\n")
    digest.update(code_text.encode("utf-8"))
    return digest.hexdigest()


def parse_manifest(manifest_text: str, *, existing_key: str | None = None) -> dict:
    """校验 tool.yaml 清单，返回规范化的元信息、参数表、输出表与密钥声明。"""
    try:
        raw = yaml.safe_load(manifest_text)
    except Exception as error:
        raise AppError(f"tool.yaml 解析失败：{error}") from error
    if not isinstance(raw, dict):
        raise AppError("tool.yaml 必须是键值对象")
    version_tag = str(raw.get("schemaVersion") or "").strip()
    if version_tag != TOOL_SCHEMA_VERSION:
        raise AppError(f"tool.yaml 的 schemaVersion 必须为 {TOOL_SCHEMA_VERSION}")
    key = str(raw.get("key") or "").strip()
    if not KEY_PATTERN.match(key):
        raise AppError("工具 key 只能用小写英文字母、数字和下划线，且以字母开头（2–40 位）")
    if key in RESERVED_KEYS or (get_system_tool(key) is not None and key != existing_key):
        raise AppError(f"工具 key「{key}」已被系统占用")
    name = str(raw.get("name") or "").strip()
    if not name or len(name) > 30:
        raise AppError("工具 name 需要在 1 到 30 个字符之间")
    description = str(raw.get("description") or "").strip()
    if not description or len(description) > 300:
        raise AppError("工具 description 需要在 1 到 300 个字符之间")
    version = str(raw.get("version") or "1.0.0").strip()[:30]
    category = str(raw.get("category") or "业务工具").strip()[:20]
    entrypoint = str(raw.get("entrypoint") or "run.py").strip()
    if "/" in entrypoint or "\\" in entrypoint or not entrypoint.endswith(".py"):
        raise AppError("entrypoint 必须是工具目录内的单个 .py 文件（默认 run.py）")
    parameters = clean_parameters(raw.get("parameters") or [])
    outputs: list[dict] = []
    for item in raw.get("outputs") or []:
        if not isinstance(item, dict):
            raise AppError("outputs 项格式不对")
        oname = str(item.get("name") or "").strip()
        if not _OUTPUT_NAME.match(oname):
            raise AppError(f"输出字段名「{oname}」不合法")
        if any(row["name"] == oname for row in outputs):
            raise AppError(f"输出字段名「{oname}」重复")
        otype = str(item.get("type") or "string").strip()
        if otype not in _OUTPUT_TYPES:
            raise AppError(f"输出字段「{oname}」类型 {otype} 不支持")
        outputs.append({
            "name": oname,
            "type": otype,
            "description": str(item.get("description") or "").strip()[:200],
        })
    secrets: list[dict] = []
    for item in raw.get("secrets") or []:
        if not isinstance(item, dict):
            continue
        sname = str(item.get("name") or "").strip()
        if not sname:
            continue
        secrets.append({
            "name": sname[:40],
            "required": bool(item.get("required", False)),
            "description": str(item.get("description") or "").strip()[:200],
        })
    return {
        "schemaVersion": TOOL_SCHEMA_VERSION,
        "key": key,
        "name": name,
        "version": version,
        "category": category,
        "description": description,
        "entrypoint": entrypoint,
        "sideEffect": bool(raw.get("sideEffect", False)),
        "parameters": parameters,
        "outputs": outputs,
        "secrets": secrets,
    }


def _fetch_from_local(repo: str, path: str, ref: str) -> tuple[str, str, str, str]:
    """从当前项目 Git 仓库读取工具目录并取真实 HEAD commit SHA。"""
    local_dir = (REPO_ROOT / path).resolve()
    try:
        local_dir.relative_to(REPO_ROOT.resolve())
    except ValueError as error:
        raise AppError("工具路径越界") from error
    manifest_file = local_dir / "tool.yaml"
    if not manifest_file.is_file():
        raise AppError(f"在本地仓库找不到 {path}/tool.yaml")
    manifest_text = manifest_file.read_text(encoding="utf-8")
    meta = parse_manifest(manifest_text)
    code_file = local_dir / meta["entrypoint"]
    if not code_file.is_file():
        raise AppError(f"在本地仓库找不到入口文件 {path}/{meta['entrypoint']}")
    code_text = code_file.read_text(encoding="utf-8")
    git_repo, head_sha = _local_git_meta()
    effective_repo = repo or git_repo
    return effective_repo, head_sha, manifest_text, code_text


def _fetch_from_github(
    repo: str, path: str, ref: str, *, github_token: str = "", transport: httpx.BaseTransport | None = None
) -> tuple[str, str, str, str]:
    """通过 GitHub API 锁定 commit SHA 并下载 tool.yaml 与入口代码。"""
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "zhishu-enterprise-hub"}
    if github_token:
        headers["Authorization"] = f"Bearer {github_token}"
    try:
        with httpx.Client(timeout=20, transport=transport, follow_redirects=True) as client:
            commit_res = client.get(f"https://api.github.com/repos/{repo}/commits/{ref}", headers=headers)
            if commit_res.status_code == 404:
                raise AppError(f"在 GitHub 找不到仓库 {repo} 或引用 {ref}")
            if commit_res.status_code != 200:
                raise AppError(f"读取 GitHub 提交失败（HTTP {commit_res.status_code}）")
            commit_sha = str((commit_res.json() or {}).get("sha") or "").strip()
            if not commit_sha:
                raise AppError("GitHub 未返回有效的 commit SHA")

            raw_base = f"https://raw.githubusercontent.com/{repo}/{commit_sha}/{path}"
            m_res = client.get(f"{raw_base}/tool.yaml", headers=headers)
            if m_res.status_code != 200:
                raise AppError(f"在 GitHub 找不到 {path}/tool.yaml（HTTP {m_res.status_code}）")
            manifest_text = m_res.text
            meta = parse_manifest(manifest_text)
            c_res = client.get(f"{raw_base}/{meta['entrypoint']}", headers=headers)
            if c_res.status_code != 200:
                raise AppError(f"在 GitHub 找不到入口代码 {path}/{meta['entrypoint']}（HTTP {c_res.status_code}）")
            code_text = c_res.text
    except AppError:
        raise
    except httpx.HTTPError as error:
        raise AppError(f"连接 GitHub 失败：{error}") from error
    return repo, commit_sha, manifest_text, code_text


def fetch_tool_source(
    *,
    repo: str,
    path: str,
    ref: str = "main",
    source_mode: str = "github",
    github_secret_id: str | None = None,
    existing_key: str | None = None,
    transport: httpx.BaseTransport | None = None,
) -> dict:
    """拉取并校验工具清单与源码，返回完整的溯源元数据与源码文本。"""
    clean_repo = _normalize_repo(repo)
    clean_path = _normalize_path(path)
    clean_ref = _normalize_ref(ref)
    token = secret_value(github_secret_id) if github_secret_id else ""
    if source_mode == "local":
        eff_repo, commit_sha, manifest_text, code_text = _fetch_from_local(clean_repo, clean_path, clean_ref)
    else:
        eff_repo, commit_sha, manifest_text, code_text = _fetch_from_github(
            clean_repo, clean_path, clean_ref, github_token=token, transport=transport
        )
    manifest = parse_manifest(manifest_text, existing_key=existing_key)
    code_sha256 = _compute_sha256(manifest_text, code_text)
    permalink = f"https://github.com/{eff_repo}/blob/{commit_sha}/{clean_path}/{manifest['entrypoint']}"
    manifest_url = f"https://github.com/{eff_repo}/blob/{commit_sha}/{clean_path}/tool.yaml"
    return {
        "manifest": manifest,
        "manifestText": manifest_text,
        "codeText": code_text,
        "source": {
            "type": "github",
            "mode": source_mode,
            "repo": eff_repo,
            "path": clean_path,
            "ref": clean_ref,
            "commitSha": commit_sha,
            "codeSha256": code_sha256,
            "version": manifest["version"],
            "permalink": permalink,
            "manifestUrl": manifest_url,
            "syncedAt": now(),
        },
    }


def write_snapshot(tool_key: str, commit_sha: str, entrypoint: str, manifest_text: str, code_text: str) -> Path:
    """将校验过的源码写入本地不可变快照目录。"""
    snap_dir = snapshots_root() / tool_key / commit_sha
    snap_dir.mkdir(parents=True, exist_ok=True)
    (snap_dir / "tool.yaml").write_text(manifest_text, encoding="utf-8")
    (snap_dir / entrypoint).write_text(code_text, encoding="utf-8")
    return snap_dir


def list_local_catalog() -> list[dict]:
    """扫描当前仓库 tools/*/tool.yaml，供前端一键选择注册。"""
    tools_dir = REPO_ROOT / "tools"
    if not tools_dir.is_dir():
        return []
    repo, sha = _local_git_meta()
    items: list[dict] = []
    for sub in sorted(tools_dir.iterdir()):
        manifest_path = sub / "tool.yaml"
        if not sub.is_dir() or not manifest_path.is_file():
            continue
        try:
            meta = parse_manifest(manifest_path.read_text(encoding="utf-8"))
        except AppError:
            continue
        rel_path = f"tools/{sub.name}"
        items.append({
            "key": meta["key"],
            "name": meta["name"],
            "version": meta["version"],
            "category": meta["category"],
            "description": meta["description"],
            "repo": repo,
            "path": rel_path,
            "ref": "main",
            "commitSha": sha,
            "permalink": f"https://github.com/{repo}/blob/{sha}/{rel_path}/{meta['entrypoint']}",
            "parameters": meta["parameters"],
            "outputs": meta["outputs"],
            "secrets": meta["secrets"],
        })
    return items


def validate_secret_bindings(secret_defs: list[dict], bindings: dict | None) -> dict[str, str]:
    """校验工具密钥绑定：确认引用的密钥存在且用途为 tool。"""
    clean: dict[str, str] = {}
    raw = bindings or {}
    for item in secret_defs:
        name = item["name"]
        secret_id = str(raw.get(name) or "").strip()
        if not secret_id:
            if item.get("required"):
                raise AppError(f"工具需要绑定密钥「{name}」")
            continue
        found = get_secret(secret_id)
        if found is None:
            raise AppError(f"密钥「{name}」绑定的密钥库条目不存在")
        if found["purpose"] != "tool":
            raise AppError("模型服务商的密钥不能用于工具绑定")
        clean[name] = secret_id
    return clean


# ---------- 运行时上下文与节点间文件传递 ----------


def _extract_file_id(file_ref: object) -> str:
    if isinstance(file_ref, dict):
        return str(file_ref.get("id") or file_ref.get("uploadId") or "").strip()
    if isinstance(file_ref, str):
        text = file_ref.strip()
        if not text:
            return ""
        if text.startswith("{"):
            try:
                parsed = json.loads(text)
                if isinstance(parsed, dict):
                    return str(parsed.get("id") or parsed.get("uploadId") or "").strip()
            except Exception:
                pass
        return text
    return ""


class ToolContext:
    """传递给 GitHub 工具 execute(args, ctx) 的受控运行时上下文。"""

    def __init__(
        self,
        *,
        user_id: str | None,
        actor: str,
        secret_bindings: dict[str, str],
        credential_values: dict[str, str] | None = None,
        credential_name: str | None = None,
        work_dir: Path,
    ) -> None:
        self.user_id = user_id or ""
        self.actor = actor
        self._secret_bindings = dict(secret_bindings)
        self._credential_values = dict(credential_values or {})
        self.credential_name = credential_name or ""
        self.work_dir = work_dir
        self._resolved_secrets: list[str] = []

    def get_secret(self, name: str) -> str:
        if name in self._credential_values and self._credential_values[name]:
            val = self._credential_values[name]
            self._resolved_secrets.append(val)
            return val
        secret_id = self._secret_bindings.get(name)
        if not secret_id:
            return ""
        val = secret_value(secret_id)
        if val:
            self._resolved_secrets.append(val)
        return val

    def read_file(self, file_ref: object) -> tuple[Path, str]:
        """按文件引用（文件对象或 uploadId）读取归属当前用户的文件路径与文件名。"""
        fid = _extract_file_id(file_ref)
        if not fid:
            raise AppError("缺少有效的文件变量")
        if not self.user_id:
            raise AppError("请先登录后再读写文件")
        rows = agent_store.get_uploads([fid], self.user_id)
        if not rows:
            raise AppError("找不到对应的文件，可能已过期或无权访问")
        row = rows[0]
        name = str(row["name"] or "file")
        safe_name = Path(name).name or f"{fid}.bin"
        staged = self.work_dir / f"in_{fid[:8]}_{safe_name}"
        bin_path = chat_upload_dir() / f"{fid}.bin"
        if bin_path.is_file():
            if not staged.exists():
                try:
                    os.symlink(bin_path, staged)
                except OSError:
                    shutil.copy2(bin_path, staged)
            return staged, name
        staged.write_text(str(row["text"] or ""), encoding="utf-8")
        return staged, name

    def save_file(self, name: str, content: bytes | str | Path) -> dict:
        """将工具产出的文件存入 chat_uploads，返回可供下游节点或用户下载的 File 对象。"""
        if not self.user_id:
            raise AppError("请先登录后再保存文件")
        clean_name = Path(name or "output").name[:80] or "output"
        if isinstance(content, Path):
            data = content.read_bytes()
        elif isinstance(content, str):
            data = content.encode("utf-8")
        else:
            data = bytes(content)
        suffix = Path(clean_name).suffix.lower().lstrip(".")
        preview = f"（工具产出文件：{clean_name}，{len(data)} 字节）"
        if suffix in {"md", "txt", "json", "csv"}:
            preview = data.decode("utf-8", errors="ignore")[:12000] or preview
        saved = agent_store.create_upload(self.user_id, clean_name, len(data), preview)
        (chat_upload_dir() / f"{saved['id']}.bin").write_bytes(data)
        return {
            "id": saved["id"],
            "name": clean_name,
            "size": len(data),
            "extension": suffix,
            "transferMethod": "tool_file",
            "downloadUrl": f"/api/uploads/{saved['id']}/download",
        }


def _load_tool_module(tool: dict):
    config = tool.get("config") or {}
    source = config.get("source") or tool.get("source") or {}
    key = tool["key"]
    commit_sha = str(source.get("commitSha") or "")
    expected_hash = str(source.get("codeSha256") or "")
    entrypoint = str(config.get("entrypoint") or "run.py")
    snap_dir = snapshots_root() / key / commit_sha
    manifest_file = snap_dir / "tool.yaml"
    code_file = snap_dir / entrypoint
    if not manifest_file.is_file() or not code_file.is_file():
        raise AppError(f"工具「{tool['name']}」的本地快照缺失，请在工具库点击「从 GitHub 同步更新」")
    actual_hash = _compute_sha256(manifest_file.read_text(encoding="utf-8"), code_file.read_text(encoding="utf-8"))
    if expected_hash and actual_hash != expected_hash:
        raise AppError(f"工具「{tool['name']}」快照校验失败（哈希不一致），已拒绝执行")

    spec = importlib.util.spec_from_file_location(f"zhishu_gh_tool_{key}_{commit_sha[:8]}", code_file)
    if spec is None or spec.loader is None:
        raise AppError(f"无法加载工具入口 {entrypoint}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module, commit_sha


def verify_tool_credential(tool: dict, values: dict[str, str]) -> tuple[bool, str]:
    """校验服务账号凭据有效性：优先调用工具入口中的 validate_credentials(secrets)，否则检查必填字段完整性。"""
    sec_defs = (tool.get("config") or {}).get("secrets") or []
    clean_vals = {str(k).strip(): str(v).strip() for k, v in (values or {}).items() if str(k).strip() and str(v).strip()}
    missing = [s["name"] for s in sec_defs if s.get("required") and not clean_vals.get(s["name"])]
    if missing:
        return False, f"缺少必填凭据字段：{', '.join(missing)}"
    if not clean_vals:
        return False, "请至少填写一项凭据令牌"

    def _mask(msg: str) -> str:
        out = str(msg or "")
        for v in clean_vals.values():
            if v and len(v) >= 4:
                out = out.replace(v, "***")
        return out[:200]

    if tool.get("kind") == "github":
        try:
            module, _ = _load_tool_module(tool)
            validator = getattr(module, "validate_credentials", None)
            if callable(validator):
                res = validator(clean_vals)
                if isinstance(res, tuple) and len(res) >= 2:
                    return bool(res[0]), _mask(str(res[1]))
                if isinstance(res, dict):
                    return bool(res.get("ok")), _mask(str(res.get("message") or ("校验通过" if res.get("ok") else "校验失败")))
                return bool(res), "凭据校验通过" if res else "凭据校验失败"
        except AppError as err:
            return False, _mask(err.message)
        except Exception as err:
            return False, _mask(f"校验异常：{err}")
    return True, "必填凭据字段完整（该工具未提供在线探活接口）"


def run_github_tool(
    tool: dict, args: dict, *, user_id: str | None, actor: str, credential_id: str | None = None
) -> tuple[dict, str, list[str]]:
    """校验快照哈希并执行 GitHub 工具的 execute(args, ctx)。返回 (data, summary, used_secrets)。"""
    config = tool["config"]
    key = tool["key"]
    module, commit_sha = _load_tool_module(tool)
    fn = getattr(module, "execute", None)
    if not callable(fn):
        raise AppError(f"工具入口 {config.get('entrypoint') or 'run.py'} 必须定义 execute(args, ctx) 函数")

    cred_values, cred_name = resolve_tool_credential(key, credential_id)

    base_tmp = files_dir() / "tool-tmp"
    base_tmp.mkdir(parents=True, exist_ok=True)
    work_dir = Path(tempfile.mkdtemp(prefix=f"{key}_", dir=base_tmp))
    ctx = ToolContext(
        user_id=user_id,
        actor=actor,
        secret_bindings=config.get("secretBindings") or {},
        credential_values=cred_values,
        credential_name=cred_name,
        work_dir=work_dir,
    )
    try:
        result = fn(args, ctx)
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)
    if not isinstance(result, dict):
        result = {"result": result}
    summary = str(result.get("summary") or f"执行完成（{key}@{commit_sha[:7]}）")
    if cred_name and f"账号：{cred_name}" not in summary:
        summary = f"{summary}（账号：{cred_name}）"
    return result, summary, ctx._resolved_secrets
