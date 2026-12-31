#!/usr/bin/env bash
# Install host packages for SPST Knižnica on an Ubuntu 24.04 Azure VM.
# Run as root on the VM after the repo is copied to /opt/spst-kniznica.
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Spusti ako root: sudo $0" >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
APP_ROOT="${SPST_APP_ROOT:-/opt/spst-kniznica}"
APP_USER="${SPST_APP_USER:-spst}"

echo "==> Základné balíky"
apt-get update
apt-get install -y --no-install-recommends \
  ca-certificates curl gnupg git python3 python3-venv \
  apt-transport-https lsb-release unzip jq

echo "==> Docker"
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
    | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  . /etc/os-release
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
fi
systemctl enable --now docker

echo "==> .NET 10 SDK"
if ! command -v dotnet >/dev/null 2>&1; then
  curl -fsSL https://dot.net/v1/dotnet-install.sh -o /tmp/dotnet-install.sh
  bash /tmp/dotnet-install.sh --channel 10.0 --install-dir /usr/share/dotnet
  ln -sfn /usr/share/dotnet/dotnet /usr/bin/dotnet
fi

echo "==> Node.js 22"
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/v//;s/\..*//')" -lt 22 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

echo "==> Caddy"
if ! command -v caddy >/dev/null 2>&1; then
  apt-get install -y debian-keyring debian-archive-keyring
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key \
    | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt \
    > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update
  apt-get install -y caddy
fi

if ! id -u "$APP_USER" >/dev/null 2>&1; then
  useradd --system --create-home --shell /bin/bash "$APP_USER"
fi
usermod -aG docker "$APP_USER"

install -d -o "$APP_USER" -g "$APP_USER" -m 0755 "$APP_ROOT"
install -d -o root -g "$APP_USER" -m 0750 /etc/spst
install -d -o caddy -g caddy -m 0755 /var/log/caddy

echo
echo "Hotovo. Ďalej:"
echo "  1. Skopíruj kód do $APP_ROOT a chown $APP_USER:$APP_USER"
echo "  2. cp deploy/azure/env.azure.example /etc/spst/kniznica.env && chown root:spst /etc/spst/kniznica.env && chmod 640 /etc/spst/kniznica.env"
echo "  3. Doplň SITE_URL, Entra, Turnstile, SMTP a secrets"
echo "  4. python3 $APP_ROOT/scripts/azure/render-caddy.py /etc/spst/kniznica.env /etc/caddy/Caddyfile"
echo "  5. systemctl reload caddy"
echo "  6. sudo -u $APP_USER SPST_ENV_FILE=/etc/spst/kniznica.env $APP_ROOT/scripts/run-production.sh --detach"
