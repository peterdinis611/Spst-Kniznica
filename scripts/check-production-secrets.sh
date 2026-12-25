#!/usr/bin/env bash
# Fail closed if Production-ish env still has placeholder secrets.
# Usage: ./scripts/check-production-secrets.sh
# Honours env already exported or loaded from repo .env
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Optional override file (deploy): SPST_ENV_FILE=/etc/spst/kniznica.env
ENV_FILE="${SPST_ENV_FILE:-}"
if [[ -n "$ENV_FILE" && -f "$ENV_FILE" ]]; then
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

# Deploy gate can pin Production even if a local .env says Development.
if [[ -n "${SPST_FORCE_ENVIRONMENT:-}" ]]; then
  ASPNETCORE_ENVIRONMENT="$SPST_FORCE_ENVIRONMENT"
  DOTNET_ENVIRONMENT="$SPST_FORCE_ENVIRONMENT"
fi

FAILED=0
warn() { echo "  ✗ $*" >&2; FAILED=1; }
ok() { echo "  ✓ $*"; }

echo "==> Production secrets / hardening check"
echo

ENV_NAME="${ASPNETCORE_ENVIRONMENT:-Production}"
if [[ "$ENV_NAME" == "Development" || "$ENV_NAME" == "LoadTest" ]]; then
  echo "  · ASPNETCORE_ENVIRONMENT=$ENV_NAME (soft mode — warnings only for placeholders)"
else
  echo "  · ASPNETCORE_ENVIRONMENT=$ENV_NAME (hard mode)"
fi

# shellcheck disable=SC1091
source "$ROOT/scripts/internal-api-keys.sh"

DEFAULT_KEY="spst-dev-internal-key-change-me"
if [[ "$ENV_NAME" == "Production" ]]; then
  seen_keys=""
  missing=0
  for service in "${SPST_INTERNAL_SERVICES[@]}"; do
    key="$(spst_incoming_key_for "$service")"
    if [[ -z "$key" || "$key" == "$DEFAULT_KEY" ]]; then
      warn "InternalApi__IncomingKey_${service} chýba alebo je placeholder"
      missing=1
    elif [[ ${#key} -lt 32 ]]; then
      warn "InternalApi__IncomingKey_${service} má menej ako 32 znakov"
      missing=1
    elif [[ " $seen_keys " == *" $key "* ]]; then
      warn "InternalApi__IncomingKey_${service} nie je unikátny"
      missing=1
    else
      seen_keys+=" $key"
    fi
  done
  if [[ "$missing" -eq 0 ]]; then
    ok "InternalApi per-service IncomingKey nastavené"
  fi
else
  KEY="${InternalApi__SharedKey:-}"
  if [[ -z "$KEY" || "$KEY" == "$DEFAULT_KEY" ]]; then
    warn "InternalApi__SharedKey chýba alebo je placeholder"
  elif [[ ${#KEY} -lt 32 ]]; then
    warn "InternalApi__SharedKey má menej ako 32 znakov"
  else
    ok "InternalApi__SharedKey nastavený"
  fi
fi

ALLOW_INSECURE="${InternalApi__AllowInsecureDefaultKey:-false}"
if [[ "$ALLOW_INSECURE" == "true" && "$ENV_NAME" == "Production" ]]; then
  warn "InternalApi__AllowInsecureDefaultKey=true v Production"
else
  ok "AllowInsecureDefaultKey nie je zapnutý pre Production"
fi

ENTRA="${Entra__Enabled:-false}"
if [[ "$ENTRA" != "true" && "$ENV_NAME" == "Production" ]]; then
  warn "Entra__Enabled nie je true (Production by mal používať Entra)"
else
  ok "Entra__Enabled=$ENTRA"
fi

if [[ "$ENV_NAME" == "Production" ]]; then
  TURNSTILE_ON=0
  if [[ "${TURNSTILE_ENABLED:-}" == "true" || "${TURNSTILE_ENABLED:-}" == "1" || "${Turnstile__Enabled:-}" == "true" ]]; then
    TURNSTILE_ON=1
  fi
  if [[ "$TURNSTILE_ON" -eq 0 ]]; then
    warn "Turnstile nie je zapnutý (TURNSTILE_ENABLED / Turnstile__Enabled)"
  elif [[ -z "${TURNSTILE_SECRET_KEY:-${Turnstile__SecretKey:-}}" || -z "${NEXT_PUBLIC_TURNSTILE_SITE_KEY:-${Turnstile__SiteKey:-}}" ]]; then
    warn "Turnstile je zapnutý, ale chýba site/secret key"
  else
    ok "Turnstile zapnutý"
  fi

  if [[ "${Smtp__Enabled:-false}" == "true" && "${Smtp__UseSsl:-false}" != "true" ]]; then
    warn "Smtp__UseSsl musí byť true pri zapnutom SMTP"
  elif [[ "${Smtp__Enabled:-false}" == "true" ]]; then
    ok "Smtp TLS/STARTTLS"
  fi
fi

SITE="${SITE_URL:-${NEXT_PUBLIC_SITE_URL:-${Cors__SiteUrl:-}}}"
if [[ -z "$SITE" || "$SITE" == *"localhost"* ]]; then
  warn "SITE_URL / NEXT_PUBLIC_SITE_URL vyzerá lokálne — CORS pre katalóg (CATALOG_DIRECT) zlyhá vonku"
else
  ok "SITE_URL=$SITE"
fi

check_signing() {
  local var="$1"
  local require_var="$2"
  local val="${!var:-}"
  local req="${!require_var:-true}"
  if [[ "$ENV_NAME" == "Production" && "$req" != "false" ]]; then
    if [[ -z "$val" || ${#val} -lt 32 ]]; then
      warn "${var} chýba alebo je krátky (min. 32 znakov pri RequireSigning)"
    else
      ok "$var nastavený"
    fi
  else
    ok "$var (skip — non-Production / RequireSigning off)"
  fi
}
check_signing Kafka__SigningSecret Kafka__RequireSigning
check_signing RabbitMq__SigningSecret RabbitMq__RequireSigning

METRICS_REQ="${Metrics__RequireKey:-}"
if [[ "$ENV_NAME" == "Production" && "$METRICS_REQ" == "false" ]]; then
  warn "Metrics__RequireKey=false v Production — /metrics bude verejné"
else
  ok "Metrics__RequireKey=${METRICS_REQ:-true (overlay)}"
fi

SSL="${Database__Postgres__SslMode:-}"
if [[ "$ENV_NAME" == "Production" && -n "${Database__Provider:-}" && "${Database__Provider}" =~ [Pp]ostgre ]]; then
  if [[ -z "$SSL" || "$SSL" == "Disable" || "$SSL" == "Prefer" ]]; then
    echo "  · tip: pre managed Postgres nastav Database__Postgres__SslMode=Require (aktuálne: ${SSL:-unset})"
  else
    ok "Database__Postgres__SslMode=$SSL"
  fi
fi

HTTPS="${ASPNETCORE_URLS:-}"
if [[ "$ENV_NAME" == "Production" && "$HTTPS" != *"https"* ]]; then
  echo "  · tip: nastav HTTPS (proxy/HSTS) — ASPNETCORE_URLS=$HTTPS"
fi

echo
if [[ "$FAILED" -ne 0 ]]; then
  if [[ "$ENV_NAME" == "Development" || "$ENV_NAME" == "LoadTest" ]]; then
    echo "Hardening: nájdené slabiny (povolené v $ENV_NAME)."
    exit 0
  fi
  echo "Hardening: oprav secrets pred Production." >&2
  exit 1
fi

echo "Hardening: OK"
