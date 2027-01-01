#!/usr/bin/env python3
"""Hard gate before Production host start. Loads optional env file.

Usage:
  ./scripts/check-deploy-ready.py
  ./scripts/check-deploy-ready.py /etc/spst/kniznica.env
  ./scripts/check-deploy-ready.py --target azure-vm /etc/spst/kniznica.env
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import (
    INTERNAL_SERVICES,
    ROOT,
    Gate,
    incoming_key_for,
    load_env_file,
    python_script,
)


PLACEHOLDER_ENTRA_IDS = {
    "00000000-0000-4000-8000-00000000aaaa",
    "00000000-0000-4000-8000-00000000bbbb",
}


def parse_args(argv: list[str]) -> tuple[str, str | None]:
    env_file = ""
    target: str | None = None
    args = argv[1:]
    index = 0
    while index < len(args):
        arg = args[index]
        if arg in {"-h", "--help"}:
            print(__doc__.strip())
            raise SystemExit(0)
        if arg == "--target":
            if index + 1 >= len(args):
                print("--target potrebuje hodnotu: vps alebo azure-vm", file=sys.stderr)
                raise SystemExit(1)
            target = args[index + 1]
            index += 2
            continue
        if arg.startswith("--target="):
            target = arg.split("=", 1)[1]
            index += 1
            continue
        if arg.startswith("-"):
            print(f"Neznámy argument: {arg}", file=sys.stderr)
            raise SystemExit(1)
        if env_file:
            print(f"Navyše argument: {arg}", file=sys.stderr)
            raise SystemExit(1)
        env_file = arg
        index += 1
    return env_file, target


def load_deploy_env(argv: list[str]) -> str:
    env_file, cli_target = parse_args(argv)
    if env_file:
        path = Path(env_file)
        if not path.is_file():
            print(f"Env file not found: {env_file}", file=sys.stderr)
            raise SystemExit(1)
        load_env_file(path)
    elif (ROOT / ".env.production").is_file():
        load_env_file(ROOT / ".env.production")
    elif (ROOT / ".env").is_file():
        load_env_file(ROOT / ".env")

    os.environ["ASPNETCORE_ENVIRONMENT"] = "Production"
    os.environ["DOTNET_ENVIRONMENT"] = "Production"
    os.environ["SPST_FORCE_ENVIRONMENT"] = "Production"
    if env_file:
        os.environ["SPST_ENV_FILE"] = env_file
    elif (ROOT / ".env.production").is_file():
        os.environ["SPST_ENV_FILE"] = str(ROOT / ".env.production")

    target = (cli_target or os.environ.get("SPST_DEPLOY_TARGET") or "vps").strip().lower()
    if target not in {"vps", "azure-vm"}:
        print(f"SPST_DEPLOY_TARGET musí byť vps alebo azure-vm (got: {target})", file=sys.stderr)
        raise SystemExit(1)
    os.environ["SPST_DEPLOY_TARGET"] = target
    return target


def entra_value(*names: str) -> str:
    for name in names:
        value = os.environ.get(name, "").strip()
        if value:
            return value
    return ""


def looks_like_placeholder_entra(value: str) -> bool:
    lowered = value.lower()
    return any(placeholder in lowered for placeholder in PLACEHOLDER_ENTRA_IDS)


def allowed_domains() -> list[str]:
    domains: list[str] = []
    idx = 0
    while True:
        value = os.environ.get(f"EmailDispatch__AllowedRecipientDomains__{idx}", "")
        if not value:
            break
        domains.append(value.lstrip("@"))
        idx += 1
    if not domains:
        raw = os.environ.get("EmailDispatch__AllowedRecipientDomains", "")
        if raw:
            domains.extend(raw.split())
    return domains


def main() -> int:
    target = load_deploy_env(sys.argv)
    print("==> Deploy-ready gate (Production hard mode)")
    print(f"  · target={target}")
    print()

    gate = Gate()
    overlays = subprocess.run(python_script("check-production-overlays.py"), check=False)
    if overlays.returncode != 0:
        gate.failed = True

    print()
    secrets = subprocess.run(python_script("check-production-secrets.py"), check=False)
    if secrets.returncode != 0:
        gate.failed = True

    print()
    site = os.environ.get("SITE_URL") or os.environ.get("NEXT_PUBLIC_SITE_URL") or ""
    if not site or "localhost" in site or not site.startswith("https://"):
        gate.fail(f"SITE_URL must be public https://… (got: {site or 'empty'})")
    elif target == "azure-vm" and "://" in site:
        host = site.split("://", 1)[1].split("/", 1)[0]
        if host.replace(".", "").isdigit() or host.startswith("["):
            gate.fail("Azure SITE_URL musí byť DNS meno (Caddy / Let's Encrypt), nie holá IP")
        else:
            gate.ok(f"SITE_URL={site}")
    else:
        gate.ok(f"SITE_URL={site}")

    entra_enabled = os.environ.get("Entra__Enabled", "").strip().lower()
    tenant = entra_value("Entra__TenantId", "NEXT_PUBLIC_AZURE_TENANT_ID")
    client = entra_value("Entra__ClientId", "NEXT_PUBLIC_AZURE_CLIENT_ID")
    audience = entra_value("Entra__Audience")
    scope = entra_value("Entra__ApiScope", "NEXT_PUBLIC_AZURE_API_SCOPE")
    if entra_enabled != "true":
        gate.fail("Entra__Enabled musí byť true pre Production deploy")
    elif not tenant or not client or not audience or not scope:
        gate.fail("Doplň Entra__TenantId, Entra__ClientId, Entra__Audience a Entra__ApiScope")
    elif looks_like_placeholder_entra(tenant) or looks_like_placeholder_entra(client):
        gate.fail("Entra ID v env sú placeholdery z repozitára — doplň školský tenant a app registration")
    else:
        gate.ok("Entra ID nastavené")

    dev_admin = os.environ.get("SPST_DEV_ADMIN", "").strip().lower()
    if dev_admin in {"1", "true", "yes", "on"}:
        gate.fail("SPST_DEV_ADMIN nesmie byť zapnuté v Production deploy")
    else:
        gate.ok("SPST_DEV_ADMIN vypnuté")

    demo_data = os.environ.get("DemoData__Enabled", "").strip().lower()
    if demo_data in {"1", "true", "yes", "on"}:
        gate.fail("DemoData__Enabled musí byť vypnuté v Production (Bogus demo katalóg)")
    else:
        gate.ok("DemoData__Enabled vypnuté")

    gateway = os.environ.get("GATEWAY_URL") or os.environ.get("NEXT_PUBLIC_API_URL") or ""
    if not gateway:
        gate.fail("GATEWAY_URL (or NEXT_PUBLIC_API_URL) must point at loopback gateway")
    elif not (
        gateway.startswith("http://127.0.0.1:") or gateway.startswith("http://localhost:")
    ):
        gate.fail(
            "GATEWAY_URL must be loopback http://127.0.0.1:5200 "
            f"(got: {gateway}) — do not expose gateway publicly"
        )
    else:
        gate.ok(f"GATEWAY_URL={gateway}")

    catalog_direct = os.environ.get("NEXT_PUBLIC_CATALOG_DIRECT", "0")
    if catalog_direct != "0":
        gate.fail(f"NEXT_PUBLIC_CATALOG_DIRECT must be 0 behind Caddy→Next (got: {catalog_direct})")
    else:
        gate.ok("NEXT_PUBLIC_CATALOG_DIRECT=0")

    session_secret = os.environ.get("SPST_SESSION_SECRET", "")
    shared = os.environ.get("InternalApi__SharedKey", "")
    if len(session_secret) < 32:
        gate.fail("SPST_SESSION_SECRET must be ≥32 chars and independent of InternalApi__SharedKey")
    elif shared and session_secret == shared:
        gate.fail("SPST_SESSION_SECRET must differ from InternalApi__SharedKey")
    else:
        clash = False
        for service in INTERNAL_SERVICES:
            incoming = incoming_key_for(service)
            if incoming and session_secret == incoming:
                gate.fail(f"SPST_SESSION_SECRET must differ from InternalApi__IncomingKey_{service}")
                clash = True
        if not clash and len(session_secret) >= 32 and not (shared and session_secret == shared):
            gate.ok("Session seal secret set")

    turnstile_on = (
        os.environ.get("TURNSTILE_ENABLED", "") in {"true", "1"}
        or os.environ.get("Turnstile__Enabled", "") == "true"
    )
    turnstile_secret = os.environ.get("TURNSTILE_SECRET_KEY") or os.environ.get("Turnstile__SecretKey", "")
    turnstile_site = os.environ.get("NEXT_PUBLIC_TURNSTILE_SITE_KEY") or os.environ.get("Turnstile__SiteKey", "")
    if not turnstile_on:
        gate.fail("Turnstile must be enabled for Production deploy (TURNSTILE_ENABLED / Turnstile__Enabled)")
    elif not turnstile_secret or not turnstile_site:
        gate.fail("Turnstile enabled but site/secret key missing")
    else:
        gate.ok("Turnstile enabled")

    if os.environ.get("InternalApi__AllowInsecureDefaultKey", "false") == "true":
        gate.fail("InternalApi__AllowInsecureDefaultKey must be false")
    else:
        gate.ok("AllowInsecureDefaultKey=false")

    provider = os.environ.get("Database__Provider", "")
    if provider not in {"PostgreSql", "Postgres", "Npgsql"}:
        gate.fail("Database__Provider must be PostgreSql for Production deploy")
    else:
        gate.ok(f"Database__Provider={provider}")

    pg_pass = os.environ.get("Database__Postgres__Password") or os.environ.get("POSTGRES_PASSWORD", "")
    if not pg_pass:
        gate.fail("Postgres password empty")
    elif pg_pass == "spst" or len(pg_pass) < 16:
        gate.fail("Postgres password must be at least 16 chars and not the local default")
    else:
        gate.ok("Postgres password set")

    redis_cs = os.environ.get("Cache__ConnectionString", "")
    if "password=" not in redis_cs and not os.environ.get("REDIS_PASSWORD"):
        gate.fail("Redis password required (REDIS_PASSWORD or Cache__ConnectionString with password=)")
    else:
        gate.ok("Redis password set")

    def bus_enabled(name: str) -> bool:
        raw = os.environ.get(name, "true").strip().lower()
        return raw not in {"false", "0", "no", "off"}

    if not bus_enabled("Kafka__Enabled"):
        gate.fail("Kafka__Enabled must be true for Production deploy")
    else:
        gate.ok("Kafka__Enabled=true")

    if not bus_enabled("RabbitMq__Enabled"):
        gate.fail("RabbitMq__Enabled must be true for Production deploy")
    else:
        gate.ok("RabbitMq__Enabled=true")

    rabbit = os.environ.get("RabbitMq__Password") or os.environ.get("RABBITMQ_DEFAULT_PASS", "")
    if not rabbit or rabbit == "guest":
        gate.fail("RabbitMQ password must be set and not guest")
    else:
        gate.ok("RabbitMQ password set")

    if os.environ.get("Smtp__Enabled", "false") != "true":
        gate.fail("Smtp__Enabled must be true for Production deploy")
    else:
        gate.ok("Smtp__Enabled=true")

    if os.environ.get("Smtp__UseSsl", "false") != "true":
        gate.fail("Smtp__UseSsl must be true for Production deploy (STARTTLS / TLS)")
    else:
        gate.ok("Smtp__UseSsl=true")

    backup_key = os.environ.get("SPST_BACKUP_KEY") or os.environ.get("BACKUP_ENCRYPTION_KEY", "")
    pg_password = os.environ.get("Database__Postgres__Password", "")
    if not backup_key or len(backup_key) < 32:
        gate.fail("SPST_BACKUP_KEY must be set (≥32) so Postgres dumps are encrypted")
    elif pg_password and backup_key == pg_password:
        gate.fail("SPST_BACKUP_KEY must differ from the Postgres password")
    else:
        gate.ok("SPST_BACKUP_KEY set")

    notify_ok = True
    domains = allowed_domains()
    if not domains:
        gate.fail("EmailDispatch__AllowedRecipientDomains must be set")
        notify_ok = False

    nidx = 0
    saw_notify = False
    while True:
        email = os.environ.get(f"Alerts__NotifyEmails__{nidx}", "")
        if not email:
            break
        saw_notify = True
        domain = email.rsplit("@", 1)[-1]
        if domain not in domains:
            gate.fail(
                f"Alerts__NotifyEmails__{nidx}={email} is outside EmailDispatch allowed domains"
            )
            notify_ok = False
        nidx += 1
    if not saw_notify:
        gate.fail("Alerts__NotifyEmails__0 must be set for ops-alert mail")
        notify_ok = False
    elif notify_ok:
        gate.ok("Ops-alert recipients match allowed domains")

    urls = os.environ.get("ASPNETCORE_URLS", "")
    if urls and not any(token in urls for token in ("127.0.0.1", "localhost", "[::1]")):
        gate.fail(f"ASPNETCORE_URLS must stay on loopback in Production (got: {urls})")
    elif any(token in urls for token in ("0.0.0.0", "*", "+")):
        gate.fail(f"ASPNETCORE_URLS must not bind a public address (got: {urls})")
    else:
        gate.ok("ASPNETCORE_URLS loopback / unset")

    if target == "azure-vm":
        print("  · Azure NSG: verejne len 80/443. SSH len z admin IP. Gateway a služby ostanú na 127.0.0.1.")
    else:
        print("  · Firewall go-live: expose only 80/443 (Caddy). Gateway and services stay on 127.0.0.1.")

    templates = ROOT / "src" / "EmailService" / "Templates"
    missing_template = False
    for name in (
        "loan-borrowed.html",
        "loan-returned.html",
        "loan-due-reminder.html",
        "waitlist-promotion.html",
        "staff-overdue-digest.html",
        "ops-alert.html",
        "support-ticket.html",
    ):
        if not (templates / name).is_file():
            gate.fail(f"Missing email template Templates/{name} — run: cd web && npm run emails:build")
            missing_template = True
    if not missing_template:
        gate.ok("Email HTML templates present")

    print()
    if gate.failed:
        print("Deploy-ready: FAIL — oprav vyššie a skús znova.", file=sys.stderr)
        return 1
    print("Deploy-ready: OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
