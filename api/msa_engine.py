"""Vercel entry point for the existing Q-NEXUS MSA HTTP handler."""
import os
from pathlib import Path
import sys
from threading import BoundedSemaphore

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend" / "msa-python"))
from server import Handler  # noqa: E402

_slots = BoundedSemaphore(4)
_function_paths = ("/api/msa_engine", "/api/msa_engine.py")


class handler(Handler):
    def do_GET(self):
        if self.path in _function_paths:
            self.path = "/health"
        return super().do_GET()

    def do_POST(self):
        if self.path in _function_paths:
            self.path = "/v1/analyze"
        if self.path != "/v1/analyze":
            return super().do_POST()
        if len(os.environ.get("MSA_ENGINE_TOKEN", "")) < 32:
            return self.reply(401, {"error": "unauthorized"})
        if not _slots.acquire(blocking=False):
            return self.reply(429, {"error": "too_many_requests"})
        try:
            return super().do_POST()
        finally:
            _slots.release()
