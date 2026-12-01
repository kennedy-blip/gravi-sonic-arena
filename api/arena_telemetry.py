"""Python reference endpoint for telemetry shape validation.

The deployed SvelteKit endpoint at /api/arena_telemetry provides the production
HTTP route. This file is retained for Python-runtime parity and local testing.
"""
import json
from http.server import BaseHTTPRequestHandler

ALLOWED_MODES = {"orbital", "cymatic", "fluid", "reflex", "forge"}


class handler(BaseHTTPRequestHandler):
    def _send(self, status, payload):
        encoded = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(encoded)

    def do_GET(self):
        self._send(200, {"service": "gravi-sonic-arena-python-reference", "status": "ready"})

    def do_POST(self):
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size > 65536:
                return self._send(413, {"error": "payload too large"})
            payload = json.loads(self.rfile.read(size) or b"{}")
            mode = payload.get("mode")
            score = float(payload.get("score"))
            tick = int(payload.get("tick"))
            if mode not in ALLOWED_MODES or score < 0 or score > 1_000_000_000 or tick < 0:
                return self._send(422, {"error": "invalid telemetry"})
            self._send(202, {"accepted": True, "mode": mode, "score": int(score), "tick": tick})
        except (ValueError, TypeError, json.JSONDecodeError):
            self._send(400, {"error": "invalid JSON payload"})
