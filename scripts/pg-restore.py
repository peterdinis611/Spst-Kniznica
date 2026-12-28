#!/usr/bin/env python3
"""Restore SPST Postgres dumps created by pg-backup.py.

Stop the stack first. Usage: ./scripts/pg-restore.py <backup-dir>
"""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import env_first, load_default_env, which


def decrypt(encrypted: Path, dest: Path, backup_key: str) -> None:
    if not backup_key or len(backup_key) < 32:
        print(f"SPST_BACKUP_KEY musí mať aspoň 32 znakov na dešifrovanie {encrypted}.", file=sys.stderr)
        raise SystemExit(1)
    if which("openssl") is None:
        print("Chýba openssl.", file=sys.stderr)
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
            str(encrypted),
            "-out",
            str(dest),
            "-pass",
            "env:SPST_BACKUP_PASS",
        ],
        check=True,
        env=env,
    )


def restore_dump(host: str, port: str, user: str, database: str, dump: Path, env: dict[str, str]) -> None:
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
            database,
            "--clean",
            "--if-exists",
            str(dump),
        ],
        check=False,
        env=env,
    )


def main() -> int:
    if len(sys.argv) < 2 or not Path(sys.argv[1]).is_dir():
        print(f"Usage: {sys.argv[0]} <backup-dir>", file=sys.stderr)
        return 1

    load_default_env()
    source = Path(sys.argv[1])
    host = env_first("Database__Postgres__Host", "POSTGRES_HOST", default="127.0.0.1")
    port = env_first("Database__Postgres__Port", "POSTGRES_PORT", default="5432")
    user = env_first("Database__Postgres__Username", "POSTGRES_USER", default="spst")
    password = env_first("Database__Postgres__Password", "POSTGRES_PASSWORD")
    backup_key = env_first("SPST_BACKUP_KEY", "BACKUP_ENCRYPTION_KEY")

    if not password:
        print("Chýba Database__Postgres__Password / POSTGRES_PASSWORD.", file=sys.stderr)
        return 1
    if which("pg_restore") is None:
        print("Chýba pg_restore.", file=sys.stderr)
        return 1

    env = os.environ.copy()
    env["PGPASSWORD"] = password

    print(f"==> Restore from {source}")
    print("    Uisti sa, že služby sú zastavené.")

    found = False
    for encrypted in sorted(source.glob("*.dump.enc")):
        found = True
        database = encrypted.name[: -len(".dump.enc")]
        print(f"  · {database}")
        with tempfile.NamedTemporaryFile(delete=False) as handle:
            tmp = Path(handle.name)
        try:
            decrypt(encrypted, tmp, backup_key)
            restore_dump(host, port, user, database, tmp, env)
        finally:
            tmp.unlink(missing_ok=True)

    for dump in sorted(source.glob("*.dump")):
        found = True
        database = dump.name[: -len(".dump")]
        print(f"  · {database} (plaintext dump)")
        restore_dump(host, port, user, database, dump, env)

    if not found:
        print(f"V {source} nie sú žiadne .dump.enc ani .dump súbory.", file=sys.stderr)
        return 1

    print("==> Hotovo")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
