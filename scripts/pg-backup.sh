#!/usr/bin/env bash
# Dump all SPST Postgres service databases, then encrypt each dump.
# Usage: ./scripts/pg-backup.sh [dest-dir]
# Requires: Database__Postgres__Password or POSTGRES_PASSWORD, SPST_BACKUP_KEY (≥32).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEST="${1:-$ROOT/.backups/pg-$(date +%Y%m%d-%H%M%S)}"
HOST="${Database__Postgres__Host:-${POSTGRES_HOST:-127.0.0.1}}"
PORT="${Database__Postgres__Port:-${POSTGRES_PORT:-5432}}"
USER="${Database__Postgres__Username:-${POSTGRES_USER:-spst}}"
PG_PASS="${Database__Postgres__Password:-${POSTGRES_PASSWORD:-}}"
BACKUP_KEY="${SPST_BACKUP_KEY:-${BACKUP_ENCRYPTION_KEY:-}}"

if [[ -z "$PG_PASS" ]]; then
  echo "Chýba Database__Postgres__Password / POSTGRES_PASSWORD." >&2
  exit 1
fi
if [[ -z "$BACKUP_KEY" || ${#BACKUP_KEY} -lt 32 ]]; then
  echo "SPST_BACKUP_KEY musí mať aspoň 32 znakov (šifrovanie záloh)." >&2
  exit 1
fi
if ! command -v pg_dump >/dev/null 2>&1; then
  echo "Chýba pg_dump (brew install libpq / apt install postgresql-client)." >&2
  exit 1
fi
if ! command -v openssl >/dev/null 2>&1; then
  echo "Chýba openssl na šifrovanie záloh." >&2
  exit 1
fi

export PGPASSWORD="$PG_PASS"

DBS=(spst_book spst_booking spst_author spst_category spst_email spst_admin spst_auth spst_messaging spst_roles spst_logs)

mkdir -p "$DEST"
chmod 700 "$DEST"
echo "==> Postgres backup → $DEST (host=$HOST port=$PORT, encrypted)"

encrypt_dump() {
  local plain="$1"
  local enc="${plain}.enc"
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt \
    -in "$plain" -out "$enc" -pass env:SPST_BACKUP_PASS
  chmod 600 "$enc"
  rm -f "$plain"
}

export SPST_BACKUP_PASS="$BACKUP_KEY"

for db in "${DBS[@]}"; do
  echo "  · $db"
  pg_dump -h "$HOST" -p "$PORT" -U "$USER" -d "$db" -Fc -f "$DEST/${db}.dump"
  encrypt_dump "$DEST/${db}.dump"
done

unset PGPASSWORD SPST_BACKUP_PASS
echo "==> Hotovo. Obnova: ./scripts/pg-restore.sh $DEST"
