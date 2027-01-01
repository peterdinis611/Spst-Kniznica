# Záťažové testy (k6)

Scenáre sú v **TypeScript** (`load/k6/*.ts`) — k6 ≥ 0.57 ich spúšťa natívne (esbuild type-strip).  
Cez **Gateway** `http://127.0.0.1:5200` (rovnaká cesta ako frontend) **alebo priamo** na loopback služieb (`backend*`).  
Spoločná logika: `load/k6/lib/` (`config`, `http`, `catalog`, `ops`, `backend`).  
Editor typy: `cd load && npm install` (`@types/k6` + `tsconfig.json`).

## Predpoklady

- [k6](https://k6.io/) ≥ 0.57 — `brew install k6` (projekt overený na k6 v2.x)
- Bežiaci stack: `./scripts/start-all.sh --detach`
- **Prod-like limity (429 / Redis):** `./scripts/start-all.sh --detach --loadtest` — načíta `appsettings.LoadTest.json` (rate limiting + Redis cache). Bežný Development limity prakticky vypína.

## Scenáre

| Príkaz | Čo meria |
| --- | --- |
| `./scripts/load-test.sh try` | Krátky beh cez Next + BFF (~45 s) |
| `./scripts/load-test.sh` / `smoke` | Sanity: batch health + katalóg (~30 s) |
| `./scripts/load-test.sh stack-smoke` | CI stack: health/ready + catalog + bookings/policy (~20 s) |
| `./scripts/load-test.sh catalog` | Ramping browse + summaries/detail (~3 min) |
| `./scripts/load-test.sh authors` | Authors page / cursor / detail |
| `./scripts/load-test.sh categories` | Categories list + detail |
| `./scripts/load-test.sh search` | Arrival-rate `?search=` books/authors/categories |
| `./scripts/load-test.sh summaries` | Hot path `POST /api/books/summaries` |
| `./scripts/load-test.sh health` | `/health`, `/health/ready`, `/metrics?format=prom` |
| `./scripts/load-test.sh rate-limit` | Burst ~80 RPS (očakáva 429 pri `--loadtest`) |
| `./scripts/load-test.sh breakpoint` | Climbing arrival-rate → odhad max RPS |
| `./scripts/load-test.sh chaos-read` | Edge cases + 404 + náhodný browse |
| `./scripts/load-test.sh stress` | Arrival-rate až ~150 RPS |
| `./scripts/load-test.sh spike` | Burst 120 RPS a návrat |
| `./scripts/load-test.sh soak` | Dlhší mierny beh (default 10 min) |
| `./scripts/load-test.sh authenticated` | Výpožičky + desk/export/emails/orders |
| `./scripts/load-test.sh desk` | Desk daily + waitlist + summaries |
| `./scripts/load-test.sh favorites` | `/favorites`, waitlist/mine, `/auth/me` |
| `./scripts/load-test.sh web` | Next.js stránky + `/api/ops/stack-status` + BFF allow/deny |
| `./scripts/load-test.sh ops-status` | Poll Next `/api/ops/stack-status` (banner ~8 s v prehliadači) |
| `./scripts/load-test.sh bff` | BFF allowlist vs gateway + deny internal |
| `./scripts/load-test.sh seo` | sitemap / robots / retired AI ingest / seo-discovery |
| `./scripts/load-test.sh mixed` | Katalóg + health (+ auth ak je TOKEN) |
| `./scripts/load-test.sh admin` | Audit, logs, roles, cache (TOKEN / DevAuth) |
| `./scripts/load-test.sh backend` | Priamy load na Book/Author/Category/… bez YARP |
| `./scripts/load-test.sh backend-health` | `/health` storm na gateway + 13 mikroslužbách + `/health/ready` |
| `./scripts/load-test.sh backend-stress` | Arrival-rate priamo na katalógové služby |
| `./scripts/load-test.sh backend-search` | Priamy `?search=` books/authors/categories |
| `./scripts/load-test.sh backend-summaries` | Priamy `POST /api/books/summaries` |
| `./scripts/load-test.sh backend-compare` | Gateway vs priamy Book/Author/Category hop |
| `./scripts/load-test.sh backend-ops` | Bookings date-sort, audit, logs, emails (TOKEN / DevAuth) |

```bash
./scripts/load-test.sh catalog
./scripts/load-test.sh search
./scripts/load-test.sh authors
./scripts/load-test.sh backend
./scripts/load-test.sh backend-health
./scripts/load-test.sh backend-search
./scripts/load-test.sh backend-summaries
./scripts/load-test.sh backend-compare
TOKEN=… ./scripts/load-test.sh backend-ops
PROFILE=stress ./scripts/load-test.sh backend-stress
PROFILE=stress ./scripts/load-test.sh stress
SOAK_MINUTES=30 ./scripts/load-test.sh soak
TOKEN=… ./scripts/load-test.sh desk
TOKEN=… ./scripts/load-test.sh favorites
TOKEN=… ./scripts/load-test.sh admin
./scripts/start-all.sh --detach --loadtest && ./scripts/load-test.sh rate-limit
./scripts/load-test.sh ops-status
./scripts/load-test.sh stack-smoke
```

## Prevádza a výpadky

| Čo | Kde |
| --- | --- |
| Verejný stav pre banner | Next `GET /api/ops/stack-status` → gateway `/health` + `/health/ready` (`load/k6/lib/web-public.ts`) |
| Watchdog reštart + admin mail | `./scripts/restart-unhealthy.py`, timer `spst-kniznica-watchdog.timer` (`deploy/README.md`) |
| Manuálny reštart vybraných služieb | `./scripts/restart-services.py gateway book …` (odkaz v watchdog e-maili) |

**`ops-status`** zámerne záťažuje len Next (bez priameho gateway z prehliadača). Pri výpadku očakávaj `level: offline` alebo `degraded` — kontrola tvaru JSON ostáva v `checks`.

**`health` / `backend-health`** merajú infra liveness; **`stack-smoke`** je CI kompakt (katalóg + bookings policy). Po zmene health/watchdog správania spusti aspoň `stack-smoke` + `ops-status`.

## PROFILE / prahy

| `PROFILE` | fail rate | p95 |
| --- | --- | --- |
| `smoke` | `< 2 %` | `< 600 ms` |
| `load` (default) | `< 2 %` | `< 800 ms` |
| `stress` | `< 5 %` | `< 1.5 s` |

Named thresholds (príklady): `books_summaries` p95 `< 400–500 ms`, `desk_daily` p95 `< 900 ms`, `books_search` p95 `< 900 ms`.

## Authenticated / desk / favorites

1. **JWT** — `TOKEN=<access_token> ./scripts/load-test.sh authenticated`
2. **DevelopmentAuth** — `Entra:Enabled=false` + `SPST_DEV_ADMIN=1` (TOKEN môže byť prázdny)

## Optimalizácie v skriptoch

- `http.batch` warm-up (`warmCatalogBatch`)
- vážený `browseCatalog` / `browseSearch` / `browseAuthors` / `browseCategories`
- spoločné `authHeaders` + tagged requests (lepšie grafy v k6)
- `think()` podľa PROFILE (kratší sleep pri stress/smoke)
- BFF scenár overí deny na `api/internal/*` (vrátane logs/audit)
- `web` / `try` / `ops-status` volajú `/api/ops/stack-status` (rovnaká cesta ako `ServerStatusBanner`)
- chaos-read zámerné 404 / bad GUID / edge pageSize
- `backend*` meria služby bez YARP hopu — lepšie izoluje Book/Author/Category latenciu
- `backend-compare` strieda gateway a priamy hop, aby bolo vidieť cenu YARP
- `backend-ops` meria date-sort výpožičiek a stránkovanie auditu/logov/e-mailov
- `probeAllHealth` batchuje `/health` na gateway + všetky mikroslužby (5214 LogService a 5215 AnalyticsService vrátane)

## Rate limiting

V Development sú limity prakticky vypnuté.  
Pre prod-like beh:

```bash
./scripts/start-all.sh --detach --loadtest
./scripts/load-test.sh stress
./scripts/load-test.sh rate-limit
```

Školský NAT (jedna verejná IP) sa prihlásených čitateľov netýka: limiter beží až po autentifikácii a kľúč je Entra `oid`. Anonymný katalóg ide podľa IP, ktorú BFF pošle v `X-Forwarded-For` (posledný hop od Caddy). Production gateway dôveruje len loopbacku (`127.0.0.1`, `::1`), lebo pred ním je Next na tom istom stroji. Redis kľúč obsahuje názov služby, takže knihy, autori a kategórie nestrhávajú jeden spoločný limit. `PublicReadPermitLimit` 2400/min je hrubý strop na gateway; prísnejší limit je na službe.
