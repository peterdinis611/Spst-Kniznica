# PostgreSQL (database per service)

## Lokálne

```bash
docker compose up -d postgres
# Init script vytvorí: spst_book, spst_booking, spst_author, spst_category,
# spst_email, spst_admin, spst_auth, spst_messaging, spst_roles, spst_logs,
# spst_analytics
```

V root `.env`:

```bash
Database__Provider=PostgreSql
Database__Postgres__Host=127.0.0.1
Database__Postgres__Port=5432
Database__Postgres__Username=spst
Database__Postgres__Password=spst
# Database name ostáva v appsettings každej služby (spst_booking, …)
```

Potom `./scripts/start-all.sh` — EF `Migrate` vytvorí schému (existujúce migrácie používajú TEXT typy, PG ich akceptuje).

Späť na SQLite: `Database__Provider=Sqlite` alebo vyhoď riadok.

## Záloha

```bash
# vyžaduje POSTGRES_PASSWORD a SPST_BACKUP_KEY (≥32); výstup sú .dump.enc
./scripts/pg-backup.py
./scripts/backup.py                  # denný runner: Postgres keď Database__Provider=PostgreSql
./scripts/install-daily-backup.py    # launchd/cron denne 20:00
./scripts/pg-restore.py .backups/pg-YYYYMMDD-HHMMSS
```

## Migrácia dát zo SQLite

```bash
./scripts/stop-all.sh
docker compose up -d postgres
# vytvor schému: krátky štart s Database__Provider=PostgreSql, alebo EF Migrate
./scripts/sqlite-to-postgres.py   # vyžaduje pgloader (brew) alebo Docker
# .env → Database__Provider=PostgreSql
./scripts/start-all.sh
```

`pgloader` skopíruje riadky do existujúcich DB (`spst_book`, …). Ak cieľová tabuľka ešte neexistuje, nechaj najprv bežať služby raz (Migrate), potom ETL.

## Produkcia

- Managed Postgres alebo vlastný server
- Silné heslo, TLS: `Database__Postgres__SslMode=Require` (overlay default)
- `Database__Provider=PostgreSql`
- Denný backup: `spst-kniznica-backup.timer` (`./scripts/backup.py`) + PITR podľa hostingu
- Jedna DB na službu — žiadne cross-service JOIN-y
- Pred deploy: `./scripts/check-production-secrets.py` + `./scripts/check-production-overlays.py`
