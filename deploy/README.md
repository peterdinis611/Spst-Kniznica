# Deploy — školský VPS (Caddy + loopback stack)

Odporúčaný model: **jeden Linux VPS**, Docker Compose pre infra, .NET + Next na hoste, **Caddy** na TLS.  
Verejne ide len Caddy → Next `:3000`; Gateway a mikroslužby počúvajú `127.0.0.1`.

```text
Internet ──► Caddy :443 ──► Next :3000 (BFF)
                              │
                              └──► Gateway :5200 ──► Book/Booking/… (loopback)
Docker: Postgres · Redis · Kafka · RabbitMQ
```

## 1. Príprava secrets

```bash
./scripts/gen-production-secrets.py
# skopíruj hodnoty do env súboru
cp deploy/env.production.example /etc/spst/kniznica.env   # ako root
chmod 600 /etc/spst/kniznica.env
# doplň: SITE_URL (https://…), Entra, SMTP, heslá z generátora
```

Entra: redirect URI `https://tvoja-domena/login`, API audience/scope podľa app registration.

## 2. Gate pred štartom

```bash
./scripts/check-deploy-ready.py /etc/spst/kniznica.env
./scripts/check-production-overlays.py
```

Musí prejsť: unikátny `InternalApi__IncomingKey_*` pre každú službu, `https://` SITE_URL, `Database__Provider=PostgreSql`, e-mail HTML šablóny.

## 3. Infra

```bash
# v kniznica.env už máš POSTGRES_* / RABBITMQ_*
docker compose up -d postgres redis rabbitmq kafka
# voliteľne monitoring:
docker compose --profile observability up -d
```

Postgres DB vytvorí `deploy/postgres/init-databases.sql`.  
Schému doplní EF Migrate pri štarte služieb.  
Dáta zo SQLite: `./scripts/sqlite-to-postgres.py` (pozri `deploy/postgres/README.md`).

## 4. Aplikácia

```bash
export SPST_ENV_FILE=/etc/spst/kniznica.env
./scripts/run-production.sh --detach
# ekvivalent: ./scripts/start-all.sh --production --detach
```

Čo urobí `--production`:

- `check-deploy-ready.py`
- `dotnet build -c Release`
- všetky .NET služby + Gateway
- `npm run build` + `npm run start` (nie `dev`)
- bez Storybook

Stop: `./scripts/stop-all.sh`

## 5. Caddy (TLS)

```bash
# uprav host v deploy/caddy/Caddyfile
sudo cp deploy/caddy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

DNS A/AAAA → VPS. Caddy vystaví certifikát automaticky.

## 6. systemd (auto-start + denný backup)

```bash
# kód v /opt/spst-kniznica, user spst
sudo cp deploy/systemd/spst-kniznica.service /etc/systemd/system/
sudo cp deploy/systemd/spst-kniznica-backup.service /etc/systemd/system/
sudo cp deploy/systemd/spst-kniznica-backup.timer /etc/systemd/system/
sudo cp deploy/systemd/spst-kniznica-watchdog.service /etc/systemd/system/
sudo cp deploy/systemd/spst-kniznica-watchdog.timer /etc/systemd/system/
# uprav paths v unit súboroch ak treba
sudo systemctl daemon-reload
sudo systemctl enable --now spst-kniznica.service
sudo systemctl enable --now spst-kniznica-backup.timer
sudo systemctl enable --now spst-kniznica-watchdog.timer
```

Timer backup beží denne o 20:00 a volá `./scripts/backup.py` (Postgres podľa `Database__Provider`).  
Log backup: `journalctl -u spst-kniznica-backup.service`. Lokálne namiesto timeru: `./scripts/install-daily-backup.py`.

**Watchdog** (`spst-kniznica-watchdog.timer`, každé ~2 min) spúšťa `./scripts/restart-unhealthy.py`: reštartuje služby s nezdravým `/health`, po opakovanom zlyhaní pošle adminovi ops-alert e-mail (`Alerts__NotifyEmails`, cooldown `Alerts__WatchdogNotifyCooldownMinutes`, predvolene 15 min).  
Návštevníci vidia banner cez Next `/api/ops/stack-status` (liveness + `/health/ready`).  
Log: `journalctl -u spst-kniznica-watchdog.service`. Lokálne jednorazovo: `./scripts/restart-unhealthy.py`. Manuálne vybrané služby: `./scripts/restart-services.py gateway book` (linky v watchdog e-maili).

## 7. Go-live checklist

- [ ] `check-deploy-ready.py` OK + `check-production-overlays.py` OK  
- [ ] Firewall: len 80/443 verejne; `:3000`, `:5200` a mikroslužby na `127.0.0.1`
- [ ] `TRUST_PROXY_HEADERS=true` (Next dôveruje forwarded IP len za Caddy)  
- [ ] `Entra__Enabled=true`, silné secrets, `SPST_SESSION_SECRET`, Redis, Postgres SSL  
- [ ] Turnstile (`TURNSTILE_*` + `Turnstile__*` + `NEXT_PUBLIC_TURNSTILE_SITE_KEY`)  
- [ ] `NEXT_PUBLIC_CATALOG_DIRECT=0`, `GATEWAY_URL=http://127.0.0.1:5200`  
- [ ] `https://domena` otvára katalóg  
- [ ] Entra login (staff) + `/admin` vyžaduje staff session  
- [ ] Checkout/return pošle e-mail (SMTP) alebo log-only zámerne  
- [ ] `curl -fsS https://domena/api/bff/...` (nie priamy gateway z internetu)  
- [ ] Gateway ready: `curl -fsS http://127.0.0.1:5200/health/ready`  
- [ ] Denný backup: `spst-kniznica-backup.timer` (šifrované `.dump.enc`, `SPST_BACKUP_KEY`)  
- [ ] Watchdog: `spst-kniznica-watchdog.timer` + `Alerts__NotifyEmails` pre e-mail pri neúspešnom reštarte  
- [ ] `Smtp__UseSsl=true`, `Alerts__NotifyEmails` na povolenej doméne  
- [ ] Metrics za kľúčom (`X-Metrics-Key`)

## Súbory

| Path | Účel |
|------|------|
| `deploy/env.production.example` | Template secrets/URL |
| `deploy/caddy/Caddyfile` | TLS reverse proxy |
| `deploy/systemd/spst-kniznica.service` | Boot unit |
| `deploy/systemd/spst-kniznica-backup.timer` | Denný DB backup o 20:00 |
| `deploy/systemd/spst-kniznica-watchdog.timer` | Periodický health check + reštart + admin alert |
| `scripts/gen-production-secrets.py` | openssl secrets |
| `scripts/check-deploy-ready.py` | Hard gate |
| `scripts/run-production.sh` | Production start |

## Voliteľne: compose profile `app`

Lokálne (a na jednom stroji) vieš spustiť aj .NET + Next v kontajneroch. Školský VPS model vyššie ostáva host-run + Caddy.

```bash
./scripts/start-docker-app.sh
# ekvivalent: docker compose --profile app up -d --build
./scripts/start-docker-test.sh   # SQLite + DevAuth v kontajneroch
```

Kontajnery počúvajú na rovnakých portoch ako host stack (`127.0.0.1:3000`, `:5200`, …) a medzi sebou používajú Docker DNS (`http://book:5203`, Kafka `kafka:29092`). Profile `app` vynúti PostgreSQL. Image build: `deploy/docker/dotnet.Dockerfile`, `deploy/docker/web.Dockerfile`.

## Azure

Prvý Azure cieľ je Linux VM s rovnakým loopback modelom. Postup: [`azure/README.md`](azure/README.md).

## Čo ešte nie je

- Multi-node / Kubernetes  
- Managed PaaS one-click (Container Apps, App Service)  
- Observability scrape pre kontajnerové služby (Prometheus stále cieli `host.docker.internal`)
