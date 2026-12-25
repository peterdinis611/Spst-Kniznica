#!/usr/bin/env bash
# Restore SPST Postgres dumps created by pg-backup.sh.
# Stop the stack first. Usage: ./scripts/pg-restore.sh <backup-dir>
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck disable=SC1091
source "$ROOT/scripts/pg-backup-lib.sh"

SRC="${1:-}"
if [[ -z "$SRC" || ! -d "$SRC" ]]; then
  echo "Usage: $0 <backup-dir>" >&2
  exit 1
fi

HOST="${Database__Postgres__Host:-${POSTGRES_HOST:-127.0.0.1}}"
PORT="${Database__Postgres__Port:-${POSTGRES_PORT:-5432}}"
USER="${Database__Postgres__Username:-${POSTGRES_USER:-spst}}"
spst_pg_require_password

if ! command -v pg_restore >/dev/null 2>&1; then
  echo "Chýba pg_restore." >&2
  exit 1
fi

echo "==> Restore from $SRC"
echo "    Uisti sa, že služby sú zastavené."

restore_one() {
  local dump="$1"
  local db="$2"
  if [[ "$dump" == *.enc ]]; then
    local key
    key="$(spst_backup_encryption_key)"
    if [[ -z "$key" ]]; then
      echo "Encrypted dump vyžaduje SPST_BACKUP_KEY." >&2
      exit 1
    fi
    export SPST_BACKUP_OPENSSL_PASS="$key"
    spst_backup_require_openssl
    spst_backup_decrypt <"$dump" | pg_restore -h "$HOST" -p "$PORT" -U "$USER" -d "$db" --clean --if-exists || true
  else
    pg_restore -h "$HOST" -p "$PORT" -U "$USER" -d "$db" --clean --if-exists "$dump" || true
  fi
}

shopt -s nullglob
for dump in "$SRC"/*.dump.enc "$SRC"/*.dump; do
  base="$(basename "$dump")"
  db="${base%.dump.enc}"
  db="${db%.dump}"
  echo "  · $db"
  restore_one "$dump" "$db"
done

echo "==> Hotovo"
