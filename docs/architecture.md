# Architecture — SPST Knižnica

Školský knižničný stack: **Next.js BFF** + **YARP gateway** nad **.NET 10** mikroslužbami.  
Lokálne SQLite; Production PostgreSQL (DB-per-service). Infra v Docker Compose (Redis, Kafka, RabbitMQ, Postgres).

Tento dokument je mapa systému. Index dokumentácie: [`README.md`](./README.md).  
UI/tokeny: [`design.md`](./design.md). Lokálny stack: [`local.md`](./local.md). Bezpečnosť: [`security.md`](./security.md).  
Deploy (VPS + Caddy): [`../deploy/README.md`](../deploy/README.md). Azure VM: [`../deploy/azure/README.md`](../deploy/azure/README.md). Quickstart: root [`README.md`](../README.md).

---

## Context diagram

```text
┌─────────────┐     cookie BFF      ┌──────────────┐     YARP      ┌────────────────────┐
│  Browser    │ ──────────────────► │  Next.js     │ ────────────► │  GatewayService    │
│  (MSAL)     │   /api/bff/*        │  :3000       │  :5200        │  reverse-proxy.json│
└─────────────┘                     └──────────────┘               └─────────┬──────────┘
                                                                             │
                    ┌────────────────┬────────────────┬──────────────────────┼──────────┐
                    ▼                ▼                ▼                      ▼          ▼
              Book :5203      Author :5207    Category :5204         Booking :5208   Auth :5210
                    │                                                    │
                    │              ┌─────────────────────────────────────┤
                    │              ▼                                     ▼
                    │        Workers :5209                         Email :5212
                    │        (lifecycle / queue)                   Admin :5211
                    │                                              Logs  :5214
                    │                                         Analytics  :5215
                    │
              Messaging :5205 · Cache :5206 · Roles :5213

Infra (compose): Postgres :5432 · Redis :6379 · Kafka :9092 · RabbitMQ :5672
Obs (profile):   Prometheus :9090 · Grafana :3001
```

Predvolene aplikácie bežia na hoste (`./scripts/start-all.sh`). Compose drží infra (+ voliteľný monitoring). Celý stack v kontajneroch: `docker compose --profile app` / `./scripts/start-docker-app.sh`.

---

## Repos layout

| Path | Role |
|------|------|
| `web/` | Next 16 App Router, BFF, react-admin, Storybook, react-email zdroje |
| `src/` | `SpstKniznica.sln` — služby + `SpstKniznica.Common` / `.Caching` + `tests/` |
| `scripts/` | start/stop/status, backups, CI smoke, secrets/overlays gates |
| `deploy/` | Postgres init, observability (Prometheus/Grafana) |
| `load/` | k6 scenáre |
| `docker-compose.yml` | Infra; profile `app` = .NET + Next; profile `observability` |
| `.github/workflows/ci.yml` | CI gates |

---

## Services

| Service | Port | Responsibility |
|---------|------|----------------|
| GatewayService | 5200 | YARP, CORS, rate limit, `/health` · `/health/ready` · `/metrics` |
| BookService | 5203 | Knihy, exempláre, import/export, ISBN, dohľadanie existencie, inventúra |
| CategoryService | 5204 | Kategórie |
| MessagingService | 5205 | Kafka/Rabbit bridge, book↔category väzby |
| CacheService | 5206 | Redis/memory admin API: status, stats, orezaný výpis kľúčov, TTL inspect, invalidácia prefixov |
| AuthorService | 5207 | Autori (+ enrich) |
| BookingService | 5208 | Výpožičky, waitlist, favorites, policy, reporty, história, outbox → Email/Book |
| WorkersService | 5209 | Order queue + loan lifecycle (overdue / due-reminders) |
| AuthService | 5210 | Entra profil / session pre FE |
| AdminService | 5211 | Audit log store (InternalApi ingest), ops alerty, retencia auditu |
| EmailService | 5212 | SMTP / log-only; HTML šablóny výpožičiek, ops alertov a tiketov |
| RoleService | 5213 | Lokálne priradenia Reader/Librarian/Admin (union s Entra claims) |
| LogService | 5214 | Centrálne aplikačné logy (Serilog Warning+ ingest + admin query) |
| AnalyticsService | 5215 | Webová analytika, použitie katalógu a analýza stavu mikroslužieb |

Shared:

- `SpstKniznica.Common` — Entra, InternalApi, audit outbox, central logging, rate limiting, metrics, messaging HMAC, DB helpers  
- `SpstKniznica.Caching` — Redis/memory, single-flight fill, SCAN listing, prefix invalidácia  

Routing: `src/GatewayService/reverse-proxy.json` (mutácie katalógu Staff-gated).

---

## Frontend (Next.js)

- **Routes:** `(catalog)/` (books, authors, categories, bookings, desk, `/library`, `/library/calendar`, `/report-issue`, `/usage-rules`, `/privacy`, `/cookies`, `/accessibility`, `/contact`, `/en`), `/admin`, `/login`, status pages  
- **BFF:** `web/app/api/bff/[...path]` → gateway; allowlist; **blokuje** `api/internal`  
- **Auth cookie:** sealed `spst_sid` / `__Host-spst_sid` HttpOnly; BFF berie len cookie (žiadny browser `Authorization`). Staff cesty vyžadujú `isStaff`.  
- **AuthZ:** CASL + Entra role (Admin / Librarian)  
- **Admin:** react-admin + tool stránky (emails, cache, messaging, inventúra, reporty, história triedy, alerty, tikety, retencia, dohľadanie knihy)  
- **Pult `/bookings`:** história čitateľa (`/api/bookings/history`) a triedy (`/history/class`)  
- **Emails:** `web/emails/` → `npm run emails:build` → `src/EmailService/Templates/`  
- **Next cache:** verejné katalógové čítania idú cez `"use cache"` + `cacheLife("catalog")` (`stale: 30`, `revalidate: 15`, `expire: 300`) + `cacheTag` (`catalog`, `books`, `authors`, `categories`, `book-{id}`, …). Úspešná mutácia cez BFF aj Server Actions (rezervácia, pult, stav exemplára) volá `revalidateTag(..., { expire: 0 })`. Prehliadač stále drží krátky `Cache-Control` (15 s) na anonymných GET.
- **React 19.3 UI:** formuláre idú cez `useActionState` + `useFormStatus`, obľúbené a fronta cez `useOptimistic`, katalógové hľadanie cez `useDeferredValue` / `useTransition`, efekty cez `useEffectEvent`, skrytý filter dialóg cez `<Activity>`, obálka knihy cez `<ViewTransition>`.

---

## Data & messaging

| Concern | Fact |
|---------|------|
| SQLite | Default Development; `*.db` per service |
| PostgreSQL | Production `Database:Provider=PostgreSql`; DBs `spst_book`, `spst_booking`, `spst_author`, `spst_category`, `spst_email`, `spst_admin`, `spst_auth`, `spst_messaging`, `spst_roles`, `spst_logs`, `spst_analytics` |
| Redis | Cache, rate limits (prod), audit outbox list, Workers queue |
| Kafka / RabbitMQ | Topic/exchange `spst.library.events`; optional HMAC signing. Fronty: `spst.library.messaging`, `spst.library.book-copy-sync`, `spst.library.book-catalog-sync` + DLQ `*.dlq` cez `spst.library.dlx`. Admin: `GET /api/messaging/queues` · UI `/admin#/tools/messaging` |
| Integration outbox | Booking `OutboxMessages` + dispatcher → brokers. Staff: `GET /api/bookings/outbox` · UI `/admin#/tools/outbox` |
| Audit outbox | Redis preferred; file JSONL fallback → AdminService |
| Central logs | Serilog sink → buffered HTTP batch → LogService (`/api/internal/logs`) |
| Prod posture | Fail-closed Redis/Postgres/SslMode; `Metrics:RequireKey`; template-key for raw email |

SQLite-era EF migrácie na Npgsql: Guid/DateTimeOffset/bool store types cez `SqliteLegacyStoreTypes` + Guid TEXT converters.

---

## Auth & trust boundaries

```text
Public browser ──► Next (cookie) ──► BFF ──► Gateway (JWT / Dev handler)
Service ──► Service: X-Internal-Api-Key (Production: per-service IncomingKey; Development: SharedKey)
Staff mutations: Entra roles / Staff policy on gateway & services
```

- Development: `Entra:Enabled=false` → DevelopmentAuthHandler (nie v Production)  
- Metrics: `/metrics?format=prom`; v prod `X-Metrics-Key` / InternalApi key  

---

## Key flows

### Catalog read

FE → BFF (alebo direct gateway GET) → YARP → Book / Author / Category.  
Offset + cursor pagination; Redis cache na službách.  
`?search=` delí viacslovný dopyt na tokeny (AND); diakritika ide cez `fold()`.

### Inventúra

Staff → `POST /api/books/inventory/sessions` → scan `…/scan` → `…/close` vráti chýbajúce / poškodené / neznáme kódy.

### Reporty a história

Staff → `GET /api/bookings/reports/summary|monthly`.  
Čitateľ / staff → `GET /api/bookings/history`; učiteľ / staff → `GET /api/bookings/history/class` a `GET /api/bookings/reports/class`.  
Pokuty: `GET /api/bookings/fines/mine`, staff `GET /api/bookings/fines`, `POST …/fine/pay|waive`.  
In-app: `GET /api/bookings/notifications/mine`. Kalendár čitateľa: `GET /api/bookings/calendar/mine` (len vlastné otvorené lístky, aj pre staff; predĺženie a termín vyzdvihnutia). GDPR: `GET /api/bookings/privacy/export`, `POST /api/bookings/privacy/erase`. Štítky: `GET /api/books/labels`. Inventúrna správa: `GET /api/books/inventory/reports/summary`. Katalóg: `GET /api/books/reports` (duplicitné tituly, učebnicový fond). UI: `/library/calendar`.

### Retencia a alerty

Log/Admin/Email mažú staré riadky podľa `Retention:KeepDays`.  
Staff → `GET /api/admin/alerts` (down služby, failed e-maily, error logy, disk) vrátane prehľadu, prahov, hodinového/službového grafu a zoskupených incidentov.  
AdminService každú minútu (a hneď po Error/Fatal v LogService) porovná fingerprint alertov a pri novom alebo rozvinutom probléme pošle adminovi e-mail `ops-alert` s faktami a incidentmi bez Trace/exception (`Alerts:NotifyEmails`). Pády webu a admin UI hlási `POST /api/ops/client-errors` → `POST /api/internal/admin/client-errors` (interný kľúč).  
Používateľ môže vytvoriť tiket na `/report-issue` (`POST /api/ops/support-tickets` → `POST /api/internal/admin/tickets`); Admin uloží hlásenie a pošle e-mail `support-ticket` na `Alerts:NotifyEmails`. Staff: `GET/PATCH /api/admin/tickets`. Zápis ide cez EF parametre (žiadne skladané SQL). Polia sa ukladajú ako plain text, HTML entity a značky sa odstránia, cesta musí byť relatívna, e-mail HTML tokeny sa escapujú.  
Vlastná analytika webu: prehliadač posiela zobrazenia, vyhľadávania a detaily kníh na `POST /api/ops/analytics` → `POST /api/internal/analytics`. Ukladá sa cesta, dopyt a denný hash návštevníka; IP sa neukladá. Admin a `/api` sa nesledujú. Staff: `GET /api/analytics` (prehľad + stav služieb), `GET /api/analytics/web|application|usage|catalog`, `POST /api/analytics/purge`. Spätná kompatibilita: `GET /api/admin/analytics`.  
Admin UI: `/admin#/tools/alerts`, tikety `/tools/tickets`, analytika `/tools/analytics`, inventúra `/tools/inventory`, reporty `/tools/reports`, pokuty `/tools/fines`, štítky `/tools/labels`, purge `/tools/retention`.

### Checkout / return

Staff desk → `POST /api/bookings/{id}/checkout|return|renew|cancel`.  
Booking overí exemplár cez Book internal API; return môže promote-núť waitlist; e-mail šablóny `loan-borrowed` / `loan-returned`; eventy do outboxu.

### Waitlist

`POST /api/bookings/waitlist`; promote pri return alebo `…/waitlist/book/{id}/promote` → Reserved + `waitlist-promotion` e-mail.

### Due reminders

Workers (~300s) → `POST /api/internal/bookings/mark-overdue` + `expire-reservations` + `due-reminders` → Email `loan-due-reminder` + event. Nevyzdvihnuté rezervácie padnú po `PickupDays`.

### Email dispatch

Booking `HttpLoanNotificationSender` → `api/internal/emails/templates/*` (fail-open).  
EmailService: plain text + trusted HTML z `Templates/` (react-email). SMTP alebo log-only.

---

## HTTP resilience (retry / timeout / circuit breaker)

Služby **nepoužívajú priamo NuGet `Polly`** — outbound HTTP ide cez **`Microsoft.Extensions.Http.Resilience`** (Polly v8 pod kapotou) v `SpstKniznica.Common/Hosting/HttpResilienceExtensions.cs`:

| Extension | Použitie |
|-----------|----------|
| `AddSpstResilience()` | service-to-service (book↔author, booking→email, integrácie) |
| `AddSpstResilienceTight()` | krátke sondy (health, audit sink, admin downstream) |
| `AddSpstResilienceExternal()` | pomalé externé API (Open Library, WorldCat, workers) |

Na každom `AddHttpClient(…)` v `Program.cs` treba `.AddSpstResilience*()` — handler nastaví attempt/total timeout, retry a circuit breaker; `HttpClient.Timeout` je `Infinite`.

**YARP** nepoužíva `IHttpClientFactory`, takže gateway má vlastný forwarder: `GatewayService/Resilience/` + `AddSpstYarpForwarderResilience()` pred `AddReverseProxy()` (retry + timeout na proxované požiadavky).

Next BFF (`web/app/api/bff/…`) má fixný upstream timeout; žiadny automatický retry (mutácie by sa mohli zdvojovať).

---

## Observability

- Per-service `/health`; Gateway `/health/ready` (core: Book + Booking)  
- `/metrics` JSON alebo Prometheus text (`spst_*`)  
- `docker compose --profile observability up -d` → Grafana `:3001`, Prometheus `:9090`  
- Docs: [`deploy/observability/README.md`](../deploy/observability/README.md)

---

## CI

| Job | Gate |
|-----|------|
| hardening | Production overlays + secrets script |
| backend | .NET restore / build / test |
| frontend | typecheck, lint, vitest, production build + next start smoke |
| e2e | Playwright Next-only (verejné a právne stránky, BFF, ops, admin lookup shell) |
| stack-smoke | Author + Category + Book + Booking + Auth + Gateway + Redis + Postgres |
| gateway-api-smoke / load-smoke | `workflow_dispatch` |

---

## Ops scripts (index)

| Script | Use |
|--------|-----|
| `./scripts/start-all.sh` | Infra + .NET + Next na hoste (`--detach`, `--observability`, `--loadtest`) |
| `./scripts/start-docker-app.sh` | Voliteľný celý stack v Dockri (`compose --profile app`) |
| `./scripts/start-docker-test.sh` | Docker test mode: SQLite + DevAuth (`compose.test.yml`) |
| `./scripts/status.py` | Health snapshot |
| `./scripts/backup.py` / `backup-sqlite.py` / `pg-backup.py` | Backups |
| `./scripts/install-daily-backup.py` | Denný backup job (launchd/cron) |
| `./scripts/sqlite-to-postgres.py` | ETL |
| `./scripts/check-production-*.py` | Prod gates |

---

## XSS / CSP

Defense in depth (browser + API):

| Layer | Mechanism |
|-------|-----------|
| React | Default text escaping; no `innerHTML` |
| API | `HtmlSafety.IsPlainText` / `IsSafeHttpUrl` on catalog fields; CoverUrl is `IsSafeCoverUrl` (https + pinned hosts) |
| FE URLs | `isSafeHttpUrl`, `isAllowedCoverUrl`, `safeNextPath`, cover resolver |
| JSON-LD | `serializeJsonLd` escapes `<>&` before `dangerouslySetInnerHTML` |
| Email | Template tokens `HtmlEncode`; client `BodyHtml` off in Production |
| CSP | Middleware: `script-src-attr 'none'` + lockdown (`object-src blob:` for email preview, `frame-ancestors`, …). `script-src` keeps `'unsafe-inline'` so **Cache Components** stay enabled (nonce CSP is incompatible with PPR shells). `img-src` is pinned to cover / auth / Turnstile hosts. |
| SRI | `experimental.sri` sha256 on bundled scripts |

Perf note: do **not** put `await connection()` in root `layout.tsx` — it forces every page dynamic and feels like “slow loading”. Data fetches belong in Suspense boundaries (`LandingContent`, footer tips, catalog pages).

---

## Invariants (do not break casually)

1. **BFF never proxies `api/internal`.**  
2. **Loan lifecycle must not fail on email/SMTP** (notifications are fail-open).  
3. **Production:** Postgres + Redis require + metrics key + email template key for raw send.  
4. **DB-per-service** — žiadny shared schema medzi Book a Booking.  
5. **react-email HTML** sa commituje do `EmailService/Templates/` po `npm run emails:build`.  
6. **CSP `script-src 'unsafe-inline'` stays until Cache Components can carry nonces or per-page hashes** — policy is set in `web/proxy.ts`. Do not loosen it further without a security review.
