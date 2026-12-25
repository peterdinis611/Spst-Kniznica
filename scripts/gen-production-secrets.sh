#!/usr/bin/env bash
# Print Production secret values to paste into deploy/env.production.example copy.
# Does not write files — stdout only.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck disable=SC1091
source "$ROOT/scripts/internal-api-keys.sh"

rand() {
  openssl rand -base64 48 | tr -d '\n' | tr '+/' '-_' | head -c 48
  echo
}

echo "# Paste into /etc/spst/kniznica.env (do not commit)"
echo "# SharedKey ostáva prázdny — Production používa per-service IncomingKey."
echo "InternalApi__SharedKey="
for service in "${SPST_INTERNAL_SERVICES[@]}"; do
  echo "InternalApi__IncomingKey_${service}=$(rand)"
done
echo "SPST_SESSION_SECRET=$(rand)"
echo "Metrics__ApiKey=$(rand)"
echo "Kafka__SigningSecret=$(rand)"
echo "RabbitMq__SigningSecret=$(rand)"
echo "Database__Postgres__Password=$(rand)"
echo "POSTGRES_PASSWORD=$(rand)"
echo "SPST_BACKUP_KEY=$(rand)"
echo "RabbitMq__Password=$(rand)"
echo "RABBITMQ_DEFAULT_PASS=$(rand)"
echo
echo "# Optional Grafana (compose profile observability)"
echo "GRAFANA_ADMIN_PASSWORD=$(rand)"
