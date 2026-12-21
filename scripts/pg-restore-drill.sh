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
export PGPASSWORD="${Database__Postgres__Password:-${POSTGRES_PASSWORD:-spst}}"
SUFFIX="${RESTORE_SUFFIX:-}"

# Keep in sync with scripts/pg-backup.sh
DBS=(spst_book spst_booking spst_author spst_category spst_email spst_admin spst_auth spst_messaging spst_roles spst_logs)

if ! command -v pg_restore >/dev/null 2>&1; then
  echo "Chýba pg_restore (brew install libpq / apt install postgresql-client)." >&2
  exit 1
fi

echo "==> Restore drill source: $SRC"
missing=0
for db in "${DBS[@]}"; do
  dump="$SRC/${db}.dump"
  if [[ ! -s "$dump" ]]; then
    echo "  ✗ $db — chýba alebo je prázdny dump ($dump)" >&2
    missing=$((missing + 1))
    continue
  fi
  entries="$(pg_restore -l "$dump" 2>/dev/null | grep -vc '^;' || true)"
  size="$(wc -c <"$dump" | tr -d ' ')"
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
  exit 0
fi

echo "==> CONFIRM=1 — OBNOVA (destruktívna) na ${HOST}:${PORT}${SUFFIX:+ (suffix $SUFFIX)}"
echo "    Uisti sa, že všetky služby sú zastavené (./stop.sh)."

for db in "${DBS[@]}"; do
  target="${db}${SUFFIX}"
  if [[ -n "$SUFFIX" ]]; then
    psql -h "$HOST" -p "$PORT" -U "$USER" -d postgres -tc \
      "SELECT 1 FROM pg_database WHERE datname='${target}'" | grep -q 1 \
      || psql -h "$HOST" -p "$PORT" -U "$USER" -d postgres -c "CREATE DATABASE \"${target}\" OWNER \"${USER}\";"
  fi
  echo "  · $db → $target"
  pg_restore -h "$HOST" -p "$PORT" -U "$USER" -d "$target" \
    --clean --if-exists --no-owner "$SRC/${db}.dump"
done

echo "==> Obnova hotová. Spusti služby: ./start.sh --detach"
