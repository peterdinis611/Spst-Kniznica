#!/usr/bin/env python3
"""Restart selected .NET microservices by short name (gateway, book, …).

Requires a prior ./scripts/start-all.sh --detach so .run/pids exists.

Example:
  ./scripts/restart-services.py gateway book
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import load_default_env
from _spst_stack import (
    SERVICE_SHORT_NAMES,
    resolve_services,
    restart_dotnet_service,
    service_healthy,
)

RECHECK_SECONDS = 8


def main(argv: list[str]) -> int:
    load_default_env()
    names = [part.strip().lower() for part in argv if part.strip()]
    if not names:
        known = ", ".join(sorted(SERVICE_SHORT_NAMES))
        print(f"Použitie: {Path(__file__).name} <služba> [ďalšie …]", file=sys.stderr)
        print(f"Známe názvy: {known}", file=sys.stderr)
        return 2

    unknown = [n for n in names if n not in SERVICE_SHORT_NAMES]
    if unknown:
        print(f"Neznáme služby: {', '.join(unknown)}", file=sys.stderr)
        return 1

    targets = resolve_services(names)
    print(f"==> Manuálny reštart: {', '.join(n for n, _, _ in targets)}")
    for name, project, listen in targets:
        restart_dotnet_service(name, project, listen)

    print(f"  Čakám {RECHECK_SECONDS}s…")
    import time

    time.sleep(RECHECK_SECONDS)
    failed = [
        name
        for name, _, listen in targets
        if not service_healthy(name, listen)
    ]
    if failed:
        print(f"  ✗ Stále unhealthy: {', '.join(failed)}", file=sys.stderr)
        return 1

    print("  ✓ Všetky vybrané služby odpovedajú na /health")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))