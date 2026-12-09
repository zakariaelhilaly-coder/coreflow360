import http.client
import json
import socket
from threading import Thread
import unittest
from unittest.mock import patch

from server import ENGINE, EngineServer, Handler


class HttpTests(unittest.TestCase):
    def test_token_and_analysis_contract(self):
        with patch.dict("os.environ", {"MSA_ENGINE_TOKEN": "local-fixture"}):
            with EngineServer(("127.0.0.1", 0), Handler) as server:
                runner = Thread(target=server.serve_forever, daemon=True)
                runner.start()
                try:
                    conn = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=3)
                    body = json.dumps({"method": "biais", "values": [9.9, 10.1, 10.3], "reference": 10})
                    headers = {"Content-Type": "application/json"}
                    conn.request("POST", "/v1/analyze", body, headers)
                    response = conn.getresponse()
                    self.assertEqual(response.status, 401)
                    response.read()
                    conn.request("POST", "/v1/analyze", body, {**headers, "Authorization": "Bearer local-fixture"})
                    response = conn.getresponse()
                    self.assertEqual(response.status, 200)
                    result = json.loads(response.read())
                    self.assertEqual(result["engine"], ENGINE)
                    self.assertAlmostEqual(result["result"]["bias"], .1)
                    conn.close()
                finally:
                    server.shutdown()
                    runner.join()


    def test_saturated_server_returns_429(self):
        with EngineServer(("127.0.0.1", 0), Handler) as server:
            for _ in range(4):
                self.assertTrue(server.slots.acquire(blocking=False))
            runner = Thread(target=server.serve_forever, daemon=True)
            runner.start()
            try:
                with socket.create_connection(("127.0.0.1", server.server_port), timeout=3) as conn:
                    self.assertIn(b"429 Too Many Requests", conn.recv(1024))
            finally:
                server.shutdown()
                runner.join()

if __name__ == "__main__":
    unittest.main()
