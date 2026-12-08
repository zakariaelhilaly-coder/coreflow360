import http.client
import json
from threading import Thread
import unittest
from unittest.mock import patch

from server import ENGINE, Handler, ThreadingHTTPServer


class HttpTests(unittest.TestCase):
    def test_token_and_analysis_contract(self):
        with patch.dict("os.environ", {"MSA_ENGINE_TOKEN": "local-fixture"}):
            with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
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


if __name__ == "__main__":
    unittest.main()
