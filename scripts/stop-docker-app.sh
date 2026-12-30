#!/usr/bin/env bash
# Zastaví kontajnery compose profile `app`. Infra (Postgres/Redis/Kafka/Rabbit) ostane bežať.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

APP_SERVICES=(
  web gateway book category messaging cache author booking workers
  auth admin email roles logs analytics
)

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker nie je nainštalovaný." >&2
  exit 1
fi

echo "==> Stopping compose profile app..."
docker compose --profile app stop "${APP_SERVICES[@]}"
echo "==> Done. Infra ostáva hore (postgres/redis/rabbitmq/kafka)."
echo "    Celý compose down: docker compose --profile app down"
