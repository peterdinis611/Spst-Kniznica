# Lokálny vývoj

Skriptový štart stacku. Architektúra: [`architecture.md`](./architecture.md). Dáta a seed: [`data.md`](./data.md).

## Módy

| Príkaz | Čo robí |
| --- | --- |
| `./scripts/start-test.sh --detach` | Bežný lokálny loop: SQLite, Development, DevAuth staff, bez Storybook |
| `./scripts/start-all.sh` | Sleduje `.env` (Entra, Postgres, cache podľa premenných) |
| `./scripts/start-all.sh --loadtest` | Redis rate limity ako v produkcii (`appsettings.LoadTest.json`) |
| `./scripts/start-all.sh --production` | Production overlay, Kafka + RabbitMQ vynútené, Next start |
| `./scripts/start-docker-app.sh` | Celý stack v Dockri (`compose --profile app`, Postgres) |
| `./scripts/start-docker-test.sh` | Docker test: SQLite + DevAuth |
| `./scripts/start-storybook.sh` | Storybook na `:6006` bez celého stacku |

`start-test.sh` vždy pridá `--test --skip-storybook`. Voliteľné vlajky: `./scripts/start-test.sh --help`. `--fresh` zmaže testovacie dáta a seedne znova — len keď treba reset katalógu.

Zastavenie: `./scripts/stop-all.sh`. Stav: `./scripts/status.py`. Logy: `.run/logs/`. PID: `.run/pids/`.

Foreground `start-test.sh` ostane pripojený a vypíše `Stack beží` až po health checkoch.

## Čo start-test robí

1. Zastaví predchádzajúce procesy tohto repa.
2. Spustí Docker Redis, Kafka a RabbitMQ, pokiaľ nie je `--skip-docker`.
3. Zbuilduje `src/SpstKniznica.runtime.slnf`, pokiaľ nie je `--skip-build`.
4. Ak už existujú katalógové SQLite súbory, spustí `scripts/expand-library-data.py` (cieľ: 15 000 kníh, 1500 autorov, 1500 kategórií, 5000 ľudí, 6000 výpožičiek). Expand môže chvíľu mlčať — to je práca s dátami, nie zaseknutý build.
5. Spustí Next na `:3000`, potom .NET služby a čaká na `/health`.

Katalógové služby pri 15k knihách môžu otvárať SQLite niekoľko minút; `start-all.sh` čaká až 300 s a skončí skôr, ak proces zomrie.

`dotnet build` s `FAILED` a 0 chýbami: bežiaca služba drží DLL. Najprv `stop-all.sh`, potom znova build.

## Porty

| Povrch | Port |
| --- | --- |
| Next | 3000 |
| Storybook | 6006 |
| Gateway | 5200 |
| Book / Category / Messaging / Cache | 5203–5206 |
| Author / Booking / Workers | 5207–5209 |
| Auth / Admin / Email / Role | 5210–5213 |
| Log / Analytics | 5214–5215 |
| Redis / Kafka / RabbitMQ UI | 6379 / 9092 / 15672 |
| Grafana / Prometheus (profil observability) | 3001 / 9090 |

Health: `GET /health` na každej .NET službe. Gateway ready: `GET http://127.0.0.1:5200/health/ready`.

Štart je hotový, keď:

- `curl -fsS http://127.0.0.1:5200/health/ready` vráti Healthy
- `curl -fsS -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/` vráti 200

## Cudzie procesy a Docker

`stop-all.sh` zabíja len procesy tohto repa. Cudzí listener na `:3000` ostane; `start-all.sh` ho neprevezme a skončí s chybou.

`docker info` má timeout 8 s. Ak Docker visí, skript to nahlási. Bez Dockeru test mode vypne Kafka a RabbitMQ. Redis down spomalí gateway `/health/ready` asi na 5 s.

macOS môže mať cestu k repu v NFC alebo NFD (`práca`); skripty ju normalizujú.

## Premenné

```bash
cp .env.example .env
cp web/.env.example web/.env
```

ASP.NET nested kľúče cez `__` (`Entra__Enabled`, `DemoData__Enabled`). Next používa `NEXT_PUBLIC_*`.

## Disk

Bezpečné mazať: `src/*/bin`, `src/*/obj`, `src/*/logs`, `web/.next`, `web/storybook-static`, staré `.backups/sqlite-*`.  
Nechať: `web/node_modules`, zdrojáky, živé `src/*/*.db`.

## Overenie stacku

```bash
./scripts/ci-api-smoke.py
./scripts/load-test.sh stack-smoke
./scripts/load-test.sh ops-status
```

k6 detaily: [`load/README.md`](../load/README.md). Prevádzka a watchdog: [`ops.md`](./ops.md).
