#!/usr/bin/env bash
# Stop processes started by ./scripts/ci-start-stack.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="${SPST_CI_RUN_DIR:-$ROOT/.run}"

if [[ ! -d "$RUN_DIR" ]]; then
  exit 0
fi

shopt -s nullglob
for pidfile in "$RUN_DIR"/*.pid; do
  pid="$(cat "$pidfile" 2>/dev/null || true)"
  if [[ -n "${pid}" ]] && kill -0 "$pid" 2>/dev/null; then
    kill "$pid" 2>/dev/null || true
  fi
done

sleep 1
for pidfile in "$RUN_DIR"/*.pid; do
  pid="$(cat "$pidfile" 2>/dev/null || true)"
  if [[ -n "${pid}" ]] && kill -0 "$pid" 2>/dev/null; then
    kill -9 "$pid" 2>/dev/null || true
  fi
done
