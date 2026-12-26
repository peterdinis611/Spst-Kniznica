#!/usr/bin/env python3
"""Fail closed if Production-ish env still has placeholder secrets.

Usage: ./scripts/check-production-secrets.py
Honours env already exported or loaded from repo .env
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import INTERNAL_SERVICES, Gate, incoming_key_for, load_default_env

DEFAULT_KEY = "spst-dev-internal-key-change-me"


def check_signing(gate: Gate, env_name: str, secret_var: str, require_var: str) -> None:
    value = os.environ.get(secret_var, "")
    required = os.environ.get(require_var, "true")
    if env_name == "Production" and required != "false":
        if not value or len(value) < 32:
            gate.warn(f"{secret_var} chýba alebo je krátky (min. 32 znakov pri RequireSigning)")
        else:
            gate.ok(f"{secret_var} nastavený")
    else:
        gate.ok(f"{secret_var} (skip — non-Production / RequireSigning off)")


def main() -> int:
    load_default_env()
    force = os.environ.get("SPST_FORCE_ENVIRONMENT", "")
    if force:
        os.environ["ASPNETCORE_ENVIRONMENT"] = force
        os.environ["DOTNET_ENVIRONMENT"] = force

    gate = Gate()
    print("==> Production secrets / hardening check")
    print()

    env_name = os.environ.get("ASPNETCORE_ENVIRONMENT") or "Production"
    if env_name in {"Development", "LoadTest"}:
        print(f"  · ASPNETCORE_ENVIRONMENT={env_name} (soft mode — warnings only for placeholders)")
    else:
        print(f"  · ASPNETCORE_ENVIRONMENT={env_name} (hard mode)")

    if env_name == "Production":
        seen: set[str] = set()
        missing = False
        for service in INTERNAL_SERVICES:
            key = incoming_key_for(service)
            if not key or key == DEFAULT_KEY:
                gate.warn(f"InternalApi__IncomingKey_{service} chýba alebo je placeholder")
                missing = True
            elif len(key) < 32:
                gate.warn(f"InternalApi__IncomingKey_{service} má menej ako 32 znakov")
                missing = True
            elif key in seen:
                gate.warn(f"InternalApi__IncomingKey_{service} nie je unikátny")
                missing = True
            else:
                seen.add(key)
        if not missing:
            gate.ok("InternalApi per-service IncomingKey nastavené")
    else:
        key = os.environ.get("InternalApi__SharedKey", "")
        if not key or key == DEFAULT_KEY:
            gate.warn("InternalApi__SharedKey chýba alebo je placeholder")
        elif len(key) < 32:
            gate.warn("InternalApi__SharedKey má menej ako 32 znakov")
        else:
            gate.ok("InternalApi__SharedKey nastavený")

    allow_insecure = os.environ.get("InternalApi__AllowInsecureDefaultKey", "false")
    if allow_insecure == "true" and env_name == "Production":
        gate.warn("InternalApi__AllowInsecureDefaultKey=true v Production")
    else:
        gate.ok("AllowInsecureDefaultKey nie je zapnutý pre Production")

    entra = os.environ.get("Entra__Enabled", "false")
    if entra != "true" and env_name == "Production":
        gate.warn("Entra__Enabled nie je true (Production by mal používať Entra)")
    else:
        gate.ok(f"Entra__Enabled={entra}")

    if env_name == "Production":
        turnstile_on = (
            os.environ.get("TURNSTILE_ENABLED", "") in {"true", "1"}
            or os.environ.get("Turnstile__Enabled", "") == "true"
        )
        secret = os.environ.get("TURNSTILE_SECRET_KEY") or os.environ.get("Turnstile__SecretKey", "")
        site_key = os.environ.get("NEXT_PUBLIC_TURNSTILE_SITE_KEY") or os.environ.get("Turnstile__SiteKey", "")
        if not turnstile_on:
            gate.warn("Turnstile nie je zapnutý (TURNSTILE_ENABLED / Turnstile__Enabled)")
        elif not secret or not site_key:
            gate.warn("Turnstile je zapnutý, ale chýba site/secret key")
        else:
            gate.ok("Turnstile zapnutý")

        smtp_enabled = os.environ.get("Smtp__Enabled", "false")
        smtp_ssl = os.environ.get("Smtp__UseSsl", "false")
        if smtp_enabled == "true" and smtp_ssl != "true":
            gate.warn("Smtp__UseSsl musí byť true pri zapnutom SMTP")
        elif smtp_enabled == "true":
            gate.ok("Smtp TLS/STARTTLS")

    site = (
        os.environ.get("SITE_URL")
        or os.environ.get("NEXT_PUBLIC_SITE_URL")
        or os.environ.get("Cors__SiteUrl")
        or ""
    )
    if not site or "localhost" in site:
        gate.warn("SITE_URL / NEXT_PUBLIC_SITE_URL vyzerá lokálne — CORS pre katalóg (CATALOG_DIRECT) zlyhá vonku")
    else:
        gate.ok(f"SITE_URL={site}")

    check_signing(gate, env_name, "Kafka__SigningSecret", "Kafka__RequireSigning")
    check_signing(gate, env_name, "RabbitMq__SigningSecret", "RabbitMq__RequireSigning")

    metrics_req = os.environ.get("Metrics__RequireKey", "")
    if env_name == "Production" and metrics_req == "false":
        gate.warn("Metrics__RequireKey=false v Production — /metrics bude verejné")
    else:
        gate.ok(f"Metrics__RequireKey={metrics_req or 'true (overlay)'}")

    ssl_mode = os.environ.get("Database__Postgres__SslMode", "")
    provider = os.environ.get("Database__Provider", "")
    if env_name == "Production" and provider and "postgre" in provider.lower():
        if not ssl_mode or ssl_mode in {"Disable", "Prefer"}:
            print(
                "  · tip: pre managed Postgres nastav Database__Postgres__SslMode=Require "
                f"(aktuálne: {ssl_mode or 'unset'})"
            )
        else:
            gate.ok(f"Database__Postgres__SslMode={ssl_mode}")

    urls = os.environ.get("ASPNETCORE_URLS", "")
    if env_name == "Production" and "https" not in urls:
        print(f"  · tip: nastav HTTPS (proxy/HSTS) — ASPNETCORE_URLS={urls}")

    print()
    if gate.failed:
        if env_name in {"Development", "LoadTest"}:
            print(f"Hardening: nájdené slabiny (povolené v {env_name}).")
            return 0
        print("Hardening: oprav secrets pred Production.", file=sys.stderr)
        return 1

    print("Hardening: OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
