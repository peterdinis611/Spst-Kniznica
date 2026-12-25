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

if [[ "${Entra__Enabled:-}" != "true" ]]; then
  fail "Entra__Enabled must be true for Production deploy"
elif [[ -z "${Entra__TenantId:-}" || -z "${Entra__ClientId:-}" ]]; then
  fail "Entra__TenantId and Entra__ClientId are required"
else
  ok "Entra enabled"
fi

if [[ "${TURNSTILE_ENABLED:-}" != "true" && "${TURNSTILE_ENABLED:-}" != "1" && "${Turnstile__Enabled:-}" != "true" ]]; then
  fail "Turnstile must be enabled for Production deploy (TURNSTILE_ENABLED / Turnstile__Enabled)"
elif [[ -z "${TURNSTILE_SECRET_KEY:-${Turnstile__SecretKey:-}}" || -z "${NEXT_PUBLIC_TURNSTILE_SITE_KEY:-${Turnstile__SiteKey:-}}" ]]; then
  fail "Turnstile enabled but site/secret key missing"
else
  ok "Turnstile enabled"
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

if [[ "${Smtp__UseSsl:-false}" != "true" && "${Smtp__UseSsl:-}" != "1" ]]; then
  fail "Smtp__UseSsl must be true (STARTTLS) for Production deploy"
else
  ok "Smtp__UseSsl=true"
fi

BACKUP_KEY="${SPST_BACKUP_KEY:-${BACKUP_ENCRYPTION_KEY:-}}"
if [[ ${#BACKUP_KEY} -lt 16 ]]; then
  fail "SPST_BACKUP_KEY must be set (≥16) so Postgres dumps are encrypted"
else
  ok "Postgres backup encryption key set"
fi

# NotifyEmails must be deliverable under EmailDispatch allowed domains.
allowed_domains=()
idx=0
while true; do
  var="EmailDispatch__AllowedRecipientDomains__${idx}"
  val="${!var:-}"
  [[ -z "$val" ]] && break
  allowed_domains+=("$val")
  idx=$((idx + 1))
done
if [[ ${#allowed_domains[@]} -eq 0 ]]; then
  fail "EmailDispatch__AllowedRecipientDomains__0 must be set"
else
  notify_idx=0
  notify_ok=1
  while true; do
    nvar="Alerts__NotifyEmails__${notify_idx}"
    nemail="${!nvar:-}"
    [[ -z "$nemail" ]] && break
    domain="${nemail##*@}"
    match=0
    for allowed in "${allowed_domains[@]}"; do
      if [[ "$(printf '%s' "$domain" | tr '[:upper:]' '[:lower:]')" == "$(printf '%s' "$allowed" | tr '[:upper:]' '[:lower:]')" ]]; then
        match=1
        break
      fi
    done
    if [[ "$match" -eq 0 ]]; then
      fail "Alerts__NotifyEmails__${notify_idx}=$nemail is outside AllowedRecipientDomains"
      notify_ok=0
    fi
    notify_idx=$((notify_idx + 1))
  done
  if [[ "$notify_idx" -eq 0 ]]; then
    fail "Alerts__NotifyEmails__0 must be set for ops alerts"
  elif [[ "$notify_ok" -eq 1 ]]; then
    ok "NotifyEmails match AllowedRecipientDomains"
  fi
fi

# If the stack is already listening, refuse public binds on app ports (Caddy owns 80/443).
check_loopback_listen() {
  local port="$1"
  if command -v lsof >/dev/null 2>&1; then
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN 2>/dev/null | grep -Eq '\*:|0\.0\.0\.0:|\[::\]:'; then
      fail "port $port is listening on a public bind — keep app ports on 127.0.0.1 (firewall 80/443 only)"
      return
    fi
  elif command -v ss >/dev/null 2>&1; then
    if ss -lnt 2>/dev/null | grep -E ":${port}\\b" | grep -Eq '0\.0\.0\.0:|\[::\]:|\*:'; then
      fail "port $port is listening on a public bind — keep app ports on 127.0.0.1 (firewall 80/443 only)"
      return
    fi
  fi
}
for port in 3000 5200 5203 5204 5205 5206 5207 5208 5209 5210 5211 5212 5213 5214; do
  check_loopback_listen "$port"
done
ok "App ports stay off public binds when listening (or stack is down)"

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
