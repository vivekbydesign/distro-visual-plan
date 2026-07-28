#!/usr/bin/env python3
"""Serve a Distro Visual Plan and persist local reviewer comments."""

import argparse
import json
import sys
import uuid
from datetime import datetime, timezone
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

class Handler(BaseHTTPRequestHandler):
    def __init__(self, *args, plan_dir, **kwargs):
        self.plan_dir = plan_dir
        super().__init__(*args, **kwargs)

    def send_json(self, payload, status=200):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        relative = urlparse(self.path).path.lstrip("/") or "index.html"
        target = (self.plan_dir / relative).resolve()
        root = self.plan_dir.resolve()
        if target != root and root not in target.parents:
            self.send_error(403)
            return
        if target.is_dir():
            target /= "index.html"
        if not target.is_file():
            self.send_error(404)
            return

        types = {
            ".html": "text/html; charset=utf-8",
            ".json": "application/json",
            ".css": "text/css",
            ".js": "application/javascript",
        }
        body = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", types.get(target.suffix, "application/octet-stream"))
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        endpoint = urlparse(self.path).path
        if endpoint != "/api/comments":
            self.send_error(404)
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            payload = json.loads(self.rfile.read(size) or b"{}")
        except (ValueError, json.JSONDecodeError):
            self.send_json({"error": "invalid JSON"}, 400)
            return

        text = str(payload.get("text", "")).strip()
        if not text:
            self.send_json({"error": "text is required"}, 400)
            return

        path = self.plan_dir / "comments.json"
        try:
            comments = json.loads(path.read_text()) if path.exists() else []
        except json.JSONDecodeError:
            self.send_json({"error": "comments.json is invalid"}, 500)
            return

        comment = {
            "id": str(uuid.uuid4()),
            "author": str(payload.get("author") or "Anonymous").strip(),
            "section": str(payload.get("section") or "general").strip(),
            "text": text,
            "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }
        anchor = payload.get("anchor")
        if isinstance(anchor, dict):
            kind = str(anchor.get("kind") or "canvas")
            try:
                if kind == "canvas":
                    comment["anchor"] = {
                        "kind": "canvas",
                        "screen": int(anchor["screen"]),
                        "x": max(0, min(100, float(anchor["x"]))),
                        "y": max(0, min(100, float(anchor["y"]))),
                        "width": max(0, min(100, float(anchor.get("width", 0)))),
                        "height": max(0, min(100, float(anchor.get("height", 0)))),
                        "label": str(anchor.get("label") or ""),
                        "context": str(anchor.get("context") or "")[:2000],
                    }
                elif kind == "text":
                    quote = str(anchor.get("quote") or "").strip()
                    if not quote:
                        raise ValueError
                    comment["anchor"] = {
                        "kind": "text",
                        "section": str(anchor["section"]),
                        "selector": str(anchor.get("selector") or ""),
                        "quote": quote[:500],
                        "x": max(0, min(100, float(anchor["x"]))),
                        "y": max(0, min(100, float(anchor["y"]))),
                    }
                elif kind == "section":
                    comment["anchor"] = {
                        "kind": "section",
                        "section": str(anchor["section"]),
                        "selector": str(anchor.get("selector") or ""),
                        "x": max(0, min(100, float(anchor["x"]))),
                        "y": max(0, min(100, float(anchor["y"]))),
                    }
                elif kind == "region":
                    comment["anchor"] = {
                        "kind": "region",
                        "section": str(anchor["section"]),
                        "x": max(0, min(100, float(anchor["x"]))),
                        "y": max(0, min(100, float(anchor["y"]))),
                        "width": max(0.1, min(100, float(anchor["width"]))),
                        "height": max(0.1, min(100, float(anchor["height"]))),
                        "context": str(anchor.get("context") or "")[:2000],
                    }
                else:
                    raise ValueError
            except (KeyError, TypeError, ValueError):
                self.send_json({"error": "invalid comment anchor"}, 400)
                return

        comments.append(comment)
        path.write_text(json.dumps(comments, indent=2) + "\n")
        self.send_json(comments)

    def do_DELETE(self):
        parsed = urlparse(self.path)
        if parsed.path != "/api/comments" and not parsed.path.startswith("/api/comments/"):
            self.send_error(404)
            return

        path = self.plan_dir / "comments.json"
        try:
            comments = json.loads(path.read_text()) if path.exists() else []
        except json.JSONDecodeError:
            self.send_json({"error": "comments.json is invalid"}, 500)
            return

        if parsed.path == "/api/comments":
            comments = []
        else:
            comment_id = unquote(parsed.path.removeprefix("/api/comments/"))
            updated = [comment for comment in comments if comment.get("id") != comment_id]
            if len(updated) == len(comments):
                self.send_json({"error": "comment not found"}, 404)
                return
            comments = updated

        path.write_text(json.dumps(comments, indent=2) + "\n")
        self.send_json(comments)

    def log_message(self, message, *args):
        sys.stderr.write(f"{self.address_string()} - {message % args}\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan_dir")
    parser.add_argument("port", nargs="?", default=8420, type=int)
    parser.add_argument("--host", default="localhost")
    args = parser.parse_args()

    plan_dir = Path(args.plan_dir).expanduser().resolve()
    if not plan_dir.is_dir():
        sys.exit(f"error: plan directory not found: {plan_dir}")

    server = ThreadingHTTPServer(
        (args.host, args.port),
        partial(Handler, plan_dir=plan_dir),
    )
    print(f"Serving {plan_dir} at http://{args.host}:{args.port}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.shutdown()


if __name__ == "__main__":
    main()
