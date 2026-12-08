"""Restricted JSON API for the deterministic statistical engine."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import hmac
import json
import os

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


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            self.reply(200, {"engine": ENGINE})
        else:
            self.reply(404, {"error": "not_found"})

    def do_POST(self):
        if self.path != "/v1/analyze":
            return self.reply(404, {"error": "not_found"})
        token = os.environ.get("MSA_ENGINE_TOKEN")
        supplied = self.headers.get("Authorization", "")
        if not token or not hmac.compare_digest(supplied.encode(), ("Bearer "+token).encode()):
            return self.reply(401, {"error": "unauthorized"})
        if self.headers.get_content_type() != "application/json":
            return self.reply(415, {"error": "json_required"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self.reply(400, {"error": "invalid_content_length"})
        if not 0 < length <= MAX_REQUEST_BYTES:
            return self.reply(413, {"error": "invalid_body_size"})
        self.connection.settimeout(15)
        try:
            result = analyze(json.loads(self.rfile.read(length)))
            return self.reply(200, {"engine": ENGINE, "result": result})
        except InvalidDesign as exc:
            return self.reply(422, {"error": str(exc)})
        except (ValueError, TypeError, AttributeError, TimeoutError):
            return self.reply(400, {"error": "invalid_data"})


if __name__ == "__main__":
    if not os.environ.get("MSA_ENGINE_TOKEN"):
        raise SystemExit("MSA_ENGINE_TOKEN is required")
    with ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("MSA_ENGINE_PORT", "8181"))), Handler) as server:
        server.serve_forever()
