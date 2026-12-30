#!/usr/bin/env bash
# Docker test mode: compose profile `app` so SQLite + Development + DevAuth.
# Ekvivalent ./scripts/start-test.sh, ale .NET + Next bežia v kontajneroch.
#
# Usage:
#   ./scripts/start-docker-test.sh
#   ./scripts/start-docker-test.sh --fresh     # zmaž SQLite v kontajneroch a seed od nuly
#   ./scripts/start-docker-test.sh --no-build  # bez rebuild imageov
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

COMPOSE=(docker compose -f docker-compose.yml -f deploy/docker/compose.test.yml --profile app)
APP_SERVICES=(
  web gateway book category messaging cache author booking workers
  auth admin email roles logs analytics
)

FRESH=0
BUILD=1

usage() {
  cat <<EOF
Usage: $(basename "$0") [options]

  Spustí SPST v Dockri v test móde: SQLite, Development, DevAuth (bez Entra).

Options:
  --fresh       zmaž SQLite dáta v app kontajneroch pred štartom
  --no-build    nespúšťaj docker compose build
  -h, --help    táto nápoveda

Stop:  ./scripts/stop-docker-app.sh
EOF
}

for arg in "$@"; do
  case "$arg" in
    --fresh) FRESH=1 ;;
    --no-build) BUILD=0 ;;
    -h|--help) usage; exit 0 ;;
    *)
      echo "Neznámy argument: $arg" >&2
      usage >&2
      exit 1
      ;;
  esac
done

docker_ready() {
  python3 - "$1" <<'PY'
import subprocess, sys
try:
    r = subprocess.run(
        ["docker", "info"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        timeout=float(sys.argv[1]),
    )
    sys.exit(0 if r.returncode == 0 else 1)
except subprocess.TimeoutExpired:
    sys.exit(124)
PY
}

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker nie je nainštalovaný." >&2
  exit 1
fi
echo "==> Kontrolujem Docker daemon..."
if ! docker_ready 8; then
  echo "Docker daemon nebeží alebo neodpovedá." >&2
  echo "Otvor Docker Desktop a počkaj, kým je engine zelený." >&2
  echo "Ak visí: reštartni Docker Desktop. Plný disk engine zhadzuje (ENOSPC)." >&2
  exit 1
fi

if [[ -f "$ROOT/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env"
  set +a
  echo "==> Načítané $ROOT/.env"
elif [[ -f "$ROOT/.env.example" ]]; then
  echo "==> Tip: skopíruj .env.example → .env"
fi

export COMPOSE_PARALLEL_LIMIT="${COMPOSE_PARALLEL_LIMIT:-1}"
export SPST_DOCKER_DB_PROVIDER=Sqlite
export SPST_DOCKER_CACHE_ENABLED=false
export SPST_DOCKER_ASPNET_ENV=Development
export Entra__Enabled=false
export SPST_DEV_ADMIN=1
export Cache__Enabled=false
export InternalApi__AllowInsecureDefaultKey=true
if [[ -z "${InternalApi__SharedKey:-}" ]]; then
  export InternalApi__SharedKey=spst-dev-internal-key-change-me
fi

echo "==> Test mode v Dockri (SQLite + Development + DevAuth)"
echo "  · Database__Provider=Sqlite"
echo "  · Entra__Enabled=false · SPST_DEV_ADMIN=1"
echo "  · Cache__Enabled=false · Kafka/Rabbit zapnuté"

echo "==> Zastavujem host procesy (porty 3000 / 5200–5215)"
"$ROOT/scripts/stop-all.sh" >/dev/null

if [[ "$FRESH" -eq 1 ]]; then
  echo "==> --fresh: mažem app kontajnery (SQLite v image FS)"
  "${COMPOSE[@]}" rm -sf "${APP_SERVICES[@]}" >/dev/null || true
fi

if [[ "$BUILD" -eq 1 ]]; then
  echo "==> Building app images sequentially"
  for svc in "${APP_SERVICES[@]}"; do
    echo "  · $svc"
    "${COMPOSE[@]}" build "$svc"
  done
fi

echo "==> ${COMPOSE[*]} up -d --no-build"
"${COMPOSE[@]}" up -d --no-build

echo "==> Čakám na health gateway + web..."
ok=0
for _ in $(seq 1 90); do
  gw="$("${COMPOSE[@]}" ps gateway --format '{{.Health}}' 2>/dev/null || true)"
  web="$("${COMPOSE[@]}" ps web --format '{{.Health}}' 2>/dev/null || true)"
  if [[ "$gw" == "healthy" && "$web" == "healthy" ]]; then
    ok=1
    break
  fi
  sleep 2
done

echo
"${COMPOSE[@]}" ps
echo
if [[ "$ok" -eq 1 ]]; then
  echo "✓ Docker test stack ready"
  echo "  Frontend  http://127.0.0.1:3000"
  echo "  Gateway   http://127.0.0.1:5200/health"
  echo "  Stop:     ./scripts/stop-docker-app.sh"
else
  echo "! Gateway/web ešte nie sú healthy. Log: docker compose --profile app logs --tail=80" >&2
  exit 1
fi
