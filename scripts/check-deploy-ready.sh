#!/usr/bin/env bash
# Hard gate before Production host start. Loads optional env file.
# Usage:
#   ./scripts/check-deploy-ready.sh
#   ./scripts/check-deploy-ready.sh /etc/spst/kniznica.env
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${1:-}"

if [[ -n "$ENV_FILE" ]]; then
  if [[ ! -f "$ENV_FILE" ]]; then
    echo "Env file not found: $ENV_FILE" >&2
    exit 1
  fi
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
elif [[ -f "$ROOT/.env.production" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env.production"
  set +a
elif [[ -f "$ROOT/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env"
  set +a
fi

export ASPNETCORE_ENVIRONMENT=Production
export DOTNET_ENVIRONMENT=Production
export SPST_FORCE_ENVIRONMENT=Production
if [[ -n "$ENV_FILE" ]]; then
  export SPST_ENV_FILE="$ENV_FILE"
elif [[ -f "$ROOT/.env.production" ]]; then
  export SPST_ENV_FILE="$ROOT/.env.production"
fi

echo "==> Deploy-ready gate (Production hard mode)"
echo

FAILED=0
fail() { echo "  ✗ $*" >&2; FAILED=1; }
ok() { echo "  ✓ $*"; }

# Overlays (static)
if ! bash "$ROOT/scripts/check-production-overlays.sh"; then
  FAILED=1
fi

echo
# Secrets (force Production semantics — ignores Development in local .env)
if ! bash "$ROOT/scripts/check-production-secrets.sh"; then
  FAILED=1
fi

echo
# Extra deploy checks
SITE="${SITE_URL:-${NEXT_PUBLIC_SITE_URL:-}}"
if [[ -z "$SITE" || "$SITE" == *"localhost"* || "$SITE" != https://* ]]; then
  fail "SITE_URL must be public https://… (got: ${SITE:-empty})"
else
  ok "SITE_URL=$SITE"
fi

# Browser stays same-origin (BFF); Next talks to gateway on loopback.
GW="${GATEWAY_URL:-${NEXT_PUBLIC_API_URL:-}}"
if [[ -z "$GW" ]]; then
  fail "GATEWAY_URL (or NEXT_PUBLIC_API_URL) must point at loopback gateway"
elif [[ "$GW" != http://127.0.0.1:* && "$GW" != http://localhost:* ]]; then
  fail "GATEWAY_URL must be loopback http://127.0.0.1:5200 (got: $GW) — do not expose gateway publicly"
else
  ok "GATEWAY_URL=$GW"
fi

CATALOG_DIRECT="${NEXT_PUBLIC_CATALOG_DIRECT:-0}"
if [[ "$CATALOG_DIRECT" != "0" ]]; then
  fail "NEXT_PUBLIC_CATALOG_DIRECT must be 0 behind Caddy→Next (got: $CATALOG_DIRECT)"
else
  ok "NEXT_PUBLIC_CATALOG_DIRECT=0"
fi

SESSION_SECRET="${SPST_SESSION_SECRET:-}"
if [[ ${#SESSION_SECRET} -lt 32 ]]; then
  fail "SPST_SESSION_SECRET must be ≥32 chars and independent of InternalApi__SharedKey"
elif [[ -n "${InternalApi__SharedKey:-}" && "$SESSION_SECRET" == "${InternalApi__SharedKey}" ]]; then
  fail "SPST_SESSION_SECRET must differ from InternalApi__SharedKey"
else
  clash=0
  # shellcheck disable=SC1091
  source "$ROOT/scripts/internal-api-keys.sh"
  for service in "${SPST_INTERNAL_SERVICES[@]}"; do
    incoming="$(spst_incoming_key_for "$service")"
    if [[ -n "$incoming" && "$SESSION_SECRET" == "$incoming" ]]; then
      fail "SPST_SESSION_SECRET must differ from InternalApi__IncomingKey_${service}"
      clash=1
    fi
  done
  if [[ "$clash" -eq 0 ]]; then
    ok "Session seal secret set"
  fi
fi

if [[ "${TURNSTILE_ENABLED:-}" != "true" && "${TURNSTILE_ENABLED:-}" != "1" && "${Turnstile__Enabled:-}" != "true" ]]; then
  echo "  · tip: Turnstile not enabled — set TURNSTILE_ENABLED=true + secrets for login bot resistance"
else
  if [[ -z "${TURNSTILE_SECRET_KEY:-${Turnstile__SecretKey:-}}" || -z "${NEXT_PUBLIC_TURNSTILE_SITE_KEY:-${Turnstile__SiteKey:-}}" ]]; then
    fail "Turnstile enabled but site/secret key missing"
  else
    ok "Turnstile enabled"
  fi
fi

if [[ "${InternalApi__AllowInsecureDefaultKey:-false}" == "true" ]]; then
  fail "InternalApi__AllowInsecureDefaultKey must be false"
else
  ok "AllowInsecureDefaultKey=false"
fi

if [[ "${Database__Provider:-}" != "PostgreSql" && "${Database__Provider:-}" != "Postgres" && "${Database__Provider:-}" != "Npgsql" ]]; then
  fail "Database__Provider must be PostgreSql for Production deploy"
else
  ok "Database__Provider=$Database__Provider"
fi

PG_PASS="${Database__Postgres__Password:-${POSTGRES_PASSWORD:-}}"
if [[ -z "$PG_PASS" ]]; then
  fail "Postgres password empty"
elif [[ "$PG_PASS" == "spst" || ${#PG_PASS} -lt 16 ]]; then
  fail "Postgres password must be at least 16 chars and not the local default"
else
  ok "Postgres password set"
fi

REDIS_CS="${Cache__ConnectionString:-}"
if [[ "$REDIS_CS" != *"password="* && -z "${REDIS_PASSWORD:-}" ]]; then
  fail "Redis password required (REDIS_PASSWORD or Cache__ConnectionString with password=)"
else
  ok "Redis password set"
fi

RABBIT_PASS="${RabbitMq__Password:-${RABBITMQ_DEFAULT_PASS:-}}"
if [[ -z "$RABBIT_PASS" || "$RABBIT_PASS" == "guest" ]]; then
  fail "RabbitMQ password must be set and not guest"
else
  ok "RabbitMQ password set"
fi

if [[ "${Smtp__Enabled:-false}" != "true" ]]; then
  fail "Smtp__Enabled must be true for Production deploy"
else
  ok "Smtp__Enabled=true"
fi

TEMPLATES="$ROOT/src/EmailService/Templates"
for f in loan-borrowed.html loan-returned.html loan-due-reminder.html waitlist-promotion.html; do
  if [[ ! -f "$TEMPLATES/$f" ]]; then
    fail "Missing email template Templates/$f — run: cd web && npm run emails:build"
  fi
done
ok "Email HTML templates present"

echo
if [[ "$FAILED" -ne 0 ]]; then
  echo "Deploy-ready: FAIL — oprav vyššie a skús znova." >&2
  exit 1
fi
echo "Deploy-ready: OK"
