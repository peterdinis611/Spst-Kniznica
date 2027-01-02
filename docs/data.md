# Dáta, seed a demo fond

Mapa úložísk: [`architecture.md`](./architecture.md). Lokálny štart: [`local.md`](./local.md).

## Databáza na službu

Development default: jeden SQLite súbor na službu, napr. `src/BookService/books.db`.  
Production: `Database:Provider=PostgreSql` a DB `spst_book`, `spst_booking`, `spst_author`, `spst_category`, `spst_email`, `spst_admin`, `spst_auth`, `spst_messaging`, `spst_roles`, `spst_logs`, `spst_analytics`.

Book a Booking nezdieľajú schému. Booking overuje exemplár cez interné Book API.

EF migrácie bežia pri štarte (`MigrateSpstDatabaseAsync`). SQLite-era Guid/DateTimeOffset/bool na Npgsql rieši `SqliteLegacyStoreTypes`. ETL zo SQLite: `./scripts/sqlite-to-postgres.py` — [`deploy/postgres/README.md`](../deploy/postgres/README.md).

## Fixný seed

Pri štarte `AuthorSeed` / `CategorySeed` / `BookSeed` / `BookingSeed` doplnia **chýbajúce** GUID. Existujúce riadky sa neprepíšu.

Približne: ~12 kategórií, ~39 autorov, ~54 kníh (+ exempláre). Katalóg GUID: `SpstKniznica.Common.Seed.LibrarySeedIds`.

## Bogus demo fond

Po fixnom seede môžu Author / Category / Book / Booking doplniť syntetické riadky cez **Bogus** v `SpstKniznica.Common` (`LibraryBogusFactory`, `*BogusExpand`).

```env
DemoData__Enabled=true
DemoData__BogusSeed=20260101
DemoData__ExtraAuthors=120
DemoData__ExtraCategories=40
DemoData__ExtraBooks=800
DemoData__ExtraBookings=300
```

`Extra*` je **cieľový celkový** počet riadkov (seed + Bogus), strop 10 000. `BogusSeed` drží reprodukovateľný výstup. GUID demo riadkov sú UUID v5 (`DemoDataGuids`).

Poradie štartu: author → category → book → booking (booking berie `BookId` z kníh alebo zo seed katalógu).

**Production:** `DemoData__Enabled` musí ostať vypnuté. `check-deploy-ready.py` to kontroluje.

Bogus na Author služby nevolá messaging — mená na knihách sú z factory, `AuthorId` / `CategoryId` sa berú z existujúceho fondu.

## Veľký katalóg (`expand-library-data.py`)

`start-test.sh` pri existujúcich SQLite súboroch spúšťa `scripts/expand-library-data.py` (cieľ: 15 000 kníh, 1500 autorov, 1500 kategórií, 5000 ľudí, 6000 výpožičiek). To je iný mechanizmus ako Bogus: Python, UUID v5 s prefixom `spst-expand-`. Skript je idempotentný.

`--fresh` / `wipe-test-data.sh` zmaže SQLite + JSONL + Redis a nechá služby seednúť od nuly (potom znova expand, ak súbor ostane v behu štartu).

Import reálneho fondu: `scripts/import-knihy-csv.py` (personál, CSV / XML / XLSX cez admin).

## Redis, brokery, outbox

| Úložisko | Úloha |
| --- | --- |
| Redis | Cache, rate limity (prod), audit outbox list, fronta Workers |
| Kafka / RabbitMQ | Topic/exchange `spst.library.events`; voliteľný HMAC |
| Booking `OutboxMessages` | Dispatcher na brokery; staff `GET /api/bookings/outbox` |
| Audit outbox | Redis, file JSONL ako fallback → AdminService |
| Centrálne logy | Serilog → HTTP batch → LogService |

Production fail-closed: Redis/Postgres/SslMode. Memory fallback (`RateLimiting__AllowMemoryFallback`, `Cache__AllowMemoryFallback`) je len single-host; v Production overlay je `AllowMemoryFallback: false`.

## Zálohy

- `./scripts/backup.py` — SQLite alebo Postgres podľa providera
- `./scripts/backup-sqlite.py` / `restore-sqlite.py`
- `./scripts/pg-backup.py` — šifrovaný dump (`SPST_BACKUP_KEY`)
- `./scripts/install-daily-backup.py` — denný job, retencia 14 dní

Obnova: najprv `stop-all.sh`. Detaily prevádzky: [`ops.md`](./ops.md).
