#!/usr/bin/env python3
"""Dump all SPST Postgres service databases, then encrypt each dump.

Usage: ./scripts/pg-backup.py [dest-dir]
Requires: Database__Postgres__Password or POSTGRES_PASSWORD, SPST_BACKUP_KEY (≥32).
"""

from __future__ import annotations

import os
import subprocess
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import PG_DATABASES, ROOT, backup_keep_days, env_first, load_default_env, prune_backup_dirs, which


def encrypt_dump(plain: Path, backup_key: str) -> None:
    encrypted = Path(str(plain) + ".enc")
    env = os.environ.copy()
    env["SPST_BACKUP_PASS"] = backup_key
    subprocess.run(
        [
            "openssl",
            "enc",
            "-aes-256-cbc",
            "-pbkdf2",
            "-iter",
            "200000",
            "-salt",
            "-in",
            str(plain),
            "-out",
            str(encrypted),
            "-pass",
            "env:SPST_BACKUP_PASS",
        ],
        check=True,
        env=env,
    )
    encrypted.chmod(0o600)
    plain.unlink()


def main() -> int:
    load_default_env()
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    backup_root = ROOT / ".backups"
    dest = Path(sys.argv[1]) if len(sys.argv) > 1 else backup_root / f"pg-{stamp}"
    host = env_first("Database__Postgres__Host", "POSTGRES_HOST", default="127.0.0.1")
    port = env_first("Database__Postgres__Port", "POSTGRES_PORT", default="5432")
    user = env_first("Database__Postgres__Username", "POSTGRES_USER", default="spst")
    password = env_first("Database__Postgres__Password", "POSTGRES_PASSWORD")
    backup_key = env_first("SPST_BACKUP_KEY", "BACKUP_ENCRYPTION_KEY")

    if not password:
        print("Chýba Database__Postgres__Password / POSTGRES_PASSWORD.", file=sys.stderr)
        return 1
    if not backup_key or len(backup_key) < 32:
        print("SPST_BACKUP_KEY musí mať aspoň 32 znakov (šifrovanie záloh).", file=sys.stderr)
        return 1
    if which("pg_dump") is None:
        print("Chýba pg_dump (brew install libpq / apt install postgresql-client).", file=sys.stderr)
        return 1
    if which("openssl") is None:
        print("Chýba openssl na šifrovanie záloh.", file=sys.stderr)
        return 1

    dest.mkdir(parents=True, exist_ok=True)
    dest.chmod(0o700)
    print(f"==> Postgres backup → {dest} (host={host} port={port}, encrypted)")

    env = os.environ.copy()
    env["PGPASSWORD"] = password
    for database in PG_DATABASES:
        print(f"  · {database}")
        dump = dest / f"{database}.dump"
        subprocess.run(
            ["pg_dump", "-h", host, "-p", port, "-U", user, "-d", database, "-Fc", "-f", str(dump)],
            check=True,
            env=env,
        )
        encrypt_dump(dump, backup_key)

    print(f"==> Hotovo. Obnova: ./scripts/pg-restore.py {dest}")
    pruned = prune_backup_dirs(backup_root, "pg", backup_keep_days())
    if pruned:
        print(f"Prune: odstránených {pruned} starších záloh (>{backup_keep_days()} dní)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
