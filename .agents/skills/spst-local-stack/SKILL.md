---
name: spst-local-stack
description: Starts, stops, rebuilds, and diagnoses the local SPST Knižnica stack. Use when running start-test.sh, start-all.sh, stop-all.sh, start-docker-app.sh, wiping or expanding SQLite demo data, freeing ports 3000 or 5200-5215, or when a local start hangs, fails health checks, or cannot bind a port.
---

# SPST local stack

Use the repo scripts. Read `README.md` for the current flags before inventing a start command.

## Default local loop

Test mode is the usual local path: SQLite, Development, DevAuth staff, no Storybook.

```bash
./scripts/start-test.sh --detach
./scripts/status.py
./scripts/stop-all.sh
```

`./scripts/start-test.sh` accepts only the flags in `scripts/start-test.sh --help`. It always adds `--test --skip-storybook`. `--skip-storybook` is not a valid argument to `start-test.sh`.

Foreground `start-test.sh` stays attached and prints `Stack beží` only after health checks. Leave it running. Stop with `./scripts/stop-all.sh` or Ctrl+C.

## What start-test actually does

1. Stops previous SPST processes.
2. Brings up Docker Redis, Kafka, and RabbitMQ unless `--skip-docker`.
3. Builds `src/SpstKniznica.runtime.slnf` unless `--skip-build`.
4. Runs `scripts/expand-library-data.py` when catalog SQLite files already exist. Targets: 15000 books, 1500 authors, 1500 categories, 5000 people, 6000 bookings.
5. Starts Next on `:3000`, then the .NET services, then waits on `/health`.

The expand step can sit silent for a bit after the build line. That is data work, not a hung build. Catalog services can take a few minutes to open the 15000-book SQLite files; `start-all.sh` waits up to 300 seconds and stops waiting early if the process dies.

`--fresh` wipes test data and reseeds. Use it only when the user asks to reset the catalog.

## Ports and foreign processes

| Surface | Port |
| --- | --- |
| Next | 3000 |
| Storybook | 6006 |
| Gateway | 5200 |
| Services | 5203-5215 |

`stop-all.sh` kills only processes whose command or cwd belongs to this repo. A foreign listener stays up. `start-all.sh` refuses to take `:3000` from another app and exits. Report the occupant. Do not kill it unless the user asks.

macOS may show the repo path as NFC or NFD (`práca`). The start/stop scripts normalize that. Empty `LANG` can make `ps` escape non-ASCII path bytes; the scripts set a UTF-8 locale.

## Docker

`docker info` is bounded to 8 seconds. A hung Docker Desktop engine is reported as hung, not waited on forever. If Docker is down, test mode disables Kafka and RabbitMQ and continues. Redis being down makes gateway `/health/ready` slow, about 5 seconds.

## Build and disk

Service DLLs must exist at `src/<Service>/bin/<Config>/net10.0/<Service>.dll`. `AppendRuntimeIdentifierToOutputPath` is false, so the RID does not change that path. Local builds copy native assets only for the host RID.

If `dotnet build` prints `FAILED` with 0 errors, a running service is locking a DLL. Stop the stack, then rebuild.

Safe to delete when shrinking disk: `src/*/bin`, `src/*/obj`, `src/*/logs`, `web/.next`, `web/storybook-static`, old `.backups/sqlite-*`. Keep `web/node_modules`, source, and the live `src/*/*.db` catalog files.

## Verify

A start is done when:

- `curl -fsS http://127.0.0.1:5200/health/ready` returns Healthy
- `curl -fsS -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/` returns 200
- test catalog still has the expected book count, currently 15000 unless the user asked to change it

Logs: `.run/logs/`. PID files: `.run/pids/`.

## Self-healing (single host)

`./scripts/restart-unhealthy.py` reštartuje .NET služby s nezdravým `/health` (vyžaduje `--detach` štart s `.run/pids`). Ak reštart nepomôže, volá Admin internal API → ops-alert e-mail na `Alerts__NotifyEmails` (cooldown `Alerts__WatchdogNotifyCooldownMinutes`) s tlačidlom na `/admin#/tools/health?restart=…` a príkazom `./scripts/restart-services.py …`. Na VPS: `spst-kniznica-watchdog.timer` (pozri `deploy/README.md`). UI banner polluje `/api/ops/stack-status`.
