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


def need(base: str, path: str, expect: int = 200) -> bytes:
    status, body, _ = http_exchange(f"{base}{path}", timeout=20)
    if status != expect:
        print(f"  ✗ {path} → HTTP {status} (expected {expect})", file=sys.stderr)
        sys.stderr.buffer.write(body[:300])
        sys.stderr.write("\n")
        raise SystemExit(1)
    print(f"  ✓ {path}")
    return body


def need_text(base: str, path: str, snippet: str) -> None:
    body = need(base, path)
    if snippet.encode("utf-8") not in body:
        print(f"  ✗ {path} missing {snippet!r}", file=sys.stderr)
        raise SystemExit(1)
    print(f"  ✓ {path} contains {snippet}")


def need_any(base: str, path: str, expect: set[int]) -> int:
    status, body, _ = http_exchange(f"{base}{path}", timeout=20)
    if status not in expect:
        print(
            f"  ✗ {path} → HTTP {status} (expected {sorted(expect)})",
            file=sys.stderr,
        )
        sys.stderr.buffer.write(body[:300])
        sys.stderr.write("\n")
        raise SystemExit(1)
    print(f"  ✓ {path} → {status}")
    return status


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

        for path in (
            "/",
            "/books",
            "/authors",
            "/categories",
            "/login",
            "/library",
            "/library/calendar",
            "/bookings",
            "/desk",
            "/usage-rules",
            "/report-issue",
            "/privacy",
            "/cookies",
            "/accessibility",
            "/contact",
            "/en",
            "/en/contact",
            "/en/privacy",
            "/en/cookies",
            "/en/accessibility",
            "/401",
            "/429",
            "/502",
            "/503",
        ):
            need(base, path)

        need_text(base, "/privacy", "Ochrana osobných údajov")
        need_text(base, "/contact", "00161705")
        need_text(base, "/accessibility", "Vyhlásenie o prístupnosti")
        need_text(base, "/usage-rules", "Boty a scraping")
        need_text(base, "/en", "School library catalogue")
        need_text(base, "/en/cookies", "Cookies and storage")
        need_text(base, "/en/accessibility", "Accessibility statement")

        status, body, _ = http_exchange(f"{base}/500", timeout=20)
        if status != 500:
            print(f"  ✗ /500 → HTTP {status} (expected 500)", file=sys.stderr)
            return 1
        if "Niečo sa pokazilo".encode("utf-8") not in body:
            print("  ✗ /500 missing Slovak copy", file=sys.stderr)
            return 1
        print("  ✓ /500")

        status, body, _ = http_exchange(f"{base}/404", timeout=20)
        if status not in {200, 404}:
            print(f"  ✗ /404 → HTTP {status}", file=sys.stderr)
            return 1
        if "Stránka neexistuje".encode("utf-8") not in body:
            print("  ✗ /404 missing Slovak copy", file=sys.stderr)
            return 1
        print("  ✓ /404")

        sitemap = need(base, "/sitemap.xml")
        for snippet in (
            "/books",
            "/privacy",
            "/cookies",
            "/accessibility",
            "/contact",
            "/en",
            "/en/privacy",
            "/usage-rules",
        ):
            if snippet.encode("utf-8") not in sitemap:
                print(f"  ✗ sitemap missing {snippet}", file=sys.stderr)
                return 1
        print("  ✓ sitemap legal routes")

        robots = need(base, "/robots.txt")
        for snippet in (
            "/privacy",
            "/cookies",
            "/accessibility",
            "/en",
            "Disallow: /admin",
        ):
            if snippet.encode("utf-8") not in robots:
                print(f"  ✗ robots missing {snippet}", file=sys.stderr)
                return 1
        print("  ✓ robots legal routes")

        need(base, "/llms.txt", expect=410)
        need(base, "/overview.md", expect=410)

        _, _, headers = http_exchange(f"{base}/", timeout=8, method="HEAD")
        if "nosniff" not in headers.get("x-content-type-options", "").lower():
            print("  ✗ Next missing X-Content-Type-Options", file=sys.stderr)
            return 1
        if headers.get("x-frame-options", "").strip().upper() != "DENY":
            print("  ✗ Next missing X-Frame-Options", file=sys.stderr)
            return 1
        if not (
            headers.get("content-security-policy")
            or headers.get("content-security-policy-report-only")
        ):
            print("  ✗ Next missing Content-Security-Policy", file=sys.stderr)
            return 1
        print("  ✓ Next security headers")

        for path in (
            "/api/bff/api/books?page=1&pageSize=1",
            "/api/bff/api/authors?page=1&pageSize=1",
            "/api/bff/api/categories?page=1&pageSize=1",
            "/api/bff/api/bookings/policy",
            "/api/bff/api/auth/config",
        ):
            need_any(base, path, {200, 502})

        need(base, "/api/bff/api/internal/roles", expect=403)
        need(base, "/api/bff/secret", expect=403)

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
