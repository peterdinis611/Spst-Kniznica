# Deploy — Azure Linux VM

Prvý Azure cieľ je **jedna Ubuntu VM**. Model ostáva rovnaký ako školský VPS: Caddy → Next `:3000`, gateway a služby na `127.0.0.1`. Docker na VM drží Postgres, Redis, Kafka a RabbitMQ.

Container Apps / AKS zatiaľ nie. V kontajneroch by gateway videl Next z Docker siete, a Production `KnownProxies` dnes berie len konkrétne IP, nie CIDR.

```text
Internet ──► Azure NSG 80/443 ──► Caddy ──► Next :3000
                                              │
                                              └──► Gateway :5200 ──► služby (loopback)
Docker na VM: Postgres · Redis · Kafka · RabbitMQ
```

## 0. Čo potrebuješ

- Azure subscription a `az login`
- Verejné DNS meno (Azure DNS label `*.cloudapp.azure.com` alebo školská doména)
- Entra app registration: redirect `https://<host>/login`
- Turnstile site/secret
- SMTP s TLS
- SSH kľúč a tvoja verejná IP pre NSG

Placeholdery Entra v gite (`00000000-…aaaa` / `…bbbb`) na Azure nefungujú.

## 1. VM a sieť

Z vývojárskeho stroja:

```bash
export AZURE_SSH_SOURCE_CIDR="$(curl -fsS https://ifconfig.me)/32"
./scripts/azure/create-vm.sh
```

Skript vytvorí resource group, NSG (SSH len z tvojej IP, verejne 80/443) a Ubuntu 24.04 VM `Standard_D4s_v5`. Appku nenasadzuje.

Voliteľné premenné: `AZURE_RESOURCE_GROUP`, `AZURE_LOCATION`, `AZURE_VM_NAME`, `AZURE_VM_SIZE`, `AZURE_DNS_LABEL`.

Ak nechceš Azure DNS label, nastav A záznam školskej domény na public IP VM.

## 2. Balíky na VM

```bash
ssh azureuser@<public-ip>
sudo mkdir -p /opt/spst-kniznica
# skopíruj repo, napr. git clone alebo rsync
sudo bash /opt/spst-kniznica/scripts/azure/bootstrap-vm.sh
sudo chown -R spst:spst /opt/spst-kniznica
```

Bootstrap nainštaluje Docker, .NET 10, Node 22 a Caddy. Vytvorí usera `spst` a `/etc/spst`.

## 3. Secrets a env

Na VM:

```bash
cd /opt/spst-kniznica
./scripts/gen-production-secrets.py
sudo cp deploy/azure/env.azure.example /etc/spst/kniznica.env
sudo chown root:spst /etc/spst/kniznica.env
sudo chmod 640 /etc/spst/kniznica.env
sudoedit /etc/spst/kniznica.env
```

Doplň `SITE_URL` (`https://…`), Entra, Turnstile, SMTP a vygenerované secrets.  
`SPST_DEPLOY_TARGET=azure-vm` už v šablóne je.

Docker Postgres na VM: `Database__Postgres__SslMode=Prefer`.  
Azure Database for PostgreSQL: host `….postgres.database.azure.com` a `SslMode=Require`.

## 4. Gate, Caddy, štart

```bash
sudo -u spst ./scripts/check-deploy-ready.py --target azure-vm /etc/spst/kniznica.env
./scripts/check-production-overlays.py

docker compose up -d postgres redis rabbitmq kafka

sudo python3 scripts/azure/render-caddy.py /etc/spst/kniznica.env /etc/caddy/Caddyfile
sudo systemctl reload caddy

sudo cp deploy/systemd/spst-kniznica.service /etc/systemd/system/
sudo cp deploy/systemd/spst-kniznica-backup.service /etc/systemd/system/
sudo cp deploy/systemd/spst-kniznica-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now spst-kniznica.service
sudo systemctl enable --now spst-kniznica-backup.timer
```

Ručný štart namiesto systemd:

```bash
sudo -u spst SPST_ENV_FILE=/etc/spst/kniznica.env ./scripts/run-production.sh --detach
```

## 5. Entra

V app registration pridaj:

- Redirect URI: `https://<SITE_HOST>/login`
- Front-channel / SPA podľa existujúceho MSAL nastavenia školy

`NEXT_PUBLIC_AZURE_*` musia sedieť s `Entra__*`.

## 6. Go-live

- [ ] `check-deploy-ready.py --target azure-vm` OK
- [ ] NSG: 80/443 verejne, SSH len z admin IP
- [ ] `https://<host>` otvorí katalóg
- [ ] Entra login a `/admin` so staff session
- [ ] Gateway ostáva na `127.0.0.1:5200` (z internetu nedostupný)
- [ ] `curl -fsS http://127.0.0.1:5200/health/ready`
- [ ] denný backup timer

## Súbory

| Path | Účel |
|------|------|
| `deploy/azure/env.azure.example` | Production env pre Azure VM |
| `deploy/azure/Caddyfile` | Vzor TLS proxy |
| `scripts/azure/create-vm.sh` | VM + NSG |
| `scripts/azure/bootstrap-vm.sh` | Docker, .NET, Node, Caddy |
| `scripts/azure/render-caddy.py` | Caddyfile zo `SITE_URL` |

Školský VPS postup ostáva v [`../README.md`](../README.md).
