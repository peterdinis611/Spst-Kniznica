#!/usr/bin/env bash
# Catalog + auth + booking smoke against a live gateway.
# Usage: ./scripts/ci-api-smoke.sh [gateway-base-url]
set -euo pipefail

BASE="${1:-http://127.0.0.1:5200}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

"$ROOT/scripts/ci-gateway-smoke.sh" "$BASE"

need_json() {
  local label="$1"
  local url="$2"
  local tmp
  tmp="$(mktemp)"
  local code
  code="$(curl -sS --max-time 12 -o "$tmp" -w "%{http_code}" "$url" || true)"
  if [[ "$code" != "200" ]]; then
    echo "  ✗ $label → HTTP $code ($url)" >&2
    head -c 400 "$tmp" >&2 || true
    echo >&2
    rm -f "$tmp"
    exit 1
  fi
  echo "  ✓ $label" >&2
  cat "$tmp"
  rm -f "$tmp"
}

echo "==> API smoke ${BASE}"

books_json="$(need_json "GET /api/books" "${BASE}/api/books?page=1&pageSize=1")"
book_id="$(python3 -c 'import json,sys; body=json.loads(sys.argv[1]); items=body.get("items");
assert isinstance(items, list) and items, "catalog is empty — seed did not run"
print(items[0]["id"])' "$books_json")"

need_json "GET /api/books/{id}" "${BASE}/api/books/${book_id}" >/dev/null
need_json "GET /api/books?search=1984" "${BASE}/api/books?search=1984&page=1&pageSize=5" >/dev/null
need_json "GET /api/books/cursor" "${BASE}/api/books/cursor?limit=5" >/dev/null
need_json "GET /api/authors" "${BASE}/api/authors?page=1&pageSize=5" >/dev/null
need_json "GET /api/categories" "${BASE}/api/categories?page=1&pageSize=5" >/dev/null
need_json "GET /api/auth/config" "${BASE}/api/auth/config" >/dev/null
need_json "GET /api/bookings/policy" "${BASE}/api/bookings/policy" >/dev/null

echo "==> Prometheus text"
prom="$(curl -fsS --max-time 8 "${BASE}/metrics?format=prom")"
if ! grep -q "spst_http_requests_total" <<<"$prom"; then
  echo "  ✗ Prometheus metrics missing spst_http_requests_total" >&2
  exit 1
fi
echo "  ✓ prometheus"

echo "==> Gateway security headers"
headers="$(curl -fsSI --max-time 5 "${BASE}/health")"
echo "$headers" | grep -qi "x-content-type-options: *nosniff" || {
  echo "  ✗ missing X-Content-Type-Options" >&2
  exit 1
}
echo "$headers" | grep -qi "x-frame-options: *DENY" || {
  echo "  ✗ missing X-Frame-Options" >&2
  exit 1
}
echo "  ✓ security headers"

echo "API smoke: OK"
