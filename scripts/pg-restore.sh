#!/usr/bin/env bash
# Restore SPST Postgres dumps created by pg-backup.sh.
# Stop the stack first. Usage: ./scripts/pg-restore.sh <backup-dir>
set -euo pipefail

SRC="${1:-}"
if [[ -z "$SRC" || ! -d "$SRC" ]]; then
  echo "Usage: $0 <backup-dir>" >&2
  exit 1
fi

HOST="${Database__Postgres__Host:-${POSTGRES_HOST:-127.0.0.1}}"
PORT="${Database__Postgres__Port:-${POSTGRES_PORT:-5432}}"
USER="${Database__Postgres__Username:-${POSTGRES_USER:-spst}}"
PG_PASS="${Database__Postgres__Password:-${POSTGRES_PASSWORD:-}}"
BACKUP_KEY="${SPST_BACKUP_KEY:-${BACKUP_ENCRYPTION_KEY:-}}"

if [[ -z "$PG_PASS" ]]; then
  echo "Chýba Database__Postgres__Password / POSTGRES_PASSWORD." >&2
  exit 1
fi

if ! command -v pg_restore >/dev/null 2>&1; then
  echo "Chýba pg_restore." >&2
  exit 1
fi

export PGPASSWORD="$PG_PASS"

decrypt_if_needed() {
  local enc="$1"
  local out="$2"
  if [[ -z "$BACKUP_KEY" || ${#BACKUP_KEY} -lt 32 ]]; then
    echo "SPST_BACKUP_KEY musí mať aspoň 32 znakov na dešifrovanie $enc." >&2
    exit 1
  fi
  if ! command -v openssl >/dev/null 2>&1; then
    echo "Chýba openssl." >&2
    exit 1
  fi
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
    -in "$enc" -out "$out" -pass env:SPST_BACKUP_PASS
}

export SPST_BACKUP_PASS="$BACKUP_KEY"

echo "==> Restore from $SRC"
echo "    Uisti sa, že služby sú zastavené."

shopt -s nullglob
found=0
for enc in "$SRC"/*.dump.enc; do
  found=1
  db="$(basename "$enc" .dump.enc)"
  tmp="$(mktemp)"
  echo "  · $db"
  decrypt_if_needed "$enc" "$tmp"
  pg_restore -h "$HOST" -p "$PORT" -U "$USER" -d "$db" --clean --if-exists "$tmp" || true
  rm -f "$tmp"
done

# Legacy unencrypted dumps (pre-encryption backups).
for dump in "$SRC"/*.dump; do
  found=1
  db="$(basename "$dump" .dump)"
  echo "  · $db (plaintext dump)"
  pg_restore -h "$HOST" -p "$PORT" -U "$USER" -d "$db" --clean --if-exists "$dump" || true
done

unset PGPASSWORD SPST_BACKUP_PASS

if [[ "$found" -eq 0 ]]; then
  echo "V $SRC nie sú žiadne .dump.enc ani .dump súbory." >&2
  exit 1
fi

echo "==> Hotovo"
