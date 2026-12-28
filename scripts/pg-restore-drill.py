#!/usr/bin/env python3
"""Restore drill for SPST Postgres dumps (pg-backup.py output).

Default = SAFE dry-run: verifies every expected dump exists, is non-empty and
readable by pg_restore, and prints the table of contents summary. Nothing is
written to any database.

Real restore (DESTRUCTIVE — drops/recreates objects via pg_restore --clean):
  CONFIRM=1 ./scripts/pg-restore-drill.py <backup-dir>

Runbook (stop → restore → start):
  1. ./scripts/pg-backup.py                    # fresh dump of the current state first
  2. ./scripts/stop-all.sh                                 # stop ALL services (no writers during restore)
  3. CONFIRM=1 ./scripts/pg-restore-drill.py <backup-dir>
  4. ./scripts/start-all.sh --detach                       # services re-run MigrateAsync on start
  5. ./scripts/status.py && ./scripts/ci-gateway-smoke.py http://127.0.0.1:5200

Rehearse on a scratch server: point POSTGRES_HOST / POSTGRES_PORT at it
(or set RESTORE_SUFFIX=_drill to restore into <db>_drill databases that are
created if missing — prod databases are then never touched).
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import PG_DATABASES, ROOT, env_first, load_default_env, which


def newest_backup() -> Path | None:
    backups = sorted(
        (ROOT / ".backups").glob("pg-*"),
        key=lambda path: path.stat().st_mtime,
        reverse=True,
    )
    for path in backups:
        if path.is_dir():
            return path
    return None


def resolve_dump(source: Path, database: str) -> Path | None:
    encrypted = source / f"{database}.dump.enc"
    if encrypted.is_file() and encrypted.stat().st_size > 0:
        return encrypted
    plain = source / f"{database}.dump"
    if plain.is_file() and plain.stat().st_size > 0:
        return plain
    return None


def materialize(source: Path, dest: Path, backup_key: str) -> None:
    if source.name.endswith(".dump.enc"):
        if not backup_key or len(backup_key) < 32:
            print("SPST_BACKUP_KEY musí mať aspoň 32 znakov na dešifrovanie.", file=sys.stderr)
            raise SystemExit(1)
        env = os.environ.copy()
        env["SPST_BACKUP_PASS"] = backup_key
        subprocess.run(
            [
                "openssl",
                "enc",
                "-d",
                "-aes-256-cbc",
                "-pbkdf2",
                "-iter",
                "200000",
                "-in",
                str(source),
                "-out",
                str(dest),
                "-pass",
                "env:SPST_BACKUP_PASS",
            ],
            check=True,
            env=env,
        )
    else:
        shutil.copy2(source, dest)


def toc_entries(dump: Path) -> int:
    result = subprocess.run(
        ["pg_restore", "-l", str(dump)],
        capture_output=True,
        text=True,
        check=False,
    )
    return sum(1 for line in result.stdout.splitlines() if line and not line.startswith(";"))


def ensure_database(host: str, port: str, user: str, database: str, env: dict[str, str]) -> None:
    probe = subprocess.run(
        [
            "psql",
            "-h",
            host,
            "-p",
            port,
            "-U",
            user,
            "-d",
            "postgres",
            "-tc",
            f"SELECT 1 FROM pg_database WHERE datname='{database}'",
        ],
        capture_output=True,
        text=True,
        check=False,
        env=env,
    )
    if "1" in probe.stdout:
        return
    subprocess.run(
        [
            "psql",
            "-h",
            host,
            "-p",
            port,
            "-U",
            user,
            "-d",
            "postgres",
            "-c",
            f'CREATE DATABASE "{database}" OWNER "{user}";',
        ],
        check=True,
        env=env,
    )


def main() -> int:
    load_default_env()
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else newest_backup()
    if source is None or not source.is_dir():
        print(f"Usage: [CONFIRM=1] [RESTORE_SUFFIX=_drill] {sys.argv[0]} <backup-dir>", file=sys.stderr)
        print("No backup directory found (run ./scripts/pg-backup.py first).", file=sys.stderr)
        return 1

    host = env_first("Database__Postgres__Host", "POSTGRES_HOST", default="127.0.0.1")
    port = env_first("Database__Postgres__Port", "POSTGRES_PORT", default="5432")
    user = env_first("Database__Postgres__Username", "POSTGRES_USER", default="spst")
    password = env_first("Database__Postgres__Password", "POSTGRES_PASSWORD")
    backup_key = env_first("SPST_BACKUP_KEY", "BACKUP_ENCRYPTION_KEY")
    suffix = os.environ.get("RESTORE_SUFFIX", "")

    if not password:
        print("Chýba Database__Postgres__Password / POSTGRES_PASSWORD.", file=sys.stderr)
        return 1
    if which("pg_restore") is None:
        print("Chýba pg_restore (brew install libpq / apt install postgresql-client).", file=sys.stderr)
        return 1

    env = os.environ.copy()
    env["PGPASSWORD"] = password

    print(f"==> Restore drill source: {source}")
    missing = 0
    for database in PG_DATABASES:
        dump = resolve_dump(source, database)
        if dump is None:
            print(f"  ✗ {database} — chýba alebo je prázdny dump", file=sys.stderr)
            missing += 1
            continue
        with tempfile.NamedTemporaryFile(delete=False) as handle:
            tmp = Path(handle.name)
        try:
            materialize(dump, tmp, backup_key)
            entries = toc_entries(tmp)
            size = tmp.stat().st_size
        finally:
            tmp.unlink(missing_ok=True)
        print(f"  ✓ {database} — {size} B, {entries} TOC entries")

    if missing:
        print(f"==> {missing} dump(ov) chýba — drill zlyhal.", file=sys.stderr)
        return 2

    if os.environ.get("CONFIRM", "0") != "1":
        print("==> DRY-RUN OK (nič sa neobnovilo).")
        print(f'    Postup: stop (./scripts/stop-all.sh) → CONFIRM=1 {sys.argv[0]} "{source}" → start (./scripts/start-all.sh --detach).')
        print("    Bez CONFIRM=1 sa produkčné databázy nikdy neprepisujú.")
        return 0

    print(f"==> CONFIRM=1 — OBNOVA (destruktívna) na {host}:{port}{f' (suffix {suffix})' if suffix else ''}")
    print("    Uisti sa, že všetky služby sú zastavené (./scripts/stop-all.sh).")

    for database in PG_DATABASES:
        target = f"{database}{suffix}"
        dump = resolve_dump(source, database)
        assert dump is not None
        with tempfile.NamedTemporaryFile(delete=False) as handle:
            tmp = Path(handle.name)
        try:
            materialize(dump, tmp, backup_key)
            if suffix:
                ensure_database(host, port, user, target, env)
            print(f"  · {database} → {target}")
            subprocess.run(
                [
                    "pg_restore",
                    "-h",
                    host,
                    "-p",
                    port,
                    "-U",
                    user,
                    "-d",
                    target,
                    "--clean",
                    "--if-exists",
                    "--no-owner",
                    str(tmp),
                ],
                check=True,
                env=env,
            )
        finally:
            tmp.unlink(missing_ok=True)

    print("==> Obnova hotová. Spusti služby: ./scripts/start-all.sh --detach")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
