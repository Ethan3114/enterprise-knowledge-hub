"""本机的数据清洗页面。只监听这台电脑，不上传。

启动：backend/.venv/bin/python cleaner/serve.py
打开：http://127.0.0.1:8765
"""

from __future__ import annotations

import json
import mimetypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from pipeline import OUTPUT, CleanError, clean_file, clean_sample, engine_status, search_job

PAGE = Path(__file__).with_name("page.html")
HOST = "127.0.0.1"
PORT = 8765
MAX_BYTES = 120 * 1024 * 1024


class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/":
            self._bytes(200, PAGE.read_bytes(), "text/html; charset=utf-8")
            return
        if parsed.path == "/api/status":
            self._json(200, engine_status())
            return
        if parsed.path.startswith("/api/job/") and parsed.path.endswith("/search"):
            job_id = parsed.path.split("/")[3]
            query = parse_qs(parsed.query).get("q", [""])[0]
            self._run(lambda: search_job(job_id, query))
            return
        if parsed.path.startswith("/api/job/") and "/images/" in parsed.path:
            parts = parsed.path.split("/")
            # /api/job/<id>/images/<name>
            if len(parts) != 6:
                self._json(404, {"detail": "没有这张图"})
                return
            self._image(parts[3], unquote(parts[5]))
            return
        self._json(404, {"detail": "没有这个页面"})

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/sample":
            self._run(lambda: clean_sample(_job_id()))
            return
        if parsed.path == "/api/clean":
            self._upload()
            return
        self._json(404, {"detail": "没有这个操作"})

    def _upload(self) -> None:
        length = int(self.headers.get("Content-Length") or "0")
        if length <= 0 or length > MAX_BYTES:
            self._json(400, {"detail": "文件是空的，或超过 120MB，这一步先不收。"})
            return
        name = unquote(self.headers.get("X-Filename") or "").strip()
        name = Path(name).name
        if not name or name in {".", ".."}:
            self._json(400, {"detail": "没有文件名。"})
            return
        data = self.rfile.read(length)
        job_id = _job_id()
        folder = OUTPUT / job_id
        folder.mkdir(parents=True, exist_ok=True)
        source = folder / name
        source.write_bytes(data)
        self._run(lambda: clean_file(source, job_id))

    def _image(self, job_id: str, name: str) -> None:
        safe = Path(name).name
        root = (OUTPUT / job_id / "images").resolve()
        target = (root / safe).resolve()
        if target.parent != root or not target.is_file():
            self._json(404, {"detail": "没有这张图"})
            return
        mime = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        self._bytes(200, target.read_bytes(), mime)

    def _run(self, action) -> None:
        try:
            self._json(200, action())
        except CleanError as error:
            self._json(400, {"detail": str(error)})
        except Exception:
            self._json(500, {"detail": "清洗没有完成。"})

    def _json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self._bytes(status, body, "application/json; charset=utf-8")

    def _bytes(self, status: int, body: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args) -> None:
        return


def _job_id() -> str:
    from secrets import token_hex

    return token_hex(6)


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"数据清洗已打开：http://{HOST}:{PORT}")
    server.serve_forever()


if __name__ == "__main__":
    main()
