"""Bounded loopback JSON API for the MSA statistical engine."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import hmac
import json
import os
from threading import BoundedSemaphore

from msa import InvalidDesign, attributes, bias, linearity, stability, variables

MAX_REQUEST_BYTES = 2_000_000
ENGINE = "q-nexus-msa/1.0.0"


def analyze(request):
    if not isinstance(request, dict):
        raise InvalidDesign("invalid_request")
    method = request.get("method")
    if method in ("anova", "moyenne_etendue"):
        return variables(request.get("rows"), method, request.get("tolerance"), request.get("interactionAlpha"))
    if method == "kappa":
        return attributes(request.get("rows"), request.get("positive"))
    if method == "biais":
        return bias(request.get("values"), request.get("reference"))
    if method == "linearite":
        return linearity(request.get("rows"))
    if method == "stabilite":
        return stability(request.get("values"))
    raise InvalidDesign("unsupported_method")


class EngineServer(ThreadingHTTPServer):
    request_queue_size = 12

    def __init__(self, address, handler):
        self.slots = BoundedSemaphore(4)
        super().__init__(address, handler)

    def process_request(self, request, address):
        request.settimeout(6)
        if not self.slots.acquire(blocking=False):
            try:
                request.settimeout(.2)
                request.sendall(b"HTTP/1.1 429 Too Many Requests\r\nContent-Length: 0\r\nRetry-After: 2\r\nConnection: close\r\n\r\n")
            except OSError:
                pass
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, address)
        except BaseException:
            self.slots.release()
            raise

    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.slots.release()


class Handler(BaseHTTPRequestHandler):
    server_version = "Q-NEXUS"
    sys_version = ""

    def log_message(self, _format, *_args):
        # Never log browser-controlled paths, dataset contents, or credentials.
        return

    def reply(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Connection", "close")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.reply(200, {"status": "ok"}) if self.path == "/health" else self.reply(404, {"error": "not_found"})

    def do_POST(self):
        if self.path != "/v1/analyze":
            return self.reply(404, {"error": "not_found"})
        token = os.environ.get("MSA_ENGINE_TOKEN")
        supplied = self.headers.get("Authorization", "")
        if not token or not hmac.compare_digest(supplied.encode(), ("Bearer "+token).encode()):
            return self.reply(401, {"error": "unauthorized"})
        if self.headers.get_content_type() != "application/json":
            return self.reply(415, {"error": "json_required"})
        if self.headers.get("Transfer-Encoding") or len(self.headers.get_all("Content-Length", [])) != 1:
            return self.reply(400, {"error": "invalid_content_length"})
        try:
            length = int(self.headers["Content-Length"])
        except ValueError:
            return self.reply(400, {"error": "invalid_content_length"})
        if not 0 < length <= MAX_REQUEST_BYTES:
            return self.reply(413, {"error": "invalid_body_size"})
        try:
            raw = self.rfile.read(length)
            if len(raw) != length:
                return self.reply(400, {"error": "incomplete_request"})
            result = analyze(json.loads(raw))
            return self.reply(200, {"engine": ENGINE, "result": result})
        except InvalidDesign as exc:
            return self.reply(422, {"error": str(exc)})
        except (ValueError, TypeError, AttributeError, OverflowError, RecursionError, TimeoutError):
            return self.reply(400, {"error": "invalid_data"})


if __name__ == "__main__":
    if len(os.environ.get("MSA_ENGINE_TOKEN", "")) < 32:
        raise SystemExit("A random MSA_ENGINE_TOKEN of at least 32 characters is required")
    with EngineServer(("127.0.0.1", 8181), Handler) as server:
        server.serve_forever()
