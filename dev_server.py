#!/usr/bin/env python3
"""
Local Live-Reload Development Server for WaveTree.
- Serves /Users/wange/coding/html/wavetree locally on port 8080 with no-cache headers
- Automatically rebuilds local-preview.html whenever source files change
- Supports live auto-reload in iphone-preview.html
- Never touches GitHub or Cloudflare Pages
"""

import http.server
import json
import os
import pathlib
import socket
import socketserver
import sys

import build_local

ROOT = pathlib.Path(__file__).resolve().parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
WATCH_PATHS = [
    ROOT / "index.html",
    ROOT / "css" / "style.css",
    *(ROOT / "js").glob("*.js"),
]


def latest_source_mtime() -> float:
    files = [
        ROOT / "index.html",
        ROOT / "css" / "style.css",
        *list((ROOT / "js").glob("*.js")),
    ]
    return max((f.stat().st_mtime for f in files if f.exists()), default=0.0)


def get_lan_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


LAST_BUILT_MTIME = 0.0


def ensure_bundle_fresh() -> float:
    global LAST_BUILT_MTIME
    mt = latest_source_mtime()
    if mt > LAST_BUILT_MTIME:
        build_local.build()
        LAST_BUILT_MTIME = mt
    return mt


class NoCacheDevHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def do_GET(self):
        mt = ensure_bundle_fresh()
        if self.path.startswith("/__mtime"):
            payload = json.dumps({"mtime": mt}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return
        super().do_GET()

    def log_message(self, fmt, *args):
        if "/__mtime" in (args[0] if args else ""):
            return
        super().log_message(fmt, *args)


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    os.chdir(ROOT)
    ensure_bundle_fresh()
    lan_ip = get_lan_ip()
    print("=" * 62)
    print("  WaveTree Local Development Workbench (100% Local Only)")
    print("=" * 62)
    print(f"  Mac iPhone Simulator : http://localhost:{PORT}/iphone-preview.html")
    print(f"  Mac Full Window      : http://localhost:{PORT}/")
    print(f"  Real iPhone (Wi-Fi)  : http://{lan_ip}:{PORT}/")
    print(f"  Offline File Preview : {ROOT / 'local-preview.html'}")
    print("=" * 62)
    print("  Any edits to index.html, css/, or js/ auto-reload live.")
    print("  Press Ctrl+C to stop.\n")

    with ReusableTCPServer(("0.0.0.0", PORT), NoCacheDevHandler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped local WaveTree dev server.")
