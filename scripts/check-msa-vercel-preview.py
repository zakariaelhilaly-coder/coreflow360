"""Measure an approved Q-NEXUS Preview without passing the token in arguments."""
import argparse
from getpass import getpass
import http.client
import json
import statistics
from time import perf_counter
from urllib.parse import urlsplit


def request(host, method, path, token=None):
    connection = http.client.HTTPSConnection(host, timeout=15)
    headers = {"Content-Type": "application/json"}
    if token is not None:
        headers["Authorization"] = "Bearer " + token
    body = (
        json.dumps({"method": "biais", "values": [9.9, 10.1, 10.3], "reference": 10})
        if method == "POST" else None
    )
    started = perf_counter()
    try:
        connection.request(method, path, body=body, headers=headers)
        response = connection.getresponse()
        if response.getheader("Content-Type", "").split(";")[0].strip() != "application/json":
            raise RuntimeError(f"Expected engine JSON, received HTTP {response.status}. Check Preview access.")
        data = json.loads(response.read(65_536))
        return response.status, data, (perf_counter() - started) * 1000
    finally:
        connection.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("preview", help="Exact q-nexus-recette Preview HTTPS origin from Vercel.")
    args = parser.parse_args()
    origin = urlsplit(args.preview)
    host = origin.hostname or ""
    if (origin.scheme != "https" or not host.startswith("q-nexus-recette-")
            or not host.endswith(".vercel.app") or host != origin.netloc
            or origin.path not in ("", "/") or origin.query or origin.fragment):
        parser.error("Provide an isolated q-nexus-recette Preview origin, never the production domain.")
    token = getpass("Preview MSA_ENGINE_TOKEN: ")
    if len(token) < 32:
        parser.error("The Preview token must contain at least 32 characters.")
    timings = []
    for _ in range(6):
        status, data, duration = request(host, "POST", "/v1/analyze", token)
        if (status != 200 or data.get("engine") != "q-nexus-msa/1.0.0"
                or abs(data.get("result", {}).get("bias", 999) - 0.1) > 1e-10):
            raise RuntimeError(f"Unexpected Preview analysis response (HTTP {status}).")
        timings.append(duration)
    status, health, _ = request(host, "GET", "/health")
    if status != 200 or health != {"status": "ok"}:
        raise RuntimeError(f"Unexpected Preview health result (HTTP {status}).")
    status, denied, _ = request(host, "POST", "/v1/analyze")
    if status != 401 or denied != {"error": "unauthorized"}:
        raise RuntimeError(f"Missing Bearer was not rejected by the engine (HTTP {status}).")
    if max(timings) >= 15_000:
        raise RuntimeError("Preview exceeded the Edge budget of 15 seconds.")
    print(f"First request: {timings[0]:.0f} ms; next five median {statistics.median(timings[1:]):.0f} ms, "
          f"max {max(timings[1:]):.0f} ms. Health 200, missing bearer 401.")


if __name__ == "__main__":
    main()
