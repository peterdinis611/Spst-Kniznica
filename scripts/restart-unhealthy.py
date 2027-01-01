#!/usr/bin/env python3
"""Restart .NET services whose /health check fails (single-host resilience).

Requires a prior ./scripts/start-all.sh --detach so .run/pids exists.
On persistent failure after restart, notifies AdminService (ops-alert email).
"""

from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import load_default_env, post_internal_json, python_script
from _spst_stack import (
    DOTNET_SERVICES,
    restart_dotnet_service,
    service_healthy,
)

RECHECK_SECONDS = 8


def notify_watchdog_failure(attempted: list[str], still_unhealthy: list[str]) -> None:
    payload = {
        "attemptedRestarts": attempted,
        "stillUnhealthy": still_unhealthy,
    }
    status, body = post_internal_json(
        "AdminService",
        "/api/internal/admin/alerts/watchdog-restart",
        payload,
        timeout=15.0,
    )
    if status in (204, 200):
        print("  ✓ Admin bol upozornený (watchdog e-mail)")
        return
    snippet = body.decode("utf-8", errors="replace")[:200]
    print(
        f"  ✗ Nepodarilo sa volať Admin watchdog API ({status}): {snippet}",
        file=sys.stderr,
    )


def main() -> int:
    load_default_env()
    print("==> Kontrola health + reštart padnutých služieb")
    attempted: list[str] = []
    for name, project, listen in DOTNET_SERVICES:
        if service_healthy(name, listen):
            print(f"  ✓ {name:<12}")
            continue
        print(f"  ✗ {name:<12} → reštart")
        restart_dotnet_service(name, project, listen)
        attempted.append(name)

    if not attempted:
        print("  Všetky sledované služby sú up.")
        return 0

    print(f"  Čakám {RECHECK_SECONDS}s na {len(attempted)} reštart(ov)...")
    time.sleep(RECHECK_SECONDS)

    still_unhealthy: list[str] = []
    for name, _project, listen in DOTNET_SERVICES:
        if name in attempted and not service_healthy(name, listen):
            still_unhealthy.append(name)
            print(f"  ✗ {name:<12} stále nedostupné")

    if still_unhealthy:
        notify_watchdog_failure(attempted, still_unhealthy)

    status = subprocess.run(python_script("status.py"), check=False)
    if still_unhealthy:
        return status.returncode or 1
    return status.returncode


if __name__ == "__main__":
    raise SystemExit(main())