#!/usr/bin/env python3
"""Optional local/CI helper: verify gateway liveness + readiness once the stack is up.

Usage: ./scripts/ci-gateway-smoke.py [gateway-base-url]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import http_exchange, http_ok


def main() -> int:
    base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5200"

    print(f"==> Gateway live  {base}/health")
    live_status, live_body, _ = http_exchange(f"{base}/health", timeout=3)
    if live_status != 200:
        print(f"  ✗ live → HTTP {live_status}", file=sys.stderr)
        return 1
    try:
        live = json.loads(live_body.decode("utf-8") or "{}")
    except json.JSONDecodeError:
        live = {}
    if isinstance(live, dict) and live.get("status") not in {None, "Healthy", "Degraded"}:
        print(f"  ✗ live status {live.get('status')}", file=sys.stderr)
        return 1
    print("  ✓ live")

    print(f"==> Gateway ready {base}/health/ready")
    ready_status, ready_body, _ = http_exchange(f"{base}/health/ready", timeout=15)
    if ready_status != 200:
        print("  ✗ ready failed — BookService or BookingService not healthy")
        return 1
    try:
        ready = json.loads(ready_body.decode("utf-8") or "{}")
    except json.JSONDecodeError:
        ready = {}
    if isinstance(ready, dict) and ready.get("status") not in {
        None,
        "Healthy",
        "Degraded",
    }:
        print(f"  ✗ ready status {ready.get('status')}", file=sys.stderr)
        return 1
    print("  ✓ ready (book + booking)")

    print(f"==> Gateway metrics {base}/metrics")
    if http_ok(f"{base}/metrics", timeout=8):
        print("  ✓ metrics")
    else:
        print("  ✗ metrics missing")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
