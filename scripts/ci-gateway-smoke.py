#!/usr/bin/env python3
"""Optional local/CI helper: verify gateway liveness + readiness once the stack is up.

Usage: ./scripts/ci-gateway-smoke.py [gateway-base-url]
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import http_ok


def main() -> int:
    base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5200"

    print(f"==> Gateway live  {base}/health")
    if not http_ok(f"{base}/health", timeout=3):
        return 1
    print("  ✓ live")

    print(f"==> Gateway ready {base}/health/ready")
    if http_ok(f"{base}/health/ready", timeout=15):
        print("  ✓ ready (book + booking)")
    else:
        print("  ✗ ready failed — BookService or BookingService not healthy")
        return 1

    print(f"==> Gateway metrics {base}/metrics")
    if http_ok(f"{base}/metrics", timeout=8):
        print("  ✓ metrics")
    else:
        print("  ✗ metrics missing")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
