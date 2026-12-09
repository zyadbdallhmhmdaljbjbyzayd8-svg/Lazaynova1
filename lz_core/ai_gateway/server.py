"""LAZAYNOVA Native Gateway - local HTTP server (loopback only).

Wraps InternalAIGateway. No external services. Binds 127.0.0.1 only.
Run from the repository root:  python -m lz_core.ai_gateway.server
"""
from __future__ import annotations

import inspect
import json
import os
import sys
import threading
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from lz_core.ai_gateway.gateway import InternalAIGateway

HOST = "127.0.0.1"
PORT = int(os.environ.get("LAZAYNOVA_GATEWAY_PORT", "8788"))

MAX_BODY = 64 * 1024
MAX_MESSAGES = 32
MAX_CONTENT_CHARS = 8000
MAX_TOTAL_CHARS = 16000
MAX_TOKENS_CAP = 256
BUSY_WAIT_SECONDS = 5.0
ALLOWED_ROLES = {"system", "user", "assistant"}
KNOWN_GET = {"/health", "/api/model/status"}
KNOWN_POST = {"/v1/chat/completions"}

_gateway = None
_gate = threading.Semaphore(1)


def _validate(body):
    if not isinstance(body, dict):
        raise ValueError("body must be a JSON object")
    if body.get("stream"):
        raise ValueError("streaming is not supported")
    msgs = body.get("messages")
    if not isinstance(msgs, list) or not msgs:
        raise ValueError("messages must be a non-empty list")
    if len(msgs) > MAX_MESSAGES:
        raise ValueError("too many messages")
    total = 0
    has_user = False
    clean = []
    for m in msgs:
        if not isinstance(m, dict):
            raise ValueError("each message must be an object")
        role = m.get("role")
        content = m.get("content")
        if role not in ALLOWED_ROLES:
            raise ValueError("invalid role")
        if not isinstance(content, str) or not content.strip():
            raise ValueError("content must be a non-empty string")
        if len(content) > MAX_CONTENT_CHARS:
            raise ValueError("message too long")
        total += len(content)
        if total > MAX_TOTAL_CHARS:
            raise ValueError("conversation too long")
        has_user = has_user or role == "user"
        clean.append({"role": role, "content": content})
    if not has_user:
        raise ValueError("at least one user message is required")
    mt = body.get("max_tokens", 64)
    if mt is None:
        mt = 64
    if isinstance(mt, bool) or not isinstance(mt, int) or mt < 1:
        raise ValueError("max_tokens must be a positive integer")
    mt = min(mt, MAX_TOKENS_CAP)
    t = body.get("temperature", 0.0)
    if t is None:
        t = 0.0
    if isinstance(t, bool) or not isinstance(t, (int, float)) or not (0 <= t <= 2):
        raise ValueError("temperature must be a number between 0 and 2")
    return clean, mt, float(t)


def _call_chat(gw, messages, max_tokens, temperature):
    fn = gw.chat_completion
    params = list(inspect.signature(fn).parameters.values())
    names = {p.name for p in params}
    first = params[0].name if params else ""
    kwargs = {}
    if "max_tokens" in names:
        kwargs["max_tokens"] = max_tokens
    if "temperature" in names:
        kwargs["temperature"] = temperature
    if "message" in first:
        arg = messages
    else:
        users = [m["content"] for m in messages if m["role"] == "user"]
        arg = users[-1]
    return fn(arg, **kwargs)


def _public_status(gw):
    rep = dict(gw.model_status_report())
    rep.pop("checkpoint_path", None)
    err = rep.get("model_error")
    if err:
        rep["model_error"] = str(err).split(":", 1)[0]
    return rep


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "LZGateway"
    sys_version = ""
    timeout = 30

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.log_date_time_string(), fmt % args))

    def _send(self, status, obj, extra=None):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)
        self.close_connection = True

    def _err(self, status, code, message, extra=None):
        self._send(status, {"error": {"code": code, "message": message}}, extra)

    def _path(self):
        return self.path.split("?", 1)[0]

    def do_GET(self):
        p = self._path()
        if p == "/health":
            return self._send(200, {"status": "ok", "service": "lazaynova-native-gateway"})
        if p == "/api/model/status":
            try:
                return self._send(200, _public_status(_gateway))
            except Exception:
                traceback.print_exc()
                return self._err(500, "STATUS_FAILED", "status unavailable")
        if p in KNOWN_POST:
            return self._err(405, "METHOD_NOT_ALLOWED", "use POST", {"Allow": "POST"})
        return self._err(404, "NOT_FOUND", "unknown path")

    def do_POST(self):
        p = self._path()
        if p in KNOWN_GET:
            return self._err(405, "METHOD_NOT_ALLOWED", "use GET", {"Allow": "GET"})
        if p not in KNOWN_POST:
            return self._err(404, "NOT_FOUND", "unknown path")
        ctype = (self.headers.get("Content-Type") or "").lower()
        if not ctype.startswith("application/json"):
            return self._err(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json")
        raw_len = self.headers.get("Content-Length")
        if raw_len is None:
            return self._err(411, "LENGTH_REQUIRED", "Content-Length required")
        try:
            n = int(raw_len)
        except ValueError:
            return self._err(400, "BAD_REQUEST", "invalid Content-Length")
        if n < 0:
            return self._err(400, "BAD_REQUEST", "invalid Content-Length")
        if n > MAX_BODY:
            return self._err(413, "PAYLOAD_TOO_LARGE", "request body too large")
        try:
            body = json.loads(self.rfile.read(n).decode("utf-8"))
        except Exception:
            return self._err(400, "BAD_REQUEST", "invalid JSON")
        try:
            messages, max_tokens, temperature = _validate(body)
        except ValueError as exc:
            return self._err(400, "BAD_REQUEST", str(exc))

        gw = _gateway
        if gw.model is None:
            gw.load_model(required=False)
        if gw.model is None:
            return self._err(503, "MODEL_NOT_READY", "native model is not ready: " + str(gw.model_status))

        if not _gate.acquire(timeout=BUSY_WAIT_SECONDS):
            return self._err(429, "BUSY", "server busy, retry shortly", {"Retry-After": "5"})
        try:
            result = _call_chat(gw, messages, max_tokens, temperature)
        except ValueError:
            traceback.print_exc()
            return self._err(400, "REQUEST_REJECTED", "request rejected by model")
        except Exception:
            traceback.print_exc()
            return self._err(500, "INFERENCE_FAILED", "inference failed")
        finally:
            _gate.release()
        if not isinstance(result, dict) or "choices" not in result:
            return self._err(500, "BAD_MODEL_RESPONSE", "unexpected model response")
        return self._send(200, result)

    def do_PUT(self):
        self._err(405, "METHOD_NOT_ALLOWED", "method not allowed")

    do_DELETE = do_PATCH = do_PUT


def main():
    global _gateway
    gw = InternalAIGateway()
    gw.load_model(required=False)
    _gateway = gw
    print("gateway model status:", gw.model_status, flush=True)
    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    srv.daemon_threads = True
    print("listening on %s:%d" % (HOST, PORT), flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
