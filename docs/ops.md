# Prevádzka

Health, výpadky, zálohy, retencia. Lokálny štart: [`local.md`](./local.md). Deploy: [`deploy/README.md`](../deploy/README.md).

## Health

- Každá .NET služba: `GET /health`
- Gateway liveness: `GET /health`
- Gateway ready: `GET /health/ready` — core Book + Booking unhealthy; Author/Category/Email/Auth/Redis degraded
- Next banner: `GET /api/ops/stack-status` (liveness + ready). UI: `ServerStatusBanner`

`./scripts/status.py` — health, disk, Redis.

Metriky: `GET /metrics` (JSON) alebo `?format=prom`. Production vyžaduje kľúč. Grafana: `docker compose --profile observability up -d` → [`deploy/observability/README.md`](../deploy/observability/README.md).

## Watchdog a reštart

Vyžaduje predchádzajúci štart `--detach` (`.run/pids`).

```bash
./scripts/restart-unhealthy.py              # služby s nezdravým /health
./scripts/restart-services.py gateway book  # vybrané mená
```

Na VPS: `spst-kniznica-watchdog.timer` (~2 min). Log: `journalctl -u spst-kniznica-watchdog.service`.

Ak reštart nepomôže, skript zavolá `POST /api/internal/admin/alerts/watchdog-restart`. Admin pošle ops-alert na `Alerts__NotifyEmails` (cooldown `Alerts__WatchdogNotifyCooldownMinutes`, default 15) s odkazom `/admin#/tools/health?restart=…` a príkazom `restart-services.py`.

## Alerty a tikety

AdminService: `GET /api/admin/alerts` — down služby, failed e-maily, error logy, disk.  
Každú minútu (a po Error/Fatal v LogService) porovná fingerprint a pri novom probléme pošle `ops-alert`.

- Pád webu / admin UI: `POST /api/ops/client-errors` → `POST /api/internal/admin/client-errors`
- Tiket: `/report-issue` → `POST /api/ops/support-tickets` → interný Admin ingest + e-mail `support-ticket`

Staff UI: `/admin#/tools/alerts`, `/tools/tickets`, `/tools/health`.

## Logy a retencia

Serilog Warning+ → LogService. Admin: zoznam, detail, zmazanie jedného logu aj dávky. `audit-logs` sa cez admin data-provider nemažú.

Log / Admin / Email mažú staré riadky podľa `Retention:KeepDays`. Staff purge UI: `/admin#/tools/retention`.

## Zálohy

Pozri [`data.md`](./data.md). Denný job: `install-daily-backup.py`. Pred restore zastav stack.

## Analytika

Prehliadač: `POST /api/ops/analytics` → interný AnalyticsService. Ukladá sa cesta, dopyt a denný hash návštevníka; IP nie. Admin a `/api` sa nesledujú. Staff: `GET /api/analytics`.

## HTTP resilience

Outbound HttpClient: `AddSpstResilience` / `Tight` / `External` (`Microsoft.Extensions.Http.Resilience`). YARP má vlastný forwarder v `GatewayService/Resilience/`. BFF nemá auto-retry na mutáciách. Detaily v [`architecture.md`](./architecture.md#http-resilience-retry--timeout--circuit-breaker).

## Redis down (len single-host, nie Production)

`RateLimiting__AllowMemoryFallback=true` / `Cache__AllowMemoryFallback=true`. Production overlay ostáva fail-closed.
