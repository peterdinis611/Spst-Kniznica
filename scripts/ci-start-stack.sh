#!/usr/bin/env bash
# Boot the CI catalog stack: Author + Category + Book + Booking + Auth + Gateway.
# Expects Postgres + Redis already reachable (GitHub Actions services or local Docker).
# Usage: ./scripts/ci-start-stack.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="${SPST_CI_RUN_DIR:-$ROOT/.run}"
LOG_DIR="$RUN_DIR/logs"
SRC="$ROOT/src"

mkdir -p "$LOG_DIR"

export ASPNETCORE_ENVIRONMENT="${ASPNETCORE_ENVIRONMENT:-Development}"
export DOTNET_ENVIRONMENT="${DOTNET_ENVIRONMENT:-Development}"
export Database__Provider="${Database__Provider:-PostgreSql}"
export Database__Postgres__Host="${Database__Postgres__Host:-127.0.0.1}"
export Database__Postgres__Port="${Database__Postgres__Port:-5432}"
export Database__Postgres__Username="${Database__Postgres__Username:-spst}"
export Database__Postgres__Password="${Database__Postgres__Password:-spst}"
export Database__Postgres__SslMode="${Database__Postgres__SslMode:-Disable}"
export Kafka__Enabled="${Kafka__Enabled:-false}"
export RabbitMq__Enabled="${RabbitMq__Enabled:-false}"
export Cache__Enabled="${Cache__Enabled:-true}"
export Cache__ConnectionString="${Cache__ConnectionString:-localhost:6379}"
export Cache__RequireRedis="${Cache__RequireRedis:-false}"
export Cache__AllowMemoryFallback="${Cache__AllowMemoryFallback:-true}"
export RateLimiting__UseRedis="${RateLimiting__UseRedis:-false}"
export Metrics__RequireKey="${Metrics__RequireKey:-false}"
export InternalApi__SharedKey="${InternalApi__SharedKey:-spst-dev-internal-key-change-me}"
export InternalApi__AllowInsecureDefaultKey="${InternalApi__AllowInsecureDefaultKey:-true}"
export BookService__HttpEventSync="${BookService__HttpEventSync:-true}"
export BookService__BaseUrl="${BookService__BaseUrl:-http://127.0.0.1:5203}"
export AuthorService__BaseUrl="${AuthorService__BaseUrl:-http://127.0.0.1:5207}"
export CategoryService__BaseUrl="${CategoryService__BaseUrl:-http://127.0.0.1:5204}"
export Services__BookService="${Services__BookService:-http://127.0.0.1:5203}"
export Services__AuthorService="${Services__AuthorService:-http://127.0.0.1:5207}"
export Services__CategoryService="${Services__CategoryService:-http://127.0.0.1:5204}"
export Services__BookingService="${Services__BookingService:-http://127.0.0.1:5208}"
export Services__AuthService="${Services__AuthService:-http://127.0.0.1:5210}"
export Entra__Enabled="${Entra__Enabled:-false}"
export SPST_DEV_ADMIN="${SPST_DEV_ADMIN:-1}"

dump_logs() {
  echo "---- CI stack logs ----" >&2
  shopt -s nullglob
  for f in "$LOG_DIR"/*.log; do
    echo "===== $(basename "$f") =====" >&2
    tail -n 160 "$f" >&2 || true
  done
}

wait_http() {
  local name="$1"
  local url="$2"
  local pidfile="$3"
  local timeout_s="${4:-180}"
  local deadline=$((SECONDS + timeout_s))
  while (( SECONDS < deadline )); do
    if curl -fsS --max-time 2 "$url" >/dev/null 2>&1; then
      echo "  ✓ $name"
      return 0
    fi
    if [[ -f "$pidfile" ]] && ! kill -0 "$(cat "$pidfile")" 2>/dev/null; then
      echo "$name exited early" >&2
      dump_logs
      exit 1
    fi
    sleep 1
  done
  echo "timeout waiting for $name ($url)" >&2
  dump_logs
  exit 1
}

start_svc() {
  local name="$1"
  local project="$2"
  local url="$3"
  echo "==> Start $name  $url"
  (
    cd "$SRC"
    nohup dotnet run --project "$project" -c Release --no-build --no-launch-profile --urls "$url" \
      >"$LOG_DIR/${name}.log" 2>&1 &
    echo $! >"$RUN_DIR/${name}.pid"
  )
}

# Catalog first so BookService author/category lookups succeed during seed.
start_svc author AuthorService http://127.0.0.1:5207
wait_http AuthorService http://127.0.0.1:5207/health "$RUN_DIR/author.pid"

start_svc category CategoryService http://127.0.0.1:5204
wait_http CategoryService http://127.0.0.1:5204/health "$RUN_DIR/category.pid"

start_svc book BookService http://127.0.0.1:5203
wait_http BookService http://127.0.0.1:5203/health "$RUN_DIR/book.pid"

start_svc booking BookingService http://127.0.0.1:5208
wait_http BookingService http://127.0.0.1:5208/health "$RUN_DIR/booking.pid"

start_svc auth AuthService http://127.0.0.1:5210
wait_http AuthService http://127.0.0.1:5210/health "$RUN_DIR/auth.pid"

start_svc gateway GatewayService http://127.0.0.1:5200
wait_http GatewayService http://127.0.0.1:5200/health "$RUN_DIR/gateway.pid" 180

echo "CI stack ready"
