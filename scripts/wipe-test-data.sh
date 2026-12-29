#!/usr/bin/env bash
# Zmaže lokálne testovacie dáta (SQLite + JSONL fronty). Iba pre test/dev.
#
# Usage:
#   ./scripts/wipe-test-data.sh
#   ./scripts/wipe-test-data.sh --yes
#   ./scripts/wipe-test-data.sh --dry-run
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/src"

YES=0
DRY_RUN=0
NO_STOP=0
START_AFTER=0
FLUSH_REDIS=1

usage() {
  cat <<EOF
Usage: $(basename "$0") [options]

  Zastaví stack a zmaže lokálne testovacie dáta:
    - SQLite *.db / *.db-shm / *.db-wal / *.db-journal v src/
    - JSONL fronty (audit-outbox, order-jobs-queue)
    - Redis DB, ak beží lokálny spst-redis

  Nemaže:
    - data/knihy_50000.csv
    - .backups/
    - .env
    - .run/ logy

  Po zmazaní spusti znova:
    ./scripts/start-test.sh

Options:
  --yes, -y        bez potvrdenia
  --dry-run        len vypíš, čo by sa zmazalo
  --no-stop        nezastavuj bežiace procesy
  --start          po zmazaní spusti ./scripts/start-test.sh --detach
  --skip-redis     neskúšaj Redis FLUSHALL
  -h, --help       táto nápoveda
EOF
}

for arg in "$@"; do
  case "$arg" in
    --yes|-y) YES=1 ;;
    --dry-run) DRY_RUN=1 ;;
    --no-stop) NO_STOP=1 ;;
    --start) START_AFTER=1 ;;
    --skip-redis) FLUSH_REDIS=0 ;;
    -h|--help) usage; exit 0 ;;
    *)
      echo "Neznámy argument: $arg" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ "${ASPNETCORE_ENVIRONMENT:-}" == "Production" || "${SPST_FORCE_ENVIRONMENT:-}" == "Production" ]]; then
  echo "wipe-test-data.sh je len pre test/dev. Production dáta nemažem." >&2
  exit 1
fi

collect_files() {
  python3 - "$SRC" <<'PY'
from pathlib import Path
import sys

src = Path(sys.argv[1])
skip = {"bin", "obj", "node_modules", "tests"}
suffixes = {".db", ".db-shm", ".db-wal", ".db-journal"}
names = {"audit-outbox.jsonl", "order-jobs-queue.jsonl"}

if not src.is_dir():
    raise SystemExit(0)

for path in sorted(src.rglob("*")):
    if not path.is_file():
        continue
    if any(part in skip for part in path.parts):
        continue
    if path.suffix in suffixes or path.name in names or path.name.endswith(".db-shm") or path.name.endswith(".db-wal"):
        print(path)
PY
}

FILES=()
while IFS= read -r line; do
  [[ -n "$line" ]] && FILES+=("$line")
done < <(collect_files)

echo "==> Test wipe: lokálne dáta v $SRC"
if [[ "${#FILES[@]}" -eq 0 ]]; then
  echo "  · žiadne SQLite / JSONL súbory"
else
  for path in "${FILES[@]}"; do
    echo "  · ${path#"$ROOT"/}"
  done
fi

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "==> Dry-run: nič som nezmazal."
  exit 0
fi

if [[ "$YES" -ne 1 ]]; then
  if [[ ! -t 0 ]]; then
    echo "Na zmazanie bez terminálu použi --yes." >&2
    exit 1
  fi
  printf "Naozaj zmazať všetky testovacie dáta? [y/N] "
  read -r answer
  case "$answer" in
    y|Y|yes|YES|ano|áno|Áno) ;;
    *)
      echo "Zrušené."
      exit 1
      ;;
  esac
fi

if [[ "$NO_STOP" -eq 0 ]]; then
  echo "==> Zastavujem stack pred mazaním"
  bash "$ROOT/scripts/stop-all.sh"
  # SQLite WAL potrebuje chvíľu, kým procesy pustia zámky.
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    busy=0
    if command -v lsof >/dev/null 2>&1; then
      for port in 3000 5200 5203 5204 5205 5206 5207 5208 5209 5210 5211 5212 5213 5214 5215; do
        if lsof -tiTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
          busy=1
          break
        fi
      done
    fi
    [[ "$busy" -eq 0 ]] && break
    sleep 0.4
  done
  echo
fi

deleted=0
if [[ "${#FILES[@]}" -gt 0 ]]; then
  echo "==> Mažem súbory"
  for path in "${FILES[@]}"; do
    rm -f "$path"
    echo "  · zmazané ${path#"$ROOT"/}"
    deleted=$((deleted + 1))
  done
fi

if [[ "$FLUSH_REDIS" -eq 1 ]] && command -v docker >/dev/null 2>&1; then
  redis_ok=0
  if python3 - <<'PY' >/dev/null 2>&1
import subprocess
raise SystemExit(subprocess.run(["docker", "info"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=4).returncode)
PY
  then
    if docker inspect -f '{{.State.Running}}' spst-redis 2>/dev/null | grep -qx true; then
      echo "==> Redis FLUSHALL (spst-redis)"
      if docker exec spst-redis redis-cli FLUSHALL >/dev/null 2>&1; then
        echo "  ✓ Redis vyprázdnený"
        redis_ok=1
      else
        echo "  ! Redis FLUSHALL zlyhalo"
      fi
    fi
  fi
  if [[ "$redis_ok" -eq 0 ]]; then
    echo "==> Redis preskočený (Docker/spst-redis nebeží)"
  fi
fi

echo
echo "==> Hotovo: zmazaných $deleted súbor(ov)."
echo "    CSV fond ostáva v data/knihy_50000.csv"
echo "    Ďalší štart: ./scripts/start-test.sh"

if [[ "$START_AFTER" -eq 1 ]]; then
  echo
  exec bash "$ROOT/scripts/start-test.sh" --detach --skip-build
fi
