"""测试用的本地小服务：在 127.0.0.1 上开一个假的业务系统，用来验证 HTTP 工具和防内网白名单。

它会记下收到的每个请求（方法、路径、请求头、请求体），测试里检查「请求是不是按配置发出的、密钥有没有带上」。
"""

import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer


class FakeSystem:
    def __init__(self) -> None:
        self.requests: list[dict] = []
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def _reply(self, status: int, payload: object, headers: dict | None = None) -> None:
                data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
                self.send_response(status)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                for key, value in (headers or {}).items():
                    self.send_header(key, value)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def _handle(self) -> None:
                length = int(self.headers.get("Content-Length") or 0)
                body = self.rfile.read(length).decode("utf-8") if length else ""
                outer.requests.append(
                    {"method": self.command, "path": self.path, "headers": dict(self.headers), "body": body}
                )
                if self.path.startswith("/orders/"):
                    self._reply(200, {"order": self.path.rsplit("/", 1)[-1], "status": "已发货"})
                elif self.path.startswith("/echo-secret"):
                    self._reply(200, {"you_sent": self.headers.get("Authorization", "")})
                elif self.path.startswith("/redirect-internal"):
                    self._reply(302, {}, {"Location": "http://169.254.169.254/latest/meta-data/"})
                elif self.path.startswith("/slow"):
                    import time

                    time.sleep(2)
                    self._reply(200, {"ok": True})
                elif self.path.startswith("/boom"):
                    self._reply(500, {"error": "内部错误"})
                elif self.path.startswith("/big"):
                    self._reply(200, {"text": "字" * 20000})
                else:
                    self._reply(200, {"path": self.path, "body": body})

            do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = _handle

            def log_message(self, *_args) -> None:  # 不往终端打印访问日志
                pass

        self.server = HTTPServer(("127.0.0.1", 0), Handler)
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)

    def __enter__(self) -> "FakeSystem":
        self.thread.start()
        return self

    def __exit__(self, *_args) -> None:
        self.server.shutdown()
        self.server.server_close()

    @property
    def base(self) -> str:
        return f"http://127.0.0.1:{self.port}"

    @property
    def allow(self) -> str:
        return f"127.0.0.1:{self.port}"
