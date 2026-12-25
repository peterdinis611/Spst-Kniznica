#!/usr/bin/env bash
# Restore drill for SPST Postgres dumps (pg-backup.sh output).
#
# Default = SAFE dry-run: verifies every expected dump exists, is non-empty and
# readable by pg_restore, and prints the table of contents summary. Nothing is
# written to any database.
#
# Real restore (DESTRUCTIVE — drops/recreates objects via pg_restore --clean):
#   CONFIRM=1 ./scripts/pg-restore-drill.sh <backup-dir>
#
# Runbook (stop → restore → start):
#   1. ./scripts/pg-backup.sh                    # fresh dump of the current state first
#   2. ./stop.sh                                 # stop ALL services (no writers during restore)
#   3. CONFIRM=1 ./scripts/pg-restore-drill.sh <backup-dir>
#   4. ./start.sh --detach                       # services re-run MigrateAsync on start
#   5. ./scripts/status.sh && ./scripts/ci-gateway-smoke.sh http://127.0.0.1:5200
#
# Rehearse on a scratch server: point POSTGRES_HOST / POSTGRES_PORT at it
# (or set RESTORE_SUFFIX=_drill to restore into <db>_drill databases that are
# created if missing — prod databases are then never touched).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="${1:-}"

if [[ -z "$SRC" ]]; then
  # Default to the newest backup directory.
  SRC="$(ls -1dt "$ROOT"/.backups/pg-* 2>/dev/null | head -n 1 || true)"
fi
if [[ -z "$SRC" || ! -d "$SRC" ]]; then
  echo "Usage: [CONFIRM=1] [RESTORE_SUFFIX=_drill] $0 <backup-dir>" >&2
  echo "No backup directory found (run ./scripts/pg-backup.sh first)." >&2
  exit 1
fi

HOST="${Database__Postgres__Host:-${POSTGRES_HOST:-127.0.0.1}}"
PORT="${Database__Postgres__Port:-${POSTGRES_PORT:-5432}}"
USER="${Database__Postgres__Username:-${POSTGRES_USER:-spst}}"
PG_PASS="${Database__Postgres__Password:-${POSTGRES_PASSWORD:-}}"
BACKUP_KEY="${SPST_BACKUP_KEY:-${BACKUP_ENCRYPTION_KEY:-}}"
SUFFIX="${RESTORE_SUFFIX:-}"

if [[ -z "$PG_PASS" ]]; then
  echo "Chýba Database__Postgres__Password / POSTGRES_PASSWORD." >&2
  exit 1
fi
export PGPASSWORD="$PG_PASS"

# Keep in sync with scripts/pg-backup.sh
DBS=(spst_book spst_booking spst_author spst_category spst_email spst_admin spst_auth spst_messaging spst_roles spst_logs)

if ! command -v pg_restore >/dev/null 2>&1; then
  echo "Chýba pg_restore (brew install libpq / apt install postgresql-client)." >&2
  exit 1
fi

resolve_dump() {
  local db="$1"
  if [[ -s "$SRC/${db}.dump.enc" ]]; then
    printf '%s' "$SRC/${db}.dump.enc"
    return 0
  fi
  if [[ -s "$SRC/${db}.dump" ]]; then
    printf '%s' "$SRC/${db}.dump"
    return 0
  fi
  return 1
}

materialize_dump() {
  local src="$1"
  local dest="$2"
  if [[ "$src" == *.dump.enc ]]; then
    if [[ -z "$BACKUP_KEY" || ${#BACKUP_KEY} -lt 32 ]]; then
      echo "SPST_BACKUP_KEY musí mať aspoň 32 znakov na dešifrovanie." >&2
      exit 1
    fi
    openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
      -in "$src" -out "$dest" -pass env:SPST_BACKUP_PASS
  else
    cp "$src" "$dest"
  fi
}

export SPST_BACKUP_PASS="$BACKUP_KEY"

echo "==> Restore drill source: $SRC"
missing=0
for db in "${DBS[@]}"; do
  if ! dump="$(resolve_dump "$db")"; then
    echo "  ✗ $db — chýba alebo je prázdny dump" >&2
    missing=$((missing + 1))
    continue
  fi
  tmp="$(mktemp)"
  materialize_dump "$dump" "$tmp"
  entries="$(pg_restore -l "$tmp" 2>/dev/null | grep -vc '^;' || true)"
  size="$(wc -c <"$tmp" | tr -d ' ')"
  rm -f "$tmp"
  echo "  ✓ $db — ${size} B, ${entries} TOC entries"
done

if [[ "$missing" -gt 0 ]]; then
  echo "==> ${missing} dump(ov) chýba — drill zlyhal." >&2
  exit 2
fi

if [[ "${CONFIRM:-0}" != "1" ]]; then
  echo "==> DRY-RUN OK (nič sa neobnovilo)."
  echo "    Postup: stop (./stop.sh) → CONFIRM=1 $0 \"$SRC\" → start (./start.sh --detach)."
  echo "    Bez CONFIRM=1 sa produkčné databázy nikdy neprepisujú."
  unset PGPASSWORD SPST_BACKUP_PASS
  exit 0
fi

echo "==> CONFIRM=1 — OBNOVA (destruktívna) na ${HOST}:${PORT}${SUFFIX:+ (suffix $SUFFIX)}"
echo "    Uisti sa, že všetky služby sú zastavené (./stop.sh)."

for db in "${DBS[@]}"; do
  target="${db}${SUFFIX}"
  dump="$(resolve_dump "$db")"
  tmp="$(mktemp)"
  materialize_dump "$dump" "$tmp"
  if [[ -n "$SUFFIX" ]]; then
    psql -h "$HOST" -p "$PORT" -U "$USER" -d postgres -tc \
      "SELECT 1 FROM pg_database WHERE datname='${target}'" | grep -q 1 \
      || psql -h "$HOST" -p "$PORT" -U "$USER" -d postgres -c "CREATE DATABASE \"${target}\" OWNER \"${USER}\";"
  fi
  echo "  · $db → $target"
  pg_restore -h "$HOST" -p "$PORT" -U "$USER" -d "$target" \
    --clean --if-exists --no-owner "$tmp"
  rm -f "$tmp"
done

unset PGPASSWORD SPST_BACKUP_PASS
echo "==> Obnova hotová. Spusti služby: ./start.sh --detach"
