#!/usr/bin/env python3
"""Production Next.js smoke: next start + public routes.

Usage: ./scripts/ci-next-smoke.py
Assumes `npm run build` already ran in web/.
"""

from __future__ import annotations

import os
import signal
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import ROOT, http_exchange, http_ok

WEB = ROOT / "web"


def tail(path: Path, lines: int = 80) -> None:
    if not path.is_file():
        return
    content = path.read_text(encoding="utf-8", errors="replace").splitlines()
    sys.stderr.write("\n".join(content[-lines:]) + "\n")


def need(base: str, path: str, expect: int = 200) -> None:
    status, body, _ = http_exchange(f"{base}{path}", timeout=20)
    if status != expect:
        print(f"  ✗ {path} → HTTP {status} (expected {expect})", file=sys.stderr)
        sys.stderr.buffer.write(body[:300])
        sys.stderr.write("\n")
        raise SystemExit(1)
    print(f"  ✓ {path}")


def main() -> int:
    port = os.environ.get("PORT", "3000")
    base = f"http://127.0.0.1:{port}"
    run_dir = Path(os.environ.get("SPST_CI_RUN_DIR", str(ROOT / ".run")))
    pidfile = run_dir / "next.pid"
    log = run_dir / "logs" / "next.log"
    pidfile.parent.mkdir(parents=True, exist_ok=True)
    log.parent.mkdir(parents=True, exist_ok=True)

    os.environ["NODE_ENV"] = "production"
    os.environ.setdefault("NEXT_PUBLIC_SITE_URL", base)
    os.environ.setdefault("NEXT_PUBLIC_API_URL", "http://127.0.0.1:5200")
    os.environ.setdefault("GATEWAY_URL", "http://127.0.0.1:5200")
    os.environ.setdefault("SPST_SESSION_SECRET", "ci-session-secret-at-least-32chars")
    os.environ.setdefault("NEXT_PUBLIC_CATALOG_DIRECT", "0")

    print(f"==> next start {base}")
    log_handle = log.open("w", encoding="utf-8")
    proc = subprocess.Popen(
        ["npx", "next", "start", "--hostname", "127.0.0.1", "--port", port],
        cwd=WEB,
        stdout=log_handle,
        stderr=subprocess.STDOUT,
        start_new_session=True,
    )
    pidfile.write_text(str(proc.pid), encoding="utf-8")

    try:
        ready = False
        for _ in range(40):
            if http_ok(f"{base}/", timeout=2):
                ready = True
                break
            if proc.poll() is not None:
                print("next start exited early", file=sys.stderr)
                tail(log)
                return 1
            time.sleep(1)
        if not ready:
            print("timeout waiting for Next", file=sys.stderr)
            tail(log)
            return 1

        for path in ("/", "/books", "/authors", "/categories", "/login", "/401"):
            need(base, path)

        status, body, _ = http_exchange(f"{base}/404", timeout=20)
        if status not in {200, 404}:
            print(f"  ✗ /404 → HTTP {status}", file=sys.stderr)
            return 1
        if "Stránka neexistuje".encode("utf-8") not in body:
            print("  ✗ /404 missing Slovak copy", file=sys.stderr)
            return 1
        print("  ✓ /404")

        for path in ("/sitemap.xml", "/robots.txt"):
            need(base, path)

        need(base, "/llms.txt", expect=410)
        need(base, "/overview.md", expect=410)

        _, _, headers = http_exchange(f"{base}/", timeout=8, method="HEAD")
        if "nosniff" not in headers.get("x-content-type-options", "").lower():
            print("  ✗ Next missing X-Content-Type-Options", file=sys.stderr)
            return 1
        print("  ✓ Next security headers")

        status, body, _ = http_exchange(
            f"{base}/api/bff/api/admin/dashboard",
            timeout=10,
            headers={"Authorization": "Bearer forged-ci-token"},
        )
        if status != 401:
            print(f"  ✗ BFF staff gate → HTTP {status} (expected 401)", file=sys.stderr)
            sys.stderr.buffer.write(body)
            return 1
        print("  ✓ BFF staff gate ignores forged Authorization")
        print("Next smoke: OK")
        return 0
    finally:
        if proc.poll() is None:
            try:
                os.killpg(proc.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                os.killpg(proc.pid, signal.SIGKILL)
        log_handle.close()
        if pidfile.exists():
            pidfile.unlink()


if __name__ == "__main__":
    raise SystemExit(main())
