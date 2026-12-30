#!/usr/bin/env bash
# Spustí celý SPST stack v Dockri (compose profile `app`).
# Predvolený lokálny vývoj ostáva ./scripts/start-all.sh (host procesy).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

APP_SERVICES=(
  gateway book category messaging cache author booking workers
  auth admin email roles logs analytics web
)

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker nie je nainštalovaný." >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "Docker daemon nebeží. Spusti Docker Desktop." >&2
  exit 1
fi

if [[ -f "$ROOT/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env"
  set +a
  echo "==> Načítané $ROOT/.env"
elif [[ -f "$ROOT/.env.example" ]]; then
  echo "==> Tip: skopíruj .env.example → .env (Entra / InternalApi kľúče)"
fi

echo "==> Zastavujem host procesy (porty 3000 / 5200–5215)"
"$ROOT/scripts/stop-all.sh" >/dev/null

echo "==> docker compose --profile app up -d --build"
docker compose --profile app up -d --build

echo "==> Čakám na health gateway + web..."
ok=0
for _ in $(seq 1 90); do
  gw="$(docker compose --profile app ps gateway --format '{{.Health}}' 2>/dev/null || true)"
  web="$(docker compose --profile app ps web --format '{{.Health}}' 2>/dev/null || true)"
  if [[ "$gw" == "healthy" && "$web" == "healthy" ]]; then
    ok=1
    break
  fi
  sleep 2
done

echo
docker compose --profile app ps
echo
if [[ "$ok" -eq 1 ]]; then
  echo "✓ App stack ready"
  echo "  Frontend  http://127.0.0.1:3000"
  echo "  Gateway   http://127.0.0.1:5200/health"
  echo "  Stop:     ./scripts/stop-docker-app.sh"
else
  echo "! Gateway/web ešte nie sú healthy. Log: docker compose --profile app logs --tail=80" >&2
  exit 1
fi
