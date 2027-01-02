# SPST Knižnica

Školský knižničný katalóg **Strednej priemyselnej školy technickej** v Bardejove — knihy, autori, kategórie, výpožičný pult a správcovský panel.

Dokumentácia: [`docs/README.md`](docs/README.md) (index) · [`docs/architecture.md`](docs/architecture.md) · [`docs/design.md`](docs/design.md) · [`deploy/README.md`](deploy/README.md) (školský VPS) · [`deploy/azure/README.md`](deploy/azure/README.md) (Azure VM)

## Stack

| Vrstva | Technológie |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind, react-admin, TanStack Virtual |
| API | ASP.NET Core (.NET 10), YARP gateway, mikroslužby |
| Dáta | SQLite (Development) · PostgreSQL v `appsettings.Production.json` · Redis · Kafka · RabbitMQ |
| Auth | Microsoft Entra ID (MSAL) · CASL oprávnenia |

## Štruktúra

```
├── web/                 # Next.js frontend (+ BFF proxy)
├── src/                 # .NET solution (mikroslužby + Common)
│   ├── GatewayService/
│   ├── BookService / AuthorService / CategoryService /
│   ├── BookingService / AuthService / AdminService / …
│   └── tests/
├── scripts/             # všetky .sh / .py (start-all, stop-all, wipe, status, …)
├── docker-compose.yml   # Infra (+ voliteľný profile `app` pre .NET/Next)
└── .github/workflows/ci.yml
```

## Požiadavky

- [.NET SDK 10](https://dotnet.microsoft.com/download)
- [Node.js 22+](https://nodejs.org/) + npm
- Docker Desktop (voliteľné — Redis/Kafka/RabbitMQ/Postgres a compose profile `app`; bez neho stack beží s vypnutými brokerami)

## Premenné prostredia

```bash
cp .env.example .env          # backend + Docker + FE (načíta ./scripts/start-all.sh)
cp web/.env.example web/.env  # keď bežíš Next samostatne (npm run dev)
```

ASP.NET mapuje nested config cez `__` (napr. `Entra__Enabled`, `InternalApi__SharedKey`, `Smtp__Host`).  
Frontend používa `NEXT_PUBLIC_*` (API URL, Entra override, Turnstile, adresa knižnice).

## Rýchly štart

```bash
./scripts/start-all.sh
```

Otvor [http://localhost:3000](http://localhost:3000) (app) a [http://localhost:6006](http://localhost:6006) (Storybook).

Zastavenie:

```bash
./scripts/stop-all.sh
```

Užitočné voľby:

```bash
./scripts/start-all.sh --detach         # na pozadí
./scripts/start-all.sh --skip-docker    # bez Docker Compose
./scripts/start-all.sh --skip-build     # bez dotnet build (spustí už zbuildené DLL)
./scripts/start-all.sh --skip-storybook # bez Storybook
./scripts/status.py         # stav procesov
```

Voliteľne celý stack v Dockri (host `start-all.sh` ostáva default):

```bash
./scripts/start-docker-app.sh           # compose --profile app (Postgres + .NET + Next)
./scripts/start-docker-test.sh          # to isté v test móde (SQLite + DevAuth)
./scripts/start-docker-test.sh --fresh  # zmaž SQLite v kontajneroch a seed od nuly
./scripts/stop-docker-app.sh            # zastaví app kontajnery, infra ostane
```

### Test mode (SQLite)

Aj keď máš v `.env` `Database__Provider=PostgreSql`, test mode vynúti **SQLite** + DevAuth (bez Entra):

```bash
./scripts/start-test.sh                 # Development + Sqlite + staff bez MSAL
./scripts/start-test.sh --detach
./scripts/start-test.sh --fresh         # zmaž testovacie dáta a nechaj seed od nuly
./scripts/start-docker-test.sh          # test mode v Dockri (profile app + SQLite)
./scripts/start-all.sh --test --fresh       # rovnaké cez start-all
./scripts/wipe-test-data.sh             # len zmaž SQLite + JSONL + Redis (bez štartu)
./scripts/wipe-test-data.sh --yes       # bez potvrdenia
```

Test mode necháva Redis cache vypnutú. Kafka aj RabbitMQ sú zapnuté, keď Docker beží; bez Dockeru sa vypnú, aby reconnect nespamoval. `--skip-docker` brokery vypne.
Produkcia (`./scripts/start-all.sh --production`) Kafka aj RabbitMQ vynúti zapnuté.

### Seed dát

Pri štarte služieb sa do **prázdnych** (alebo chýbajúcich) záznamov doplní seed:

- ~12 kategórií
- ~39 autorov
- ~54 kníh (+ exempláre)

Seed pridáva len chýbajúce GUID — netreba mazať DB pri rozšírení katalógu.

**Bogus (voliteľný demo fond):** po fixnom seede môžu Author/Category/Book/Booking služby doplniť syntetické riadky cez [Bogus](https://github.com/bchavez/Bogus) (`SpstKniznica.Common`). V `.env` nastav napr. `DemoData__Enabled=true` a cieľové počty `DemoData__ExtraBooks=500` (cieľ je **spolu** so seedom, max 10 000). Reprodukovateľnosť: `DemoData__BogusSeed`. Pre veľké sady (15k+ kníh) ostáva `scripts/expand-library-data.py`. V Production musí byť `DemoData__Enabled` vypnuté (`check-deploy-ready.py`).

## Porty (lokálne)

| Služba | URL |
| --- | --- |
| Frontend | http://localhost:3000 |
| Storybook | http://localhost:6006 |
| Gateway (YARP + Swagger) | http://localhost:5200 |
| BookService | http://localhost:5203 |
| CategoryService | http://localhost:5204 |
| MessagingService | http://localhost:5205 |
| CacheService | http://localhost:5206 |
| AuthorService | http://localhost:5207 |
| BookingService | http://localhost:5208 |
| WorkersService | http://localhost:5209 |
| AuthService | http://localhost:5210 |
| AdminService | http://localhost:5211 |
| EmailService | http://localhost:5212 |
| RoleService | http://localhost:5213 |
| LogService | http://localhost:5214 |
| AnalyticsService | http://localhost:5215 |
| Redis | `127.0.0.1:6379` |
| Kafka | `127.0.0.1:9092` |
| RabbitMQ UI | http://127.0.0.1:15672 (`guest` / `guest`) |

Health: `GET /health` na každej .NET službe.

## API stránkovanie

Offset (page):

```http
GET /api/books?page=1&pageSize=40
GET /api/authors?page=1&pageSize=40
GET /api/categories?page=1&pageSize=40
```

Cursor (keyset — infinite scroll):

```http
GET /api/books/cursor?limit=40&cursor=…
GET /api/authors/cursor?limit=40&cursor=…
GET /api/categories/cursor?limit=40&cursor=…
```

Odpoveď cursoru: `{ items, nextCursor, hasMore, limit }`.

## Správa

- Verejný katalóg: `/books`, `/authors`, `/categories`
- Výpožičný pult: `/bookings`, denná tabuľa `/desk`
- Admin (personál): `/admin` — CRUD, import kníh, export, health, cache, messaging, tikety
- Nahlásiť chybu: `/report-issue` — tiket sa uloží a admin dostane e-mail

Import kníh (CSV / XML / XLSX), ISBN lookup (Open Library) a dohľadanie existencie vo fonde aj online (`/admin#/tools/lookup`, `GET /api/books/lookup/exist`) vyžadujú rolu personálu / admina. Autori sa dajú obohatiť z Wikidata.

## Vývoj frontend

```bash
cd web
npm ci
npm run dev              # http://127.0.0.1:3000
npm run storybook        # http://127.0.0.1:6006
npm run typecheck
npm run lint
npm test
```

Samostatný Storybook bez celého stacku (testovanie stories):

```bash
./scripts/start-storybook.sh            # foreground, Ctrl+C zastaví
./scripts/start-storybook.sh --detach   # na pozadí
./scripts/start-storybook.sh --restart  # keď už beží na :6006
```

## Vývoj backend

```bash
cd src
dotnet build SpstKniznica.sln
dotnet test SpstKniznica.sln
```

Ak `dotnet build` hlási `FAILED` s **0 chýbami**, ide typicky o zamknuté DLL (bežiace služby) — najprv `./scripts/stop-all.sh`.

## Záťažové testy

k6 scenáre proti gateway aj priamo na backend (`load/`, vyžaduje `brew install k6` + bežiaci stack):

```bash
./scripts/start-all.sh --detach
./scripts/load-test.sh try              # Next + BFF (~45 s)
./scripts/load-test.sh stack-smoke      # CI katalóg + bookings (~20 s)
./scripts/load-test.sh ops-status       # banner /api/ops/stack-status
./scripts/load-test.sh catalog          # browse load cez gateway
./scripts/load-test.sh backend          # priamy load na Book/Author/Category
./scripts/load-test.sh backend-health   # /health všetkých služieb
./scripts/load-test.sh backend-search   # search priamo na služby
./scripts/load-test.sh backend-ops      # bookings / audit / logs / emails
# Prod-like Redis limity (429):
./scripts/start-all.sh --detach --loadtest
./scripts/load-test.sh stress
./scripts/load-test.sh backend-stress
```

Padnutá služba: `./scripts/restart-unhealthy.py` (watchdog timer na VPS) · vybrané služby: `./scripts/restart-services.py …`  
Detaily záťaže: [`load/README.md`](load/README.md).

### Prevádzka / hardening

```bash
./scripts/status.py                      # health + disk + Redis
./scripts/backup.py                      # SQLite alebo Postgres podľa Database__Provider
./scripts/backup-sqlite.py               # online záloha *.db (WAL-safe)
./scripts/install-daily-backup.py        # launchd/cron: denne 20:00 (+ retencia 14 dní)
./scripts/restore-sqlite.py .backups/... # obnova (najprv stop-all)
./scripts/wipe-test-data.sh              # zmaž lokálne testovacie dáta
./scripts/pg-backup.py                   # šifrovaný pg_dump (SPST_BACKUP_KEY)
./scripts/check-production-secrets.py    # Entra / InternalApi / SITE_URL
```

PostgreSQL: Production už má `Database:Provider=PostgreSql`. Lokálne: `docker compose up -d postgres` → `.env` `Database__Provider=PostgreSql` → reštart.  
Detaily: [`deploy/postgres/README.md`](deploy/postgres/README.md).

E-mail šablóny (react-email): `cd web && npm run emails:dev` (preview) / `npm run emails:build` → `src/EmailService/Templates/`.  
Požičanie / vrátenie / pripomienka / waitlist posielajú HTML + plain text. Detaily: [`web/emails/README.md`](web/emails/README.md).

Gateway metriky: `GET /metrics` (JSON) alebo `GET /metrics?format=prom` (Prometheus text).  
Lokálny monitoring: `docker compose --profile observability up -d` → Grafana [http://127.0.0.1:3001](http://127.0.0.1:3001) (`admin`/`admin`) + Prometheus `:9090`.  
Detaily: [`deploy/observability/README.md`](deploy/observability/README.md).  
Outbox / audit backlog: Book/Booking/Workers `/health` (degraded pri dead-letter / veľkom backlogs).  
CORS pre priamy katalóg: nastav `SITE_URL` / `NEXT_PUBLIC_SITE_URL` / `Cors__SiteUrl` na verejnú URL školy.  
Redis down: `RateLimiting__AllowMemoryFallback=true` / `Cache__AllowMemoryFallback=true` (single-host only; Production fail-closed).  
Audit outbox + order jobs: Redis list (multi-host); file JSONL len ako fallback bez Redis.

## CI

GitHub Actions (`.github/workflows/ci.yml`) na `push` / PR:

- **Hardening** — Production overlay gate + secrets script (soft v Development)
- **Backend** — restore, build, test (.NET 10)
- **Frontend** — `npm ci`, typecheck, lint, vitest, **production build** + `next start` smoke
- **E2E** — Playwright Next-only (verejné stránky, BFF, ops, admin lookup shell)
- **Stack smoke** — Author + Category + Book + Booking + Auth + Gateway + Redis + **Postgres**, curl API smoke + k6
- **Gateway API smoke** — `workflow_dispatch` s `gateway_url`
- **Load smoke (k6)** — `workflow_dispatch` s `run_load_smoke=true` + `gateway_url`

Lokálne smoke:

```bash
./scripts/ci-gateway-smoke.py
./scripts/ci-api-smoke.py          # katalóg, detaily, auth, policy, export, interné cesty (bežiaci gateway)
cd web && npm run build && ../scripts/ci-next-smoke.py   # verejné, právne a BFF cesty
```

## Licencia / škola

Interný školský projekt SPST Bardejov (Komenského 5). Všetky práva vyhradené — pozri [`LICENSE`](LICENSE). Kopírovanie, klonovanie a použitie na tréning AI bez písomného súhlasu je zakázané.

Zdrojový repozitár má ostať **súkromný**. Verejný GitHub znamená, že ktokoľvek (vrátane AI) vie stiahnuť celú aplikáciu.

Nie je určený na produkčné nasadenie bez hardeningu (Entra, Turnstile, secrets, HTTPS). Verejný web blokuje známe AI crawlery, nevystavuje `llms.txt` ani markdown dumpy a posiela TDM / noai hlavičky. Google a Bing môžu katalóg ďalej indexovať.
