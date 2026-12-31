#!/usr/bin/env python3
"""Catalog + auth + booking smoke against a live gateway.

Usage: ./scripts/ci-api-smoke.py [gateway-base-url]
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import http_exchange, python_script


def need_json(label: str, url: str) -> object:
    status, body, _ = http_exchange(url, timeout=12)
    if status != 200:
        print(f"  ✗ {label} → HTTP {status} ({url})", file=sys.stderr)
        sys.stderr.buffer.write(body[:400])
        sys.stderr.write("\n")
        raise SystemExit(1)
    print(f"  ✓ {label}", file=sys.stderr)
    return json.loads(body.decode("utf-8"))


def need_status(label: str, url: str, expect: set[int], method: str = "GET") -> int:
    status, body, _ = http_exchange(url, timeout=12, method=method)
    if status not in expect:
        print(f"  ✗ {label} → HTTP {status} ({url})", file=sys.stderr)
        sys.stderr.buffer.write(body[:400])
        sys.stderr.write("\n")
        raise SystemExit(1)
    print(f"  ✓ {label} → {status}", file=sys.stderr)
    return status


def first_id(payload: object, label: str) -> str:
    items = payload.get("items") if isinstance(payload, dict) else None
    if not isinstance(items, list) or not items or not isinstance(items[0], dict):
        print(f"{label} is empty — seed did not run", file=sys.stderr)
        raise SystemExit(1)
    value = items[0].get("id")
    if not isinstance(value, str) or not value:
        print(f"{label} first item has no id", file=sys.stderr)
        raise SystemExit(1)
    return value


def main() -> int:
    base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5200"
    gateway = subprocess.run(python_script("ci-gateway-smoke.py") + [base], check=False)
    if gateway.returncode != 0:
        return gateway.returncode

    print(f"==> API smoke {base}")
    books = need_json("GET /api/books", f"{base}/api/books?page=1&pageSize=1")
    items = books.get("items") if isinstance(books, dict) else None
    if not isinstance(items, list) or not items:
        print("catalog is empty — seed did not run", file=sys.stderr)
        return 1
    book_id = items[0]["id"]

    need_json("GET /api/books/{id}", f"{base}/api/books/{book_id}")
    need_json("GET /api/books?search=1984", f"{base}/api/books?search=1984&page=1&pageSize=5")
    need_json("GET /api/books/cursor", f"{base}/api/books/cursor?limit=5")
    need_status(
        "GET /api/books/{unknown}",
        f"{base}/api/books/00000000-0000-4000-8000-00000000ffff",
        {404},
    )

    authors = need_json("GET /api/authors", f"{base}/api/authors?page=1&pageSize=5")
    author_id = first_id(authors, "authors")
    need_json("GET /api/authors/{id}", f"{base}/api/authors/{author_id}")
    need_json("GET /api/authors/cursor", f"{base}/api/authors/cursor?limit=5")

    categories = need_json(
        "GET /api/categories",
        f"{base}/api/categories?page=1&pageSize=5",
    )
    category_id = first_id(categories, "categories")
    need_json("GET /api/categories/{id}", f"{base}/api/categories/{category_id}")
    need_json("GET /api/categories/cursor", f"{base}/api/categories/cursor?limit=5")

    summaries_status, summaries_body, _ = http_exchange(
        f"{base}/api/books/summaries",
        timeout=12,
        method="POST",
        headers={"Content-Type": "application/json"},
        data=json.dumps({"ids": [book_id]}).encode("utf-8"),
    )
    if summaries_status not in {200, 401, 403}:
        print(f"  ✗ POST /api/books/summaries → HTTP {summaries_status}", file=sys.stderr)
        sys.stderr.buffer.write(summaries_body[:400])
        sys.stderr.write("\n")
        return 1
    if summaries_status == 200:
        summaries = json.loads(summaries_body.decode("utf-8"))
        if not isinstance(summaries, list) or not summaries:
            print("  ✗ POST /api/books/summaries returned no snapshot", file=sys.stderr)
            return 1
    print(f"  ✓ POST /api/books/summaries → {summaries_status}", file=sys.stderr)

    need_json("GET /api/auth/config", f"{base}/api/auth/config")
    roles = need_json("GET /api/auth/roles", f"{base}/api/auth/roles")
    if not isinstance(roles, list) or "Reader" not in roles:
        print("  ✗ GET /api/auth/roles missing Reader", file=sys.stderr)
        return 1
    need_status("GET /api/auth/me", f"{base}/api/auth/me", {200, 401})
    need_json("GET /api/bookings/policy", f"{base}/api/bookings/policy")
    need_status(
        "GET /api/bookings",
        f"{base}/api/bookings?page=1&pageSize=1",
        {200, 401},
    )
    need_status(
        "GET /api/internal/roles",
        f"{base}/api/internal/roles",
        {401, 403, 404},
    )
    need_status(
        "GET /api/books/export",
        f"{base}/api/books/export?take=1",
        {200, 401, 403},
    )

    print("==> Prometheus text")
    status, body, _ = http_exchange(f"{base}/metrics?format=prom", timeout=8)
    if status != 200 or b"spst_http_requests_total" not in body:
        print("  ✗ Prometheus metrics missing spst_http_requests_total", file=sys.stderr)
        return 1
    print("  ✓ prometheus")

    print("==> Gateway security headers")
    status, _, headers = http_exchange(f"{base}/health", timeout=5, method="HEAD")
    if status == 0:
        print("  ✗ missing X-Content-Type-Options", file=sys.stderr)
        return 1
    content_type = headers.get("x-content-type-options", "")
    frame = headers.get("x-frame-options", "")
    if "nosniff" not in content_type.lower():
        print("  ✗ missing X-Content-Type-Options", file=sys.stderr)
        return 1
    if frame.strip().upper() != "DENY":
        print("  ✗ missing X-Frame-Options", file=sys.stderr)
        return 1
    print("  ✓ security headers")

    print("API smoke: OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
