#!/usr/bin/env bash
# Samostatný štart Storybooku na lokálne testovanie UI.
# Nespúšťa .NET stack, Next.js ani Docker.
#
# Usage:
#   ./scripts/start-storybook.sh
#   ./scripts/start-storybook.sh --detach
#   ./scripts/start-storybook.sh --restart
#   ./start-storybook.sh                 # root alias
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WEB="$ROOT/web"
RUN_DIR="$ROOT/.run"
LOG_DIR="$RUN_DIR/logs"
PID_DIR="$RUN_DIR/pids"
PORT="${STORYBOOK_PORT:-6006}"
HOST="127.0.0.1"
MODE="foreground"
RESTART=0

usage() {
  cat <<EOF
Usage: $(basename "$0") [options]

  Spustí Storybook na http://${HOST}:${PORT} bez celého SPST stacku.
  Hodí sa na ručné testovanie stories.

Options:
  --detach, -d       na pozadí (čaká, kým Storybook odpovie)
  --foreground, -f   v popredí (default); Ctrl+C zastaví Storybook
  --restart          zastav bežiaci Storybook na porte a spusti znova
  --port PORT        iný port (default ${PORT})
  -h, --help         táto nápoveda

Stop:  ./stop.sh   alebo Ctrl+C vo foregrounde
Logs:  $LOG_DIR/storybook.log
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --detach|-d) MODE="detach" ;;
    --foreground|-f) MODE="foreground" ;;
    --restart) RESTART=1 ;;
    --port)
      shift
      PORT="${1:-}"
      if [[ -z "$PORT" ]]; then
        echo "Chýba hodnota pre --port" >&2
        exit 1
      fi
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Neznámy argument: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
  shift
done

URL="http://${HOST}:${PORT}"
LOGFILE="$LOG_DIR/storybook.log"
PIDFILE="$PID_DIR/storybook.pid"

mkdir -p "$LOG_DIR" "$PID_DIR"

http_ready() {
  curl -fsS --max-time 8 "$URL" >/dev/null 2>&1
}

port_pids() {
  if command -v lsof >/dev/null 2>&1; then
    lsof -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null || true
  fi
}

stop_storybook() {
  local pid=""
  if [[ -f "$PIDFILE" ]]; then
    pid="$(cat "$PIDFILE" 2>/dev/null || true)"
  fi
  if [[ -n "${pid:-}" ]] && kill -0 "$pid" 2>/dev/null; then
    echo "  · stopping storybook (pid $pid)"
    kill "$pid" 2>/dev/null || true
  fi
  rm -f "$PIDFILE"

  local pids
  pids="$(port_pids)"
  if [[ -n "${pids:-}" ]]; then
    echo "  · freeing :$PORT"
    # shellcheck disable=SC2086
    kill $pids 2>/dev/null || true
  fi

  for _ in 1 2 3 4 5 6 7 8 9 10; do
    if [[ -z "$(port_pids)" ]] && ! http_ready; then
      return 0
    fi
    sleep 0.3
  done
}

wait_ready() {
  local attempts="${1:-120}"
  for ((i = 1; i <= attempts; i++)); do
    if http_ready; then
      echo "  ✓ storybook ready  →  $URL"
      return 0
    fi
    sleep 0.5
  done
  echo "  ✗ storybook neodpovedá na $URL" >&2
  echo "    log: $LOGFILE" >&2
  return 1
}

ensure_web_deps() {
  if [[ ! -d "$WEB/node_modules" ]]; then
    echo "  · web  →  npm install..."
    (cd "$WEB" && npm install)
  fi
}

if http_ready; then
  if [[ "$RESTART" -eq 0 ]]; then
    echo "==> Storybook už beží  →  $URL"
    echo "    Reštart: $(basename "$0") --restart"
    exit 0
  fi
  echo "==> Reštartujem Storybook na $URL"
  stop_storybook
elif [[ -n "$(port_pids)" ]]; then
  echo "==> Port $PORT je obsadený, uvoľňujem ho"
  stop_storybook
fi

ensure_web_deps

echo "==> Storybook ($MODE)"
echo "  · storybook  →  $URL"
: >"$LOGFILE"

SB_PID=""
cleanup() {
  if [[ -n "${SB_PID:-}" ]] && kill -0 "$SB_PID" 2>/dev/null; then
    kill "$SB_PID" 2>/dev/null || true
  fi
  rm -f "$PIDFILE"
}

if [[ "$MODE" == "detach" ]]; then
  nohup bash -lc "cd \"$WEB\" && npx storybook dev --host $HOST --port $PORT --ci --no-open" \
    >"$LOGFILE" 2>&1 &
  SB_PID=$!
  echo "$SB_PID" >"$PIDFILE"
  wait_ready 120
  echo "    log: $LOGFILE"
  echo "    stop: ./stop.sh"
  exit 0
fi

trap cleanup EXIT INT TERM
(
  cd "$WEB"
  npx storybook dev --host "$HOST" --port "$PORT" --ci --no-open
) >"$LOGFILE" 2>&1 &
SB_PID=$!
echo "$SB_PID" >"$PIDFILE"

wait_ready 120
echo "    log: $LOGFILE"
echo "    Ctrl+C zastaví Storybook"
wait "$SB_PID"
