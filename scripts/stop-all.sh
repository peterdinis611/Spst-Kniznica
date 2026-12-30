#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Empty LANG makes macOS ps escape non-ASCII path bytes (práca → prM-CM-!ca).
export LANG="${LANG:-en_US.UTF-8}"
export LC_ALL="${LC_ALL:-en_US.UTF-8}"
PID_DIR="$ROOT/.run/pids"

echo "==> Stopping SPST processes..."

docker_ready() {
  command -v docker >/dev/null 2>&1 || return 1
  python3 - <<'PY' >/dev/null 2>&1
import subprocess
try:
    raise SystemExit(
        subprocess.run(
            ["docker", "info"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=8,
        ).returncode
    )
except Exception:
    raise SystemExit(1)
PY
}

if docker_ready; then
  if docker ps --format '{{.Names}}' 2>/dev/null | grep -Eq '^spst-(web|gateway|book)$'; then
    echo "  · stopping compose profile app"
    (cd "$ROOT" && docker compose --profile app stop \
      web gateway book category messaging cache author booking workers \
      auth admin email roles logs analytics) >/dev/null || true
  fi
elif command -v docker >/dev/null 2>&1; then
  echo "  · Docker engine neodpovedá – preskakujem compose stop"
fi

path_in_project() {
  local value="${1:-}"
  [[ -n "$value" ]] || return 1
  python3 - "$ROOT" "$value" <<'PY'
import sys, unicodedata
root = unicodedata.normalize("NFC", sys.argv[1])
value = unicodedata.normalize("NFC", sys.argv[2])
raise SystemExit(0 if root in value else 1)
PY
}

pid_in_project() {
  local pid="$1"
  local cmd cwd
  cmd="$(ps -p "$pid" -o command= 2>/dev/null || true)"
  path_in_project "$cmd" && return 0
  cwd="$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | awk '/^n/ { print substr($0, 2); exit }')"
  path_in_project "$cwd" && return 0
  return 1
}

project_port_pids() {
  local port="$1"
  local pid
  for pid in $(port_pids "$port"); do
    if pid_in_project "$pid"; then
      echo "$pid"
    fi
  done
}

if [[ -d "$PID_DIR" ]]; then
  for pidfile in "$PID_DIR"/*.pid; do
    [[ -f "$pidfile" ]] || continue
    name="$(basename "$pidfile" .pid)"
    pid="$(cat "$pidfile" 2>/dev/null || true)"
    if [[ -n "${pid:-}" ]] && kill -0 "$pid" 2>/dev/null; then
      if pid_in_project "$pid"; then
        echo "  · stopping $name (pid $pid)"
        kill "$pid" 2>/dev/null || true
      else
        echo "  · skip $name (pid $pid už nepatrí tomuto projektu)"
      fi
    fi
    rm -f "$pidfile"
  done
fi

# Fallback: kill known ports if something was started outside the script.
PORTS=(3000 6006 5200 5203 5204 5205 5206 5207 5208 5209 5210 5211 5212 5213 5214 5215)

port_pids() {
  local port="$1"
  if command -v lsof >/dev/null 2>&1; then
    lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true
  fi
}

for port in "${PORTS[@]}"; do
  pids="$(project_port_pids "$port")"
  foreign="$(port_pids "$port")"
  if [[ -n "${pids:-}" ]]; then
    echo "  · freeing :$port"
    # shellcheck disable=SC2086
    kill $pids 2>/dev/null || true
  elif [[ -n "${foreign:-}" ]]; then
    echo "  · :$port drží iný proces – nechávam ho bežať"
  fi
done

# Wait briefly so the next start does not race leftover listeners.
for _ in $(seq 1 25); do
  busy=0
  for port in "${PORTS[@]}"; do
    if [[ -n "$(project_port_pids "$port")" ]]; then
      busy=1
      break
    fi
  done
  [[ "$busy" -eq 0 ]] && break
  sleep 0.1
done

for port in "${PORTS[@]}"; do
  pids="$(project_port_pids "$port")"
  if [[ -n "${pids:-}" ]]; then
    echo "  · force freeing :$port"
    # shellcheck disable=SC2086
    kill -9 $pids 2>/dev/null || true
  fi
done

echo "==> Done."
