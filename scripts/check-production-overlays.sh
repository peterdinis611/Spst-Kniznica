#!/usr/bin/env bash
# Static gate: Production appsettings must fail-closed on secrets/metrics/signing.
# Does not need live secrets — catches overlay regressions in PR CI.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FAILED=0

warn() { echo "  ✗ $*" >&2; FAILED=1; }
ok() { echo "  ✓ $*"; }

echo "==> Production overlay hardening (static)"

shopt -s nullglob
files=("$ROOT"/src/*/appsettings.Production.json)
if [[ ${#files[@]} -eq 0 ]]; then
  warn "No appsettings.Production.json found"
  exit 1
fi

for f in "${files[@]}"; do
  name="$(basename "$(dirname "$f")")"
  if grep -q '"AllowInsecureDefaultKey"[[:space:]]*:[[:space:]]*true' "$f"; then
    warn "$name: AllowInsecureDefaultKey=true in Production overlay"
  fi
  if grep -q '"RequireSigning"[[:space:]]*:[[:space:]]*false' "$f"; then
    warn "$name: RequireSigning=false in Production overlay"
  fi
  if ! python3 - "$f" "$name" <<'PY'
import json, sys
path, name = sys.argv[1], sys.argv[2]
with open(path, encoding="utf-8") as fh:
    data = json.load(fh)
ok = True
for bus in ("Kafka", "RabbitMq"):
    block = data.get(bus)
    if isinstance(block, dict) and block.get("RequireSigning") is not True:
        print(
            f"{name}: {bus}:RequireSigning must be true in Production overlay",
            file=sys.stderr,
        )
        ok = False
sys.exit(0 if ok else 1)
PY
  then
    warn "$name: Kafka/RabbitMq RequireSigning must be true in Production overlay"
  fi
  if grep -q '"AllowMemoryFallback"[[:space:]]*:[[:space:]]*true' "$f"; then
    warn "$name: AllowMemoryFallback=true in Production overlay"
  fi
  if ! grep -q '"RequirePerServiceKeys"[[:space:]]*:[[:space:]]*true' "$f"; then
    warn "$name: InternalApi:RequirePerServiceKeys is not true"
  else
    ok "$name InternalApi:RequirePerServiceKeys"
  fi
  if ! grep -q '"RequireKey"[[:space:]]*:[[:space:]]*true' "$f"; then
    # Gateway / Workers always map metrics; require key on every Production overlay we ship.
    warn "$name: Metrics:RequireKey is not true"
  else
    ok "$name Metrics:RequireKey"
  fi

  # Public edge = Caddy only; every service (incl. Gateway) must bind loopback in Production.
  if grep -q '"BindLoopbackOnly"[[:space:]]*:[[:space:]]*false' "$f"; then
    warn "$name: Network:BindLoopbackOnly=false (must be true for public internet)"
  elif grep -q '"0\.0\.0\.0"' "$f"; then
    warn "$name: ListenUrl binds 0.0.0.0 (use 127.0.0.1)"
  elif grep -q '"BindLoopbackOnly"[[:space:]]*:[[:space:]]*true' "$f"; then
    ok "$name Network:BindLoopbackOnly"
  else
    warn "$name: missing Network:BindLoopbackOnly=true in Production overlay"
  fi
  if [[ "$name" == "EmailService" ]] && ! grep -q '"UseSsl"[[:space:]]*:[[:space:]]*true' "$f"; then
    warn "EmailService: Smtp:UseSsl is not true in Production overlay"
  fi
done

echo
if [[ "$FAILED" -ne 0 ]]; then
  echo "Production overlays failed hardening checks." >&2
  exit 1
fi
echo "Production overlays: OK"
