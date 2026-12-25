#!/usr/bin/env bash
# Production Next.js smoke: next start + public routes.
# Usage: ./scripts/ci-next-smoke.sh
# Assumes `npm run build` already ran in web/.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WEB="$ROOT/web"
PORT="${PORT:-3000}"
BASE="http://127.0.0.1:${PORT}"
PIDFILE="${SPST_CI_RUN_DIR:-$ROOT/.run}/next.pid"
LOG="${SPST_CI_RUN_DIR:-$ROOT/.run}/logs/next.log"

mkdir -p "$(dirname "$PIDFILE")" "$(dirname "$LOG")"

export NODE_ENV=production
export NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-$BASE}"
export NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://127.0.0.1:5200}"
export GATEWAY_URL="${GATEWAY_URL:-http://127.0.0.1:5200}"
export SPST_SESSION_SECRET="${SPST_SESSION_SECRET:-ci-session-secret-at-least-32chars}"
export NEXT_PUBLIC_CATALOG_DIRECT="${NEXT_PUBLIC_CATALOG_DIRECT:-0}"

cleanup() {
  if [[ -f "$PIDFILE" ]]; then
    kill "$(cat "$PIDFILE")" 2>/dev/null || true
  fi
}
trap cleanup EXIT

echo "==> next start ${BASE}"
(
  cd "$WEB"
  nohup npx next start --hostname 127.0.0.1 --port "$PORT" >"$LOG" 2>&1 &
  echo $! >"$PIDFILE"
)

for i in $(seq 1 40); do
  if curl -fsS --max-time 2 "$BASE/" >/dev/null 2>&1; then
    break
  fi
  if ! kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
    echo "next start exited early" >&2
    tail -n 80 "$LOG" >&2 || true
    exit 1
  fi
  sleep 1
  if [[ "$i" -eq 40 ]]; then
    echo "timeout waiting for Next" >&2
    tail -n 80 "$LOG" >&2 || true
    exit 1
  fi
done

need() {
  local path="$1"
  local expect="${2:-200}"
  local code
  code="$(curl -sS --max-time 20 -o /tmp/next-smoke.out -w "%{http_code}" "${BASE}${path}" || true)"
  if [[ "$code" != "$expect" ]]; then
    echo "  ✗ ${path} → HTTP $code (expected $expect)" >&2
    head -c 300 /tmp/next-smoke.out >&2 || true
    echo >&2
    exit 1
  fi
  echo "  ✓ ${path}"
}

need /
need /books
need /authors
need /categories
need /login
need /401
# /404 is an alias that calls notFound() — HTTP 404 with Slovak UI is success.
code_404="$(curl -sS --max-time 20 -o /tmp/next-404.out -w "%{http_code}" "${BASE}/404" || true)"
if [[ "$code_404" != "200" && "$code_404" != "404" ]]; then
  echo "  ✗ /404 → HTTP $code_404" >&2
  exit 1
fi
if ! grep -q "Stránka neexistuje" /tmp/next-404.out; then
  echo "  ✗ /404 missing Slovak copy" >&2
  exit 1
fi
echo "  ✓ /404"
need /sitemap.xml
need /robots.txt
need /llms.txt

home_headers="$(curl -fsSI --max-time 8 "$BASE/")"
echo "$home_headers" | grep -qi "x-content-type-options: *nosniff" || {
  echo "  ✗ Next missing X-Content-Type-Options" >&2
  exit 1
}
echo "  ✓ Next security headers"

# Staff BFF must fail closed without a session cookie, even with a forged Bearer.
bff_code="$(curl -sS --max-time 10 -o /tmp/next-bff.out -w "%{http_code}" \
  -H "Authorization: Bearer forged-ci-token" \
  "${BASE}/api/bff/api/admin/dashboard" || true)"
if [[ "$bff_code" != "401" ]]; then
  echo "  ✗ BFF staff gate → HTTP $bff_code (expected 401)" >&2
  cat /tmp/next-bff.out >&2 || true
  exit 1
fi
echo "  ✓ BFF staff gate ignores forged Authorization"

echo "Next smoke: OK"
