#!/usr/bin/env python3
"""Print Production secret values to paste into deploy/env.production.example copy.

Does not write files — stdout only.
"""

from __future__ import annotations

import base64
import secrets
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import INTERNAL_SERVICES


def rand() -> str:
    # Same shape as: openssl rand -base64 48 | tr '+/' '-_' | head -c 48
    encoded = base64.b64encode(secrets.token_bytes(48)).decode("ascii")
    return encoded.replace("+", "-").replace("/", "_")[:48]


def main() -> int:
    print("# Paste into /etc/spst/kniznica.env (do not commit)")
    print("# SharedKey ostáva prázdny — Production používa per-service IncomingKey.")
    print("InternalApi__SharedKey=")
    for service in INTERNAL_SERVICES:
        print(f"InternalApi__IncomingKey_{service}={rand()}")
    print(f"SPST_SESSION_SECRET={rand()}")
    print(f"Metrics__ApiKey={rand()}")
    print(f"Kafka__SigningSecret={rand()}")
    print(f"RabbitMq__SigningSecret={rand()}")
    print(f"Database__Postgres__Password={rand()}")
    print(f"POSTGRES_PASSWORD={rand()}")
    print(f"SPST_BACKUP_KEY={rand()}")
    print(f"RabbitMq__Password={rand()}")
    print(f"RABBITMQ_DEFAULT_PASS={rand()}")
    print()
    print("# Optional Grafana (compose profile observability)")
    print(f"GRAFANA_ADMIN_PASSWORD={rand()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
