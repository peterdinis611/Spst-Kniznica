#!/usr/bin/env python3
"""Migrate local SQLite service DBs into PostgreSQL (database-per-service).

Prerequisites:
  - docker compose up -d postgres
  - pgloader installed (brew install pgloader) OR Docker image dimitri/pgloader
  - stop the .NET stack first (./scripts/stop-all.sh) so SQLite files are quiet

Usage:
  ./scripts/sqlite-to-postgres.py
  PGLOADER_IMAGE=dimitri/pgloader ./scripts/sqlite-to-postgres.py

After ETL: set Database__Provider=PostgreSql and restart ./scripts/start-all.sh
(EF Migrate is still required if the PG schema was never created).
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import ROOT, env_first, which

MAPPINGS = (
    ("BookService", "books.db", "spst_book"),
    ("BookingService", "bookings.db", "spst_booking"),
    ("AuthorService", "authors.db", "spst_author"),
    ("CategoryService", "categories.db", "spst_category"),
    ("EmailService", "email.db", "spst_email"),
    ("AdminService", "admin.db", "spst_admin"),
    ("LogService", "logs.db", "spst_logs"),
    ("AnalyticsService", "analytics.db", "spst_analytics"),
    ("AuthService", "auth.db", "spst_auth"),
    ("MessagingService", "messaging.db", "spst_messaging"),
    ("RoleService", "roles.db", "spst_roles"),
)


def postgres_ready(host: str, port: str, user: str) -> bool:
    if which("pg_isready"):
        result = subprocess.run(
            ["pg_isready", "-h", host, "-p", port, "-U", user],
            capture_output=True,
            check=False,
        )
        if result.returncode == 0:
            return True
    if which("docker"):
        result = subprocess.run(
            ["docker", "exec", "spst-postgres", "pg_isready", "-U", user],
            capture_output=True,
            check=False,
        )
        return result.returncode == 0
    return False


def run_pgloader(sqlite_path: Path, pg_db: str, dest: str, have_pgloader: bool) -> None:
    load_cmd = f"sqlite:///{sqlite_path}"
    if have_pgloader:
        first = subprocess.run(
            ["pgloader", "--with", "create no tables", "--with", "data only", load_cmd, dest],
            check=False,
        )
        if first.returncode != 0:
            subprocess.run(["pgloader", load_cmd, dest], check=True)
        return

    image = os.environ.get("PGLOADER_IMAGE", "dimitri/pgloader:latest")
    print(f"  · using Docker image {image}")
    relative = sqlite_path.relative_to(ROOT)
    subprocess.run(
        [
            "docker",
            "run",
            "--rm",
            "--network",
            "host",
            "-v",
            f"{ROOT}:/work",
            "-w",
            "/work",
            image,
            "pgloader",
            f"sqlite:////work/{relative}",
            dest,
        ],
        check=True,
    )


def main() -> int:
    host = env_first("Database__Postgres__Host", "POSTGRES_HOST", default="127.0.0.1")
    port = env_first("Database__Postgres__Port", "POSTGRES_PORT", default="5432")
    user = env_first("Database__Postgres__Username", "POSTGRES_USER", default="spst")
    password = env_first("Database__Postgres__Password", "POSTGRES_PASSWORD", default="spst")
    have_pgloader = which("pgloader") is not None

    print("==> SQLite → PostgreSQL ETL")
    print(f"    host={host}:{port} user={user}")
    print()

    if which("docker") is None and not have_pgloader:
        print("Need pgloader or Docker.", file=sys.stderr)
        return 1

    if not postgres_ready(host, port, user):
        print("Postgres is not ready. Start: docker compose up -d postgres", file=sys.stderr)
        return 1

    migrated = 0
    for service, sqlite_name, database in MAPPINGS:
        source = ROOT / "src" / service / sqlite_name
        if not source.is_file():
            print(f"  · skip {service} ({sqlite_name} missing)")
            continue
        print(f"  → {service} ({sqlite_name} → {database})")
        dest = f"postgresql://{user}:{password}@{host}:{port}/{database}"
        run_pgloader(source, database, dest, have_pgloader)
        migrated += 1

    print()
    if migrated == 0:
        print("No SQLite files found under src/*/.")
        return 1

    print(f"Done ({migrated} DBs). Next:")
    print("  1. Database__Provider=PostgreSql in .env")
    print("  2. Database__Postgres__SslMode=Prefer (local) or Require (managed)")
    print("  3. ./scripts/start-all.sh")
    print("Docs: deploy/postgres/README.md")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
