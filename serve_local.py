"""Serve the existing offline game on IPv4 loopback and open it in a browser."""

import argparse
import errno
from functools import partial
from hashlib import sha256
from http.client import HTTPConnection, HTTPException
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import ipaddress
import json
import re
from pathlib import Path
import socket
import sys
from threading import Lock, Thread
import time
from uuid import uuid4
import webbrowser


HOST = "127.0.0.1"
DEFAULT_PORT = 8765
GAME_ROOT = Path(__file__).resolve().parent / "ro-survivors-frontend-2026-12-02"
GM_API = "/__offline__/gm"
GM_PAGE = Path(__file__).resolve().parent / "tools" / "local-gm.html"
GM_STATE = Path.home() / ".ro-survivors-ted" / "gm-state.json"
GM_LOCK = Lock()
TAILNET_V4 = ipaddress.ip_network("100.64.0.0/10")
HEALTH_PATH = "/__offline__/health"
SERVER_ID = ("ro-survivors-offline-v1:" + sha256(str(GAME_ROOT).encode("utf-8")).hexdigest()).encode("ascii")
CSP = (
    "default-src 'self'; "
    "connect-src 'self' https://*.supabase.co https://*.supabase.in wss://*.supabase.co wss://*.supabase.in; "
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: blob:; "
    "font-src 'self' data:; "
    "media-src 'self' data: blob:; "
    "worker-src 'self' blob:; "
    "form-action 'self'; "
    "object-src 'none'; "
    "base-uri 'self'"
)


class OfflineServer(ThreadingHTTPServer):
    request_queue_size = 128

    def handle_error(self, request, client_address):
        # Browsers can cancel queued asset requests during a reload.
        if not isinstance(sys.exc_info()[1], (BrokenPipeError, ConnectionResetError)):
            super().handle_error(request, client_address)


def _is_allowed_host(host_header, bind_host, port):
    if not host_header:
        return False
    host = host_header.strip()
    if host.startswith("["):
        end = host.find("]")
        if end == -1:
            return False
        hostname = host[1:end]
        rest = host[end + 1 :]
        if rest and rest != f":{port}":
            return False
    else:
        if ":" in host:
            hostname, _, req_port = host.rpartition(":")
            if req_port != str(port):
                return False
        else:
            hostname = host
    if hostname in ("127.0.0.1", "localhost", "::1", bind_host):
        return True
    if bind_host in ("0.0.0.0", "::"):
        try:
            addr = ipaddress.ip_address(hostname)
            cgnat = ipaddress.ip_network("100.64.0.0/10")
            return addr.is_loopback or addr.is_private or addr.is_link_local or (addr.version == 4 and addr in cgnat)
        except ValueError:
            return False
    return False


class OfflineHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def setup(self):
        self.request.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        super().setup()

    def parse_request(self):
        if not super().parse_request():
            return False
        bind_host = getattr(self.server, "bind_host", HOST)
        if not _is_allowed_host(self.headers.get("Host"), bind_host, self.server.server_port):
            self.send_error(403)
            return False
        return True

    def end_headers(self):
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("X-DNS-Prefetch-Control", "off")
        self.send_header("Referrer-Policy", "no-referrer")
        if self.path.partition("?")[0].endswith((".js", ".mjs", ".css")):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def write_response(self, status, body, content_type="application/json; charset=utf-8"):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def write_json(self, status, payload):
        self.write_response(status, json.dumps(payload, ensure_ascii=False).encode("utf-8"))

    def gm_admin(self):
        return self.headers.get("Host") == f"{HOST}:{self.server.server_port}" and self.client_address[0] == HOST

    def gm_tailnet(self):
        try:
            host, separator, port = self.headers.get("Host", "").rpartition(":")
            return (bool(separator) and port == str(self.server.server_port)
                    and ipaddress.ip_address(host) in TAILNET_V4
                    and ipaddress.ip_address(self.client_address[0]) in TAILNET_V4)
        except ValueError:
            return False

    def do_POST(self):
        origin = f"http://{self.headers.get('Host')}"
        if self.path != GM_API or not (self.gm_admin() or self.gm_tailnet()) or self.headers.get("Origin") != origin:
            self.close_connection = True
            self.write_json(403, {"error": "請從本機或 Tailscale 測試網址操作。"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 4096 or self.headers.get_content_type() != "application/json":
                self.close_connection = True
                raise ValueError("請求格式不正確。")
            data = json.loads(self.rfile.read(length))
            with GM_LOCK:
                state = read_gm_state()
                update_gm_state(state, data)
                GM_STATE.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
                temporary = GM_STATE.with_suffix(".tmp")
                temporary.write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")
                temporary.replace(GM_STATE)
            self.write_json(200, state)
        except (ValueError, TypeError, AttributeError):
            self.write_json(400, {"error": "輸入無效，請檢查名稱或點數。"})
        except OSError:
            self.write_json(500, {"error": "寫入測試伺服器設定失敗。"})

    def do_GET(self):
        if self.path.partition("?")[0] in ("/", "/index.html"):
            html = (GAME_ROOT / "index.html").read_text(encoding="utf-8")
            buttons = '<button id="local-test-events" type="button" class="ro-btn">測試活動</button>'
            if self.gm_admin() or self.gm_tailnet():
                buttons += '<a class="ro-btn" href="/__offline__/gm/" target="_blank" rel="noopener">GM 後台</a>'
            preview_port = getattr(self.server, "glast_preview_port", None)
            if preview_port and self.gm_tailnet():
                host = str(ipaddress.ip_address(self.headers["Host"].rpartition(":")[0]))
                buttons += (
                    f'<a class="ro-btn" href="http://{host}:{preview_port}/" '
                    'target="_blank" rel="noopener">古城／進階二轉試玩</a>'
                )
            tools = '<div id="local-test-tools">' + buttons + '</div>'
            html = html.replace('<div id="lobby-actions">', tools + '<div id="lobby-actions">', 1)
            self.write_response(200, html.encode("utf-8"), "text/html; charset=utf-8")
            return
        if self.path == GM_API:
            try:
                self.write_json(200, read_gm_state())
            except (ValueError, OSError):
                self.write_json(500, {"error": "無法讀取測試伺服器設定。"})
            return
        if self.path == GM_API + "/":
            if not (self.gm_admin() or self.gm_tailnet()):
                self.send_error(403)
            else:
                self.write_response(200, GM_PAGE.read_bytes(), "text/html; charset=utf-8")
            return
        if self.path != HEALTH_PATH:
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(SERVER_ID)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(SERVER_ID)

    def log_request(self, code="-", size="-"):
        if str(code).startswith(("4", "5")):
            super().log_request(code, size)


def _normalize_reward(reward):
    if not isinstance(reward, dict):
        return reward
    festival_ball = reward.get("festivalBall")
    if festival_ball is None:
        festival_ball = reward.get("gacha", 0)
    normalized = {
        "id": reward.get("id", ""),
        "title": reward.get("title", ""),
        "audience": reward.get("audience", "all"),
        "at": reward.get("at") if isinstance(reward.get("at"), int) else int(time.time() * 1000),
        "kafra": int(reward.get("kafra", 0) or 0),
        "dust": int(reward.get("dust", 0) or 0),
        "festivalBall": int(festival_ball or 0),
        "whiteLadyBall": int(reward.get("whiteLadyBall", 0) or 0),
        "snakeLordBall": int(reward.get("snakeLordBall", 0) or 0),
    }
    return normalized


def read_gm_state():
    try:
        state = json.loads(GM_STATE.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {"events": {"gacha": False, "preview": False}, "rewards": []}
    events = state.get("events") if isinstance(state.get("events"), dict) else {}
    rewards = state.get("rewards") if isinstance(state.get("rewards"), list) else []
    return {
        "events": {"gacha": bool(events.get("gacha", False)), "preview": bool(events.get("preview", False))},
        "rewards": [_normalize_reward(item) for item in rewards if isinstance(item, dict)],
    }


def update_gm_state(state, data):
    if data.get("op") == "events":
        if any(type(data.get(k)) is not bool for k in ("gacha", "preview")):
            raise ValueError()
        state["events"] = {k: data[k] for k in ("gacha", "preview")}
        return
    if data.get("op") != "award":
        raise ValueError()
    title, audience = data.get("title", "").strip(), data.get("audience", "")
    festival_ball = data.get("festivalBall", data.get("gacha", 0))
    amounts = {
        "kafra": data.get("kafra", 0),
        "dust": data.get("dust", 0),
        "festivalBall": festival_ball,
        "whiteLadyBall": data.get("whiteLadyBall", 0),
        "snakeLordBall": data.get("snakeLordBall", 0),
    }
    if not 1 <= len(title) <= 60 or len(state["rewards"]) >= 250:
        raise ValueError()
    if audience != "all" and not re.fullmatch(r"[0-9a-f]{32}", audience):
        raise ValueError()
    if any(type(v) is not int or not 0 <= v <= 1000000 for v in amounts.values()) or not any(amounts.values()):
        raise ValueError()
    state["rewards"].append({
        "id": uuid4().hex,
        "title": title,
        "audience": audience,
        "at": int(time.time() * 1000),
        **amounts,
    })


def is_running_here(port):
    connection = HTTPConnection(HOST, port, timeout=1)
    try:
        connection.request("GET", HEALTH_PATH)
        with connection.getresponse() as response:
            return response.status == 200 and response.read(len(SERVER_ID) + 1) == SERVER_ID
    except (OSError, HTTPException):
        return False
    finally:
        connection.close()


def main():
    parser = argparse.ArgumentParser(description="啟動 RO Survivors 本機單機版")
    parser.add_argument("--host", default=HOST, help="監聽位址，預設 127.0.0.1；使用 0.0.0.0 或 --lan 可供同網段手機／裝置連線")
    parser.add_argument("--lan", action="store_true", help="監聽 0.0.0.0，允許同網段或 Tailscale 裝置連線")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="本機連接埠，預設為 8765")
    parser.add_argument("--no-browser", action="store_true", help="只啟動伺服器")
    parser.add_argument("--glast-preview-port", type=int, choices=range(1, 65536), metavar="PORT",
                        help="Tailscale 內測廣場的古城試玩服務連接埠")
    args = parser.parse_args()
    bind_host = "0.0.0.0" if args.lan else args.host
    if not 0 <= args.port <= 65535:
        parser.error("連接埠必須介於 0 和 65535 之間")
    required = ("index.html", "assets/manifest.json", "status.json")
    if any(not (GAME_ROOT / path).is_file() for path in required):
        parser.exit(1, "遊戲檔案不完整，請確認此 Git 專案已完整下載。\n")

    handler = partial(OfflineHandler, directory=str(GAME_ROOT))
    try:
        server = OfflineServer((bind_host, args.port), handler)
        server.bind_host = bind_host
        server.glast_preview_port = args.glast_preview_port
    except OSError as error:
        url = f"http://{HOST}:{args.port}/"
        if error.errno == errno.EADDRINUSE and is_running_here(args.port):
            print(f"單機版已在執行 {url}", flush=True)
            if not args.no_browser:
                webbrowser.open(url)
            return
        if error.errno == errno.EADDRINUSE:
            parser.exit(1, f"連接埠 {args.port} 已被占用。請用 --port 指定其他連接埠。\n")
        parser.exit(1, f"本機伺服器無法啟動（{error}）。\n")

    with server:
        url = f"http://{HOST}:{server.server_port}/"
        print(f"單機版已啟動 {url}（監聽 {bind_host}:{server.server_port}）", flush=True)
        print("按 Ctrl+C 停止伺服器。", flush=True)
        if not args.no_browser:
            Thread(target=webbrowser.open, args=(url,), daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
