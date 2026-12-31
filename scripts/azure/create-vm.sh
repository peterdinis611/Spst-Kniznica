#!/usr/bin/env bash
# Create an Azure Linux VM + NSG for SPST Knižnica.
# Does not deploy the app. After the VM is up, follow deploy/azure/README.md.
#
# Required:
#   AZURE_SSH_SOURCE_CIDR   e.g. 203.0.113.10/32
# Optional:
#   AZURE_RESOURCE_GROUP    default spst-kniznica
#   AZURE_LOCATION          default westeurope
#   AZURE_VM_NAME           default spst-kniznica
#   AZURE_VM_SIZE           default Standard_D4s_v5
#   AZURE_DNS_LABEL         default spst-kniznica
#   AZURE_ADMIN_USER        default azureuser
set -euo pipefail

if ! command -v az >/dev/null 2>&1; then
  echo "Azure CLI (az) nie je nainštalované." >&2
  exit 1
fi

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '2,15p' "$0"
  exit 0
fi

if ! az account show >/dev/null 2>&1; then
  echo "Najprv: az login" >&2
  exit 1
fi

SSH_CIDR="${AZURE_SSH_SOURCE_CIDR:-}"
if [[ -z "$SSH_CIDR" ]]; then
  echo "Nastav AZURE_SSH_SOURCE_CIDR na svoju verejnú IP, napr. 203.0.113.10/32" >&2
  exit 1
fi

RG="${AZURE_RESOURCE_GROUP:-spst-kniznica}"
LOCATION="${AZURE_LOCATION:-westeurope}"
VM_NAME="${AZURE_VM_NAME:-spst-kniznica}"
VM_SIZE="${AZURE_VM_SIZE:-Standard_D4s_v5}"
DNS_LABEL="${AZURE_DNS_LABEL:-spst-kniznica}"
ADMIN_USER="${AZURE_ADMIN_USER:-azureuser}"
NSG_NAME="${VM_NAME}-nsg"
IP_NAME="${VM_NAME}-ip"

echo "==> Resource group $RG ($LOCATION)"
az group create --name "$RG" --location "$LOCATION" --output none

echo "==> NSG: SSH z $SSH_CIDR, verejne len 80/443"
az network nsg create --resource-group "$RG" --name "$NSG_NAME" --location "$LOCATION" --output none
az network nsg rule create \
  --resource-group "$RG" --nsg-name "$NSG_NAME" --name AllowSsh \
  --priority 1000 --access Allow --protocol Tcp --direction Inbound \
  --source-address-prefixes "$SSH_CIDR" --destination-port-ranges 22 --output none
az network nsg rule create \
  --resource-group "$RG" --nsg-name "$NSG_NAME" --name AllowHttp \
  --priority 1010 --access Allow --protocol Tcp --direction Inbound \
  --source-address-prefixes Internet --destination-port-ranges 80 --output none
az network nsg rule create \
  --resource-group "$RG" --nsg-name "$NSG_NAME" --name AllowHttps \
  --priority 1020 --access Allow --protocol Tcp --direction Inbound \
  --source-address-prefixes Internet --destination-port-ranges 443 --output none

echo "==> VM $VM_NAME ($VM_SIZE)"
az vm create \
  --resource-group "$RG" \
  --name "$VM_NAME" \
  --image Ubuntu2404 \
  --size "$VM_SIZE" \
  --admin-username "$ADMIN_USER" \
  --generate-ssh-keys \
  --nsg "$NSG_NAME" \
  --public-ip-sku Standard \
  --public-ip-address-dns-name "$DNS_LABEL" \
  --output json

PUBLIC_IP="$(az vm show -d --resource-group "$RG" --name "$VM_NAME" --query publicIps -o tsv)"
FQDN="$(az vm show -d --resource-group "$RG" --name "$VM_NAME" --query fqdns -o tsv)"

echo
echo "VM beží."
echo "  SSH:     ssh ${ADMIN_USER}@${PUBLIC_IP}"
echo "  DNS:     ${FQDN:-doplň A záznam na $PUBLIC_IP}"
echo "  SITE_URL https://${FQDN:-tvoja-domena}"
echo "Ďalej: deploy/azure/README.md"
