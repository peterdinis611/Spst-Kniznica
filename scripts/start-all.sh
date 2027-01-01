#!/usr/bin/env bash
# Spustí celý SPST stack: Docker (Redis/Kafka/RabbitMQ) → .NET služby → Next.js.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Empty LANG makes macOS ps escape non-ASCII path bytes (práca → prM-CM-!ca).
export LANG="${LANG:-en_US.UTF-8}"
export LC_ALL="${LC_ALL:-en_US.UTF-8}"
# shellcheck disable=SC1091
source "$ROOT/scripts/internal-api-keys.sh"
RUN_DIR="$ROOT/.run"
LOG_DIR="$RUN_DIR/logs"
PID_DIR="$RUN_DIR/pids"
SRC="$ROOT/src"
WEB="$ROOT/web"

MODE="foreground"
SKIP_DOCKER=0
SKIP_BUILD=0
SKIP_STORYBOOK=0
NO_STOP=0
WITH_OBSERVABILITY=0
PRODUCTION=0
TEST_MODE=0
FRESH_SQLITE=0
SKIP_CSV="${SPST_SKIP_CSV:-0}"
CSV_MAX_COPIES="${SPST_CSV_MAX_COPIES:-3}"
CSV_IMPORTED=0
# Development = soft rate limits; LoadTest = Redis limits like production (for k6).
DOTNET_ENV="${ASPNETCORE_ENVIRONMENT:-Development}"
DOTNET_CONFIG="Debug"

usage() {
  cat <<EOF
Usage: $(basename "$0") [options]

  Spustí Docker infra (compose up -d), všetky .NET mikroslužby, gateway, frontend a Storybook.

  Pred .NET vždy: docker compose up -d + wait na redis/kafka/rabbitmq.

Options:
  --foreground, -f   nechaj skript bežať; Ctrl+C zastaví všetko (default)
  --detach, -d       spusti na pozadí a ukonči skript
  --skip-docker      nespúšťaj docker compose up -d
  --skip-build       nespúšťaj dotnet build (použi existujúci build)
  --skip-storybook   nespúšťaj Storybook (port 6006)
  --skip-csv         neimportuj data/knihy_50000.csv do SQLite databáz
  --no-stop          pred štartom nezastavuj bežiace procesy
  --test             Test mode: vynúti SQLite, Development, DevAuth (bez Entra), bez Storybook
  --fresh            s --test: zmaž testovacie dáta pred štartom (čistý seed)
  --loadtest         ASPNETCORE_ENVIRONMENT=LoadTest (Redis rate limits, cache on)
  --observability    docker compose --profile observability (Prometheus + Grafana)
  --production       Production host: Release build, Next start, deploy-ready gate, no Storybook
  -h, --help         táto nápoveda

Stop:  $ROOT/scripts/stop-all.sh
Docker app (voliteľné, nie default): $ROOT/scripts/start-docker-app.sh
Logs:  $LOG_DIR/

Test mode shortcut: $ROOT/scripts/start-test.sh [--detach] [--fresh] …
EOF
}

for arg in "$@"; do
  case "$arg" in
    --foreground|-f) MODE="foreground" ;;
    --detach|-d) MODE="detach" ;;
    --skip-docker) SKIP_DOCKER=1 ;;
    --skip-build) SKIP_BUILD=1 ;;
    --skip-storybook) SKIP_STORYBOOK=1 ;;
    --skip-csv) SKIP_CSV=1 ;;
    --no-stop) NO_STOP=1 ;;
    --test) TEST_MODE=1 ;;
    --fresh) FRESH_SQLITE=1 ;;
    --loadtest) DOTNET_ENV="LoadTest" ;;
    --observability) WITH_OBSERVABILITY=1 ;;
    --production) PRODUCTION=1 ;;
    -h|--help) usage; exit 0 ;;
    *)
      echo "Neznámy argument: $arg" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ "$TEST_MODE" -eq 1 && "$PRODUCTION" -eq 1 ]]; then
  echo "Nemôžeš kombinovať --test a --production." >&2
  exit 1
fi
if [[ "$TEST_MODE" -eq 1 && "$DOTNET_ENV" == "LoadTest" ]]; then
  echo "Nemôžeš kombinovať --test a --loadtest." >&2
  exit 1
fi
if [[ "$FRESH_SQLITE" -eq 1 && "$TEST_MODE" -ne 1 ]]; then
  echo "--fresh vyžaduje --test (aby sa omylom nezmazali DB mimo test módu)." >&2
  exit 1
fi

mkdir -p "$LOG_DIR" "$PID_DIR"
PIDS=()
SECONDS=0
WAIT_DIR="$RUN_DIR/wait"
WAIT_PIDS=()
CSV_STAMP="$RUN_DIR/csv-import.stamp"

export DOTNET_CLI_TELEMETRY_OPTOUT=1
export DOTNET_SKIP_FIRST_TIME_EXPERIENCE=1
export DOTNET_NOLOGO=1
export DOTNET_SYSTEM_CONSOLE_ALLOW_ANSI_COLOR_REDIRECTION=0

# Env: Production preferuje .env.production / SPST_ENV_FILE; inak .env.
if [[ -n "${SPST_ENV_FILE:-}" && -f "$SPST_ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$SPST_ENV_FILE"
  set +a
  echo "==> Načítané $SPST_ENV_FILE"
elif [[ "$PRODUCTION" -eq 1 && -f "$ROOT/.env.production" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env.production"
  set +a
  echo "==> Načítané $ROOT/.env.production"
elif [[ -f "$ROOT/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env"
  set +a
  echo "==> Načítané $ROOT/.env"
elif [[ -f "$ROOT/.env.example" ]]; then
  echo "==> Tip: skopíruj .env.example → .env (lokálne overrides)"
fi

# Docker publishes Kafka/Rabbit only on 127.0.0.1. localhost can resolve to ::1.
rewrite_loopback_brokers() {
  case "${Kafka__BootstrapServers:-}" in
    ""|localhost|localhost:*) export Kafka__BootstrapServers="127.0.0.1:9092" ;;
  esac
  case "${RabbitMq__HostName:-}" in
    ""|localhost) export RabbitMq__HostName="127.0.0.1" ;;
  esac
}
rewrite_loopback_brokers

docker_info_status() {
  command -v docker >/dev/null 2>&1 || { echo missing; return 0; }
  python3 - <<'PY'
import subprocess
try:
    code = subprocess.run(
        ["docker", "info"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        timeout=8,
    ).returncode
    print("ready" if code == 0 else "down")
except subprocess.TimeoutExpired:
    print("hung")
except Exception:
    print("down")
PY
}

docker_ready() {
  [[ "$(docker_info_status)" == "ready" ]]
}

port_open() {
  local port="$1"
  if command -v nc >/dev/null 2>&1; then
    nc -z -G 1 127.0.0.1 "$port" >/dev/null 2>&1 && return 0
  fi
  python3 - "$port" <<'PY' >/dev/null 2>&1
import socket, sys
port = int(sys.argv[1])
sock = socket.socket()
sock.settimeout(0.25)
try:
    raise SystemExit(0 if sock.connect_ex(("127.0.0.1", port)) == 0 else 1)
finally:
    sock.close()
PY
}

ensure_docker() {
  local status
  status="$(docker_info_status)"
  if [[ "$status" == "ready" ]]; then
    return 0
  fi
  if [[ "$status" == "hung" ]]; then
    echo "  · Docker engine neodpovedá (docker info visí). Často pomôže reštart Docker Desktop alebo voľné miesto na disku."
    local i
    for i in $(seq 1 8); do
      sleep 2
      status="$(docker_info_status)"
      if [[ "$status" == "ready" ]]; then
        echo "  ✓ Docker ready"
        return 0
      fi
      echo "  · stále čakám na Docker engine ($i/8)"
    done
    return 1
  fi
  if [[ "$(uname -s)" == "Darwin" && -d /Applications/Docker.app ]]; then
    echo "  · Docker daemon nebeží — spúšťam Docker Desktop"
    open -a Docker >/dev/null 2>&1 || true
    local i
    for i in $(seq 1 30); do
      if docker_ready; then
        echo "  ✓ Docker ready"
        return 0
      fi
      if (( i % 5 == 0 )); then
        echo "  · čakám na Docker Desktop ($i/30)"
      fi
      sleep 2
    done
  fi
  return 1
}

if [[ "$PRODUCTION" -eq 1 ]]; then
  DOTNET_ENV="Production"
  DOTNET_CONFIG="Release"
  SKIP_STORYBOOK=1
  export ASPNETCORE_ENVIRONMENT=Production
  export DOTNET_ENVIRONMENT=Production
  export SPST_FORCE_ENVIRONMENT=Production
  export TRUST_PROXY_HEADERS="${TRUST_PROXY_HEADERS:-true}"
  echo "==> Production mode (Release + Next start)"
  export Kafka__Enabled=true
  export RabbitMq__Enabled=true
  echo "  · Kafka__Enabled=true · RabbitMq__Enabled=true"
  if [[ "$SKIP_DOCKER" -eq 0 ]] && ! ensure_docker; then
    echo "Production vyžaduje Docker pre Kafka a RabbitMQ. Spusti Docker, alebo over že brokery už bežia a použi --skip-docker." >&2
    exit 1
  fi
  python3 "$ROOT/scripts/check-deploy-ready.py" "${SPST_ENV_FILE:-$ROOT/.env.production}"
fi

if [[ "$TEST_MODE" -eq 1 ]]; then
  # Po načítaní .env — prepíš Postgres / Entra overrides pre lokálny test.
  DOTNET_ENV="Development"
  DOTNET_CONFIG="Debug"
  SKIP_STORYBOOK=1
  export ASPNETCORE_ENVIRONMENT=Development
  export DOTNET_ENVIRONMENT=Development
  export Database__Provider=Sqlite
  export Entra__Enabled=false
  export SPST_DEV_ADMIN=1
  # Redis cache ostáva vypnutá v SQLite test mode. Kafka + RabbitMQ idú s Dockerom.
  export Cache__Enabled=false
  export RateLimiting__UseRedis=false
  export RateLimiting__EnableGlobalLimiter=false
  export Cache__RequireRedis=false
  export Cache__AllowMemoryFallback=true
  export Metrics__RequireKey=false
  export InternalApi__AllowInsecureDefaultKey=true
  if [[ -z "${InternalApi__SharedKey:-}" ]]; then
    export InternalApi__SharedKey=spst-dev-internal-key-change-me
  fi

  if [[ "$SKIP_DOCKER" -eq 1 ]]; then
    export Kafka__Enabled=false
    export RabbitMq__Enabled=false
    echo "  · --skip-docker: Kafka/Rabbit/Redis vypnuté"
  elif ensure_docker; then
    export Kafka__Enabled=true
    export RabbitMq__Enabled=true
  else
    SKIP_DOCKER=1
    export Kafka__Enabled=false
    export RabbitMq__Enabled=false
    echo "  · Docker nedostupný → --skip-docker (Kafka/Rabbit/Redis vypnuté)"
  fi

  echo "==> Test mode (SQLite + Development + DevAuth)"
  echo "  · Database__Provider=Sqlite (prepísané aj keď .env má PostgreSql)"
  echo "  · Entra__Enabled=false · SPST_DEV_ADMIN=1 (staff bez MSAL)"
  echo "  · Kafka__Enabled=${Kafka__Enabled} · RabbitMq__Enabled=${RabbitMq__Enabled} · Cache__Enabled=false"
  echo "  · Storybook vypnutý"
fi

need_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Chýba príkaz: $1" >&2
    exit 1
  fi
}

need_cmd dotnet
need_cmd npm
need_cmd curl

cleanup() {
  echo
  echo "==> Zastavujem procesy..."
  for pid in "${PIDS[@]:-}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done

  if [[ -d "$PID_DIR" ]]; then
    for pidfile in "$PID_DIR"/*.pid; do
      [[ -f "$pidfile" ]] || continue
      pid="$(cat "$pidfile" 2>/dev/null || true)"
      if [[ -n "${pid:-}" ]] && kill -0 "$pid" 2>/dev/null; then
        kill "$pid" 2>/dev/null || true
      fi
      rm -f "$pidfile"
    done
  fi

  wait 2>/dev/null || true
  echo "==> Hotovo."
}

if [[ "$MODE" == "foreground" ]]; then
  trap cleanup EXIT INT TERM
fi

service_dll() {
  local project="$1"
  local asm
  asm="$(basename "$project" .csproj)"
  echo "$SRC/$(dirname "$project")/bin/$DOTNET_CONFIG/net10.0/${asm}.dll"
}

start_dotnet() {
  local name="$1"
  local project="$2"
  local url="$3"
  local logfile="$LOG_DIR/${name}.log"
  local pidfile="$PID_DIR/${name}.pid"
  local project_dir="$SRC/$(dirname "$project")"
  local dll
  dll="$(service_dll "$project")"

  echo "  · $name  →  $url"
  : >"$logfile"

  if [[ ! -f "$dll" ]]; then
    echo "Chýba build výstup: $dll" >&2
    echo "Spusti znova bez --skip-build, alebo najprv dotnet build src/SpstKniznica.runtime.slnf." >&2
    exit 1
  fi

  if [[ "$MODE" == "detach" ]]; then
    (
      cd "$project_dir"
      if [[ "$PRODUCTION" -eq 1 ]]; then
        spst_apply_internal_api_env "$(spst_short_to_service "$name")"
      fi
      nohup env \
        ASPNETCORE_ENVIRONMENT="$DOTNET_ENV" \
        ASPNETCORE_URLS="$url" \
        DOTNET_ENVIRONMENT="$DOTNET_ENV" \
        dotnet exec "$dll" \
        >"$logfile" 2>&1 &
      echo $! >"$pidfile"
    )
  else
    (
      cd "$project_dir"
      if [[ "$PRODUCTION" -eq 1 ]]; then
        spst_apply_internal_api_env "$(spst_short_to_service "$name")"
      fi
      ASPNETCORE_ENVIRONMENT="$DOTNET_ENV" \
      ASPNETCORE_URLS="$url" \
      DOTNET_ENVIRONMENT="$DOTNET_ENV" \
        dotnet exec "$dll" \
        >"$logfile" 2>&1
    ) &
    echo $! >"$pidfile"
  fi

  local pid
  pid="$(cat "$pidfile")"
  PIDS+=("$pid")
}

ensure_web_deps() {
  if [[ ! -d "$WEB/node_modules" ]]; then
    echo "  · web  →  npm install..."
    (cd "$WEB" && npm install) >"$LOG_DIR/web-install.log" 2>&1
  fi
}

start_frontend() {
  local logfile="$LOG_DIR/web.log"
  local pidfile="$PID_DIR/web.pid"

  ensure_web_deps

  echo "  · web  →  http://localhost:3000"
  if command -v lsof >/dev/null 2>&1; then
    local occupant
    occupant="$(lsof -tiTCP:3000 -sTCP:LISTEN 2>/dev/null | head -n 1 || true)"
    if [[ -n "${occupant:-}" ]]; then
      local occupant_cwd occupant_cmd
      occupant_cmd="$(ps -p "$occupant" -o command= 2>/dev/null || true)"
      occupant_cwd="$(lsof -a -p "$occupant" -d cwd -Fn 2>/dev/null | awk '/^n/ { print substr($0, 2); exit }')"
      if ! python3 - "$ROOT" "$occupant_cmd" "$occupant_cwd" <<'PY'
import sys, unicodedata
root = unicodedata.normalize("NFC", sys.argv[1])
cmd = unicodedata.normalize("NFC", sys.argv[2])
cwd = unicodedata.normalize("NFC", sys.argv[3])
raise SystemExit(0 if root in cmd or root in cwd else 1)
PY
      then
        echo "Port 3000 drží iný proces (pid $occupant): $occupant_cmd" >&2
        echo "Zastav ho, alebo uvoľni port, a spusti znova." >&2
        exit 1
      fi
    fi
  fi
  : >"$logfile"

  local web_cmd
  if [[ "$PRODUCTION" -eq 1 ]]; then
    echo "  · web  →  npm run build (Production)…"
    (cd "$WEB" && npm run build) >>"$logfile" 2>&1
    web_cmd="npm run start -- --hostname 127.0.0.1 --port 3000"
  else
    web_cmd="npm run dev -- --hostname 127.0.0.1 --port 3000"
  fi

  if [[ "$MODE" == "detach" ]]; then
    nohup bash -lc "cd \"$WEB\" && $web_cmd" \
      >"$logfile" 2>&1 &
    echo $! >"$pidfile"
  else
    (
      cd "$WEB"
      bash -lc "$web_cmd" >"$logfile" 2>&1
    ) &
    echo $! >"$pidfile"
  fi

  local pid
  pid="$(cat "$pidfile")"
  PIDS+=("$pid")
}

start_storybook() {
  local logfile="$LOG_DIR/storybook.log"
  local pidfile="$PID_DIR/storybook.pid"

  ensure_web_deps

  echo "  · storybook  →  http://localhost:6006"
  : >"$logfile"

  if [[ "$MODE" == "detach" ]]; then
    nohup bash -lc "cd \"$WEB\" && npm run storybook -- --host 127.0.0.1 --port 6006 --ci --no-open" \
      >"$logfile" 2>&1 &
    echo $! >"$pidfile"
  else
    (
      cd "$WEB"
      npm run storybook -- --host 127.0.0.1 --port 6006 --ci --no-open >"$logfile" 2>&1
    ) &
    echo $! >"$pidfile"
  fi

  local pid
  pid="$(cat "$pidfile")"
  PIDS+=("$pid")
}

service_pid_alive() {
  local pidfile="$1"
  local pid
  [[ -f "$pidfile" ]] || return 1
  pid="$(tr -d '[:space:]' <"$pidfile" 2>/dev/null || true)"
  [[ "$pid" =~ ^[0-9]+$ ]] || return 1
  kill -0 "$pid" 2>/dev/null
}

dump_wait_log() {
  local logfile="$1"
  if [[ -f "$logfile" ]]; then
    echo "    --- tail $logfile ---"
    tail -n 24 "$logfile" | sed 's/^/    /'
  fi
}

wait_http() {
  local name="$1"
  local url="$2"
  local timeout_s="${3:-180}"
  local required="${4:-0}"
  local pid_name="${5:-$name}"
  local logfile="$LOG_DIR/${name}.log"
  local pidfile="$PID_DIR/${pid_name}.pid"
  local deadline=$((SECONDS + timeout_s))

  if [[ "$name" == "gateway-ready" ]]; then
    logfile="$LOG_DIR/gateway.log"
    pidfile="$PID_DIR/gateway.pid"
  fi

  while (( SECONDS < deadline )); do
    if curl -fsS --max-time 4 "$url" >/dev/null 2>&1; then
      echo "  ✓ $name ready"
      return 0
    fi
    if [[ -f "$pidfile" ]] && ! service_pid_alive "$pidfile"; then
      echo "  ! $name proces skončil pred ready (log: $logfile)"
      dump_wait_log "$logfile"
      if [[ "$required" -eq 1 ]]; then
        return 1
      fi
      return 0
    fi
    sleep 0.4
  done

  echo "  ! $name ešte nie je ready (log: $logfile)"
  dump_wait_log "$logfile"
  if [[ "$required" -eq 1 ]]; then
    return 1
  fi
  return 0
}

wait_http_bg() {
  local name="$1"
  mkdir -p "$WAIT_DIR"
  (
    if wait_http "$@"; then
      echo ok >"$WAIT_DIR/$name"
    else
      echo fail >"$WAIT_DIR/$name"
    fi
  ) &
  WAIT_PIDS+=("$!")
}

collect_waits() {
  local pid name status
  for pid in "${WAIT_PIDS[@]:-}"; do
    wait "$pid" 2>/dev/null || true
  done
  WAIT_PIDS=()
  FAILED=0
  for name in book booking auth gateway web author category; do
    status="$(cat "$WAIT_DIR/$name" 2>/dev/null || echo fail)"
    if [[ "$status" != "ok" ]]; then
      FAILED=1
    fi
  done
}

echo "==> SPST Knižnica – štart celého projektu ($MODE, env=$DOTNET_ENV)"
echo "    root: $ROOT"
echo

if [[ "$NO_STOP" -eq 0 ]]; then
  echo "==> Uvoľňujem porty / stop predchádzajúceho behu"
  bash "$ROOT/scripts/stop-all.sh"
  echo
fi

if [[ "$FRESH_SQLITE" -eq 1 ]]; then
  echo "==> --fresh: mažem testovacie dáta"
  bash "$ROOT/scripts/wipe-test-data.sh" --yes --no-stop
  echo
fi

wait_docker_healthy() {
  local service="$1"
  local attempts="${2:-80}"
  local port="${3:-}"
  local i status

  for ((i = 1; i <= attempts; i++)); do
    if [[ -n "$port" ]] && port_open "$port"; then
      echo "  ✓ $service ready"
      return 0
    fi
    status="$(
      cd "$ROOT" && docker compose ps --format '{{.Service}} {{.Health}}' 2>/dev/null \
        | awk -v s="$service" '$1 == s { print $2; exit }'
    )"
    if [[ "$status" == "healthy" ]]; then
      echo "  ✓ $service healthy"
      return 0
    fi
    # Services without a healthcheck report empty / starting — treat "running" as OK.
    if [[ -z "$status" || "$status" == "none" ]]; then
      local state
      state="$(
        cd "$ROOT" && docker compose ps --format '{{.Service}} {{.State}}' 2>/dev/null \
          | awk -v s="$service" '$1 == s { print $2; exit }'
      )"
      if [[ "$state" == "running" ]]; then
        echo "  ✓ $service running"
        return 0
      fi
    fi
    sleep 0.25
  done

  echo "  ! $service ešte nie je ready (status=${status:-unknown})"
  return 1
}

wait_docker_bg() {
  local service="$1"
  mkdir -p "$WAIT_DIR"
  (
    if wait_docker_healthy "$@"; then
      echo ok >"$WAIT_DIR/docker-$service"
    else
      echo fail >"$WAIT_DIR/docker-$service"
    fi
  ) &
  WAIT_PIDS+=("$!")
}

stop_compose_app_if_running() {
  command -v docker >/dev/null 2>&1 || return 0
  docker_ready || return 0
  if docker ps --format '{{.Names}}' 2>/dev/null | grep -Eq '^spst-(web|gateway|book)$'; then
    echo "==> Compose profile app beží – zastavujem kontajnery, aby host štart mohol obsadiť porty"
    docker compose --profile app stop \
      web gateway book category messaging cache author booking workers \
      auth admin email roles logs analytics >/dev/null || true
    echo
  fi
}

stop_compose_app_if_running

if [[ "$SKIP_DOCKER" -eq 0 ]]; then
  if ! command -v docker >/dev/null 2>&1; then
    echo "==> Docker nie je nainštalovaný – infra sa preskakuje"
    echo "    Bez Redis/Kafka/RabbitMQ služby bežia, messaging/cache majú degradáciu."
    echo
  elif ! ensure_docker; then
    echo "==> Docker daemon nebeží – infra sa preskakuje"
    echo "    Spusti Docker Desktop a znova ./scripts/start-all.sh, alebo použij --skip-docker."
    echo
  else
    COMPOSE_ARGS=(up -d)
    if [[ "${WITH_OBSERVABILITY:-0}" -eq 1 ]]; then
      COMPOSE_ARGS=(--profile observability up -d)
      echo "==> Docker Compose up -d (+ Prometheus / Grafana)"
    elif [[ "${TEST_MODE:-0}" -eq 1 ]]; then
      COMPOSE_ARGS=(up -d redis rabbitmq kafka)
      echo "==> Docker Compose up -d (Redis / Kafka / RabbitMQ; test mode bez Postgres)"
    else
      echo "==> Docker Compose up -d (Redis / Kafka / RabbitMQ / Postgres)"
    fi
    if (cd "$ROOT" && docker compose "${COMPOSE_ARGS[@]}"); then
      echo "  · čakám na healthchecky..."
      DOCKER_FAILED=0
      rm -rf "$WAIT_DIR"
      mkdir -p "$WAIT_DIR"
      if [[ "${TEST_MODE:-0}" -ne 1 ]]; then
        wait_docker_bg "postgres" 80 5432
      fi
      wait_docker_bg "redis" 80 6379
      wait_docker_bg "rabbitmq" 120 5672
      wait_docker_bg "kafka" 160 9092
      if [[ "${WITH_OBSERVABILITY:-0}" -eq 1 ]]; then
        wait_docker_bg "prometheus" 80 9090
        wait_docker_bg "grafana" 120 3001
      fi
      for wait_pid in "${WAIT_PIDS[@]:-}"; do
        wait "$wait_pid" 2>/dev/null || true
      done
      WAIT_PIDS=()
      for docker_name in postgres redis rabbitmq kafka prometheus grafana; do
        if [[ -f "$WAIT_DIR/docker-$docker_name" ]] && [[ "$(cat "$WAIT_DIR/docker-$docker_name")" != "ok" ]]; then
          DOCKER_FAILED=1
        fi
      done
      kafka_topic_ok=0
      for _ in $(seq 1 20); do
        if docker exec spst-kafka /opt/kafka/bin/kafka-topics.sh \
          --bootstrap-server 127.0.0.1:9092 \
          --create --if-not-exists \
          --topic "${Kafka__Topic:-spst.library.events}" \
          --partitions 1 --replication-factor 1 >/dev/null 2>&1; then
          kafka_topic_ok=1
          break
        fi
        sleep 0.25
      done
      if [[ "$kafka_topic_ok" -eq 1 ]]; then
        echo "  ✓ Kafka topic ${Kafka__Topic:-spst.library.events}"
      else
        echo "  ! Kafka topic sa nepodarilo vytvoriť"
      fi
      if [[ "$DOCKER_FAILED" -ne 0 ]]; then
        echo "  ! Niektoré kontajnery ešte nie sú healthy – pokračujem (log: docker compose ps)"
      else
        echo "  ✓ Infra ready"
      fi
      if [[ "${TEST_MODE:-0}" -eq 1 ]]; then
        echo "  · Test mode: služby používajú SQLite, Postgres sa nespúšťa"
      elif [[ "${Database__Provider:-Sqlite}" =~ ^[Pp]ostgre ]]; then
        echo "  · Database__Provider=PostgreSql — služby použijú spst_* databázy"
      else
        echo "  · Database__Provider=Sqlite"
      fi
    else
      echo "  ! docker compose up -d zlyhalo – pokračujem bez infra"
      echo "    Skontroluj: cd \"$ROOT\" && docker compose ps"
    fi
    echo
  fi
else
  echo "==> Docker vynechaný (--skip-docker)"
  echo
fi

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  echo "==> Build runtime služieb (-c $DOTNET_CONFIG, bez testov)"
  (
    cd "$SRC"
    # Always restore: obj/project.assets.json can point at a vanished
    # NUGET_PACKAGES dir (Cursor sandbox cache) while still existing.
    dotnet restore SpstKniznica.runtime.slnf --nologo -v q
    dotnet build SpstKniznica.runtime.slnf -c "$DOTNET_CONFIG" --nologo -v q --no-restore
  )
  echo
else
  echo "==> Build vynechaný (--skip-build)"
  echo
fi

should_import_csv() {
  [[ "$SKIP_CSV" -eq 0 ]] \
    && [[ -f "$ROOT/data/knihy_50000.csv" ]] \
    && [[ -f "$ROOT/scripts/import-knihy-csv.py" ]] \
    && command -v python3 >/dev/null 2>&1
}

is_postgres_provider() {
  [[ "${Database__Provider:-Sqlite}" =~ ^[Pp]ostgre ]]
}

sqlite_catalog_dbs_exist() {
  [[ -f "$SRC/AuthorService/authors.db" ]] \
    && [[ -f "$SRC/CategoryService/categories.db" ]] \
    && [[ -f "$SRC/BookService/books.db" ]]
}

csv_stamp_value() {
  local csv="$ROOT/data/knihy_50000.csv"
  if [[ ! -f "$csv" ]]; then
    return 1
  fi
  python3 - "$csv" "$CSV_MAX_COPIES" <<'PY'
import pathlib, sys
path = pathlib.Path(sys.argv[1])
stat = path.stat()
print(f"{stat.st_size}:{int(stat.st_mtime)}:{sys.argv[2]}")
PY
}

csv_already_imported() {
  local current
  current="$(csv_stamp_value || true)"
  [[ -n "$current" ]] \
    && sqlite_catalog_dbs_exist \
    && [[ -f "$CSV_STAMP" ]] \
    && [[ "$(cat "$CSV_STAMP")" == "$current" ]]
}

run_csv_import() {
  echo "==> Import CSV knižného fondu (knihy_50000.csv)"
  python3 "$ROOT/scripts/import-knihy-csv.py" \
    --csv "$ROOT/data/knihy_50000.csv" \
    --max-copies "$CSV_MAX_COPIES"
  csv_stamp_value >"$CSV_STAMP" || true
  CSV_IMPORTED=1
  echo
}

run_expand_data() {
  if [[ "${TEST_MODE:-0}" -ne 1 ]] || is_postgres_provider; then
    return 0
  fi
  if [[ ! -f "$ROOT/scripts/expand-library-data.py" ]] || ! command -v python3 >/dev/null 2>&1; then
    return 0
  fi
  if ! sqlite_catalog_dbs_exist; then
    return 0
  fi
  echo "==> Rozšírený testovací fond (15000 kníh / 1500 autorov / 5000 ľudí / 6000 objednávok)"
  python3 "$ROOT/scripts/expand-library-data.py"
  echo
}

if should_import_csv && ! is_postgres_provider && csv_already_imported; then
  echo "==> CSV fond už je naimportovaný – preskakujem"
  CSV_IMPORTED=1
  echo
elif should_import_csv && ! is_postgres_provider && sqlite_catalog_dbs_exist; then
  run_csv_import
fi

if sqlite_catalog_dbs_exist; then
  run_expand_data
fi

echo "==> Frontend"
start_frontend
if [[ "$SKIP_STORYBOOK" -eq 0 ]]; then
  start_storybook
else
  echo "  · storybook  →  vynechaný (--skip-storybook)"
fi
echo

echo "==> .NET služby"
start_dotnet "author"     "AuthorService/AuthorService.csproj"         "http://127.0.0.1:5207"
start_dotnet "category"   "CategoryService/CategoryService.csproj"     "http://127.0.0.1:5204"
start_dotnet "book"       "BookService/BookService.csproj"             "http://127.0.0.1:5203"
start_dotnet "booking"    "BookingService/BookingService.csproj"       "http://127.0.0.1:5208"
start_dotnet "workers"    "WorkersService/WorkersService.csproj"       "http://127.0.0.1:5209"
start_dotnet "messaging"  "MessagingService/MessagingService.csproj"   "http://127.0.0.1:5205"
start_dotnet "cache"      "CacheService/CacheService.csproj"           "http://127.0.0.1:5206"
start_dotnet "auth"       "AuthService/AuthService.csproj"             "http://127.0.0.1:5210"
start_dotnet "admin"      "AdminService/AdminService.csproj"           "http://127.0.0.1:5211"
start_dotnet "email"      "EmailService/EmailService.csproj"           "http://127.0.0.1:5212"
start_dotnet "roles"      "RoleService/RoleService.csproj"             "http://127.0.0.1:5213"
start_dotnet "logs"       "LogService/LogService.csproj"               "http://127.0.0.1:5214"
start_dotnet "analytics"  "AnalyticsService/AnalyticsService.csproj"   "http://127.0.0.1:5215"
start_dotnet "gateway"    "GatewayService/GatewayService.csproj"       "http://127.0.0.1:5200"
echo

echo "==> Čakám na health endpointy"
FAILED=0
rm -rf "$WAIT_DIR"
mkdir -p "$WAIT_DIR"
wait_http_bg "author"    "http://127.0.0.1:5207/health" 300 1
wait_http_bg "category"  "http://127.0.0.1:5204/health" 300 1
wait_http_bg "book"      "http://127.0.0.1:5203/health" 300 1
wait_http_bg "booking"   "http://127.0.0.1:5208/health" 300 1
wait_http_bg "workers"   "http://127.0.0.1:5209/health" 180
wait_http_bg "messaging" "http://127.0.0.1:5205/health" 180
wait_http_bg "cache"     "http://127.0.0.1:5206/health" 180
wait_http_bg "auth"      "http://127.0.0.1:5210/health" 180 1
wait_http_bg "admin"     "http://127.0.0.1:5211/health" 180
wait_http_bg "email"     "http://127.0.0.1:5212/health" 180
wait_http_bg "roles"     "http://127.0.0.1:5213/health" 180
wait_http_bg "logs"      "http://127.0.0.1:5214/health" 180
wait_http_bg "analytics" "http://127.0.0.1:5215/health" 180
wait_http_bg "gateway"   "http://127.0.0.1:5200/health" 180 1
wait_http_bg "web"       "http://127.0.0.1:3000" 180 1
if [[ "$SKIP_STORYBOOK" -eq 0 ]]; then
  wait_http_bg "storybook" "http://127.0.0.1:6006" 180
fi
collect_waits

if [[ "$CSV_IMPORTED" -eq 0 ]] && [[ "$FAILED" -eq 0 ]] && should_import_csv; then
  if is_postgres_provider || sqlite_catalog_dbs_exist; then
    run_csv_import
  fi
fi
if [[ "$FAILED" -eq 0 ]]; then
  run_expand_data
fi
# Ready = gateway + book + booking probes (stricter than /health liveness).
wait_http "gateway-ready" "http://127.0.0.1:5200/health/ready" 180 1 || FAILED=1
echo

if [[ "$FAILED" -ne 0 ]]; then
  cat <<EOF
==> Stack NIE JE pripravený

  Kritické služby (book / author / category / booking / auth / gateway[/ready] / web) neodpovedajú.
  Skontroluj logy: $LOG_DIR
  Stop:           ./scripts/stop-all.sh

EOF
  if [[ "$MODE" == "detach" ]]; then
    exit 1
  fi
  echo "  Foreground mód – procesy nechávam bežať na debug (Ctrl+C zastaví)."
  wait
  exit 1
fi

STORYBOOK_LINE=""
if [[ "$SKIP_STORYBOOK" -eq 0 ]]; then
  STORYBOOK_LINE="  Storybook    http://localhost:6006"
fi

DB_LINE="  Database     ${Database__Provider:-Sqlite}"
if [[ "${TEST_MODE:-0}" -eq 1 ]]; then
  DB_LINE="  Database     Sqlite (test mode) · DevAuth staff"
fi

cat <<EOF
==> Stack beží

  Frontend     http://localhost:3000
${STORYBOOK_LINE}
  Gateway      http://localhost:5200/swagger
  Auth         http://localhost:5210/swagger
  Admin        http://localhost:5211/swagger
  Email        http://localhost:5212/swagger
  Roles        http://localhost:5213/swagger
  Logs         http://localhost:5214/swagger
  Analytics    http://localhost:5215/swagger
  Booking      http://localhost:5208/swagger
  Ready        http://localhost:5200/health/ready
${DB_LINE}

  Infra        Redis :6379 · Kafka :9092 · RabbitMQ :5672
  Rabbit UI    http://127.0.0.1:15672  (guest/guest)
EOF

if [[ "${WITH_OBSERVABILITY:-0}" -eq 1 ]]; then
  cat <<EOF
  Grafana      http://127.0.0.1:3001  (admin/admin)
  Prometheus   http://127.0.0.1:9090
EOF
fi

cat <<EOF

  Logy         $LOG_DIR
  Stop         ./scripts/stop-all.sh
  Štart        ${SECONDS}s
EOF

if [[ "$MODE" == "foreground" ]]; then
  echo
  echo "  Beží v popredí – Ctrl+C zastaví všetko."
  echo "  (Na pozadí: ./scripts/start-all.sh --detach)"
  wait
else
  echo
  echo "  Detached mód – skript končí, služby bežia na pozadí."
  echo "  Stop: ./scripts/stop-all.sh"
fi
