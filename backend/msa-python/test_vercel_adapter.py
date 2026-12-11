import http.client
import importlib.util
import json
import os
from pathlib import Path
from threading import Thread
import unittest
from unittest.mock import patch

root = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("vercel_msa_engine", root / "api" / "msa_engine.py")
adapter = importlib.util.module_from_spec(spec)
spec.loader.exec_module(adapter)

from demo import measurements
from server import ENGINE, MAX_REQUEST_BYTES, EngineServer, analyze

TOKEN = "fixture-" + "a" * 32
BASE_HEADERS = {"Content-Type": "application/json", "Authorization": "Bearer " + TOKEN}


class VercelTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(os.environ, {"MSA_ENGINE_TOKEN": TOKEN})
        self.environment.start()
        self.addCleanup(self.environment.stop)
        self.server = EngineServer(("127.0.0.1", 0), adapter.handler)
        self.runner = Thread(target=self.server.serve_forever, daemon=True)
        self.runner.start()
        self.addCleanup(self.stop_server)

    def stop_server(self):
        self.server.shutdown()
        self.runner.join()
        self.server.server_close()

    def request(self, method, path, payload=None, headers=None):
        connection = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=10)
        try:
            connection.request(method, path, None if payload is None else json.dumps(payload), headers or {})
            response = connection.getresponse()
            return response.status, response.getheader("Cache-Control"), json.loads(response.read())
        finally:
            connection.close()

    def test_six_methods_match_reference(self):
        rows = measurements()
        attributes = [dict(part=part, operator=operator, trial=trial, result=part, reference=part)
                      for part in ("pass", "fail") for operator in ("a", "b") for trial in (1, 2)]
        cases = {
            "anova": {"rows": rows, "tolerance": 0.5},
            "moyenne_etendue": {"rows": rows, "tolerance": 0.5},
            "kappa": {"rows": attributes, "positive": "pass"},
            "biais": {"values": [9.9, 10.1, 10.3], "reference": 10},
            "linearite": {"rows": [dict(reference=n, value=1.1*n+error)
                                  for n in (10, 20, 30) for error in (-.01, .01)]},
            "stabilite": {"values": [9.9, 10, 10.1, 9.95, 10.05]},
        }
        for method, data in cases.items():
            request = {"method": method, **data}
            with self.subTest(method=method):
                expected = json.loads(json.dumps({"engine": ENGINE, "result": analyze(request)}))
                for path in ("/v1/analyze", "/api/msa_engine", "/api/msa_engine.py"):
                    self.assertEqual(self.request("POST", path, request, BASE_HEADERS), (200, "no-store", expected))

    def test_security_and_paths(self):
        request = {"method": "biais", "values": [9.9, 10.1, 10.3], "reference": 10}
        self.assertEqual(self.request("GET", "/health"), (200, "no-store", {"status": "ok"}))
        self.assertEqual(self.request("GET", "/api/msa_engine"), (200, "no-store", {"status": "ok"}))
        self.assertEqual(self.request("POST", "/unknown", request, BASE_HEADERS)[0], 404)
        for path in ("/v1/analyze", "/api/msa_engine"):
            self.assertEqual(self.request("POST", path, request)[0], 401)
            self.assertEqual(self.request("POST", path, request, {**BASE_HEADERS, "Authorization": "Bearer wrong"})[0], 401)
        with patch.dict(os.environ, {"MSA_ENGINE_TOKEN": "short"}):
            self.assertEqual(self.request("POST", "/api/msa_engine", request, {**BASE_HEADERS, "Authorization": "Bearer short"})[0], 401)
        self.assertEqual(self.request("POST", "/api/msa_engine", request, {**BASE_HEADERS, "Content-Type": "text/plain"})[0], 415)
        self.assertEqual(self.request("POST", "/api/msa_engine", request, {**BASE_HEADERS, "Content-Length": str(MAX_REQUEST_BYTES+1)})[0], 413)
        self.assertEqual(self.request("POST", "/api/msa_engine", {"method": "anova", "rows": []}, BASE_HEADERS)[0], 422)
        for _ in range(4):
            self.assertTrue(adapter._slots.acquire(blocking=False))
        try:
            self.assertEqual(self.request("POST", "/api/msa_engine", request, BASE_HEADERS)[0], 429)
        finally:
            for _ in range(4):
                adapter._slots.release()


if __name__ == "__main__":
    unittest.main()
