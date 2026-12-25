#!/usr/bin/env bash
# Dump all SPST Postgres service databases. Encrypts with AES-256-CBC (openssl).
# Usage: ./scripts/pg-backup.sh [dest-dir]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck disable=SC1091
source "$ROOT/scripts/pg-backup-lib.sh"

DEST="${1:-$ROOT/.backups/pg-$(date +%Y%m%d-%H%M%S)}"
HOST="${Database__Postgres__Host:-${POSTGRES_HOST:-127.0.0.1}}"
PORT="${Database__Postgres__Port:-${POSTGRES_PORT:-5432}}"
USER="${Database__Postgres__Username:-${POSTGRES_USER:-spst}}"

spst_pg_require_password
spst_backup_prepare_crypto

DBS=(spst_book spst_booking spst_author spst_category spst_email spst_admin spst_auth spst_messaging spst_roles spst_logs)

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "Chýba pg_dump (brew install libpq / apt install postgresql-client)." >&2
  exit 1
fi

mkdir -p "$DEST"
chmod 700 "$DEST"
echo "==> Postgres backup → $DEST (host=$HOST port=$PORT encrypt=${SPST_BACKUP_ENCRYPT})"

for db in "${DBS[@]}"; do
  echo "  · $db"
  if [[ "${SPST_BACKUP_ENCRYPT}" == "1" ]]; then
    pg_dump -h "$HOST" -p "$PORT" -U "$USER" -d "$db" -Fc \
      | spst_backup_encrypt >"$DEST/${db}.dump.enc"
    chmod 600 "$DEST/${db}.dump.enc"
  else
    pg_dump -h "$HOST" -p "$PORT" -U "$USER" -d "$db" -Fc -f "$DEST/${db}.dump"
    chmod 600 "$DEST/${db}.dump"
  fi
done

echo "==> Hotovo. Obnova: ./scripts/pg-restore.sh $DEST"
