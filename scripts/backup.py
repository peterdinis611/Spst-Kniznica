#!/usr/bin/env python3
"""Daily database backup. Picks SQLite or Postgres from Database__Provider.

Usage: ./scripts/backup.py
Env:   loaded from SPST_ENV_FILE, else .env.production, else .env
       SPST_BACKUP_KEEP_DAYS=14
"""

from __future__ import annotations

import os
import subprocess
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import ROOT, env_first, load_default_env, python_script


def configured_env_file() -> Path | None:
    override = os.environ.get("SPST_ENV_FILE", "")
    if override:
        path = Path(override)
        return path if path.is_file() else None
    production = ROOT / ".env.production"
    if production.is_file():
        return production
    local = ROOT / ".env"
    return local if local.is_file() else None


def env_file_provider(path: Path) -> str | None:
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[7:].strip()
        if line.startswith("Database__Provider="):
            value = line.split("=", 1)[1].strip().strip("'\"")
            return value or None
    return None


def resolved_provider() -> str:
    """Env file wins. Local default is Sqlite, matching start-all.sh."""
    path = configured_env_file()
    if path is not None:
        from_file = env_file_provider(path)
        if from_file:
            return from_file
        if not os.environ.get("SPST_ENV_FILE"):
            return "Sqlite"
    return env_first("Database__Provider", default="Sqlite")


def is_postgres() -> bool:
    return resolved_provider().lower().startswith("postgre")


def emit(message: str, log_file) -> None:
    line = message if message.endswith("\n") else message + "\n"
    sys.stdout.write(line)
    sys.stdout.flush()
    log_file.write(line)
    log_file.flush()


def main() -> int:
    load_default_env()
    backup_root = ROOT / ".backups"
    backup_root.mkdir(parents=True, exist_ok=True)
    backup_root.chmod(0o700)
    log_path = backup_root / "backup.log"

    postgres = is_postgres()
    script = "pg-backup.py" if postgres else "backup-sqlite.py"
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    with log_path.open("a", encoding="utf-8") as log_file:
        emit(f"[{stamp}] ==> Denný backup ({'Postgres' if postgres else 'SQLite'}) → {script}", log_file)
        proc = subprocess.Popen(
            python_script(script),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        assert proc.stdout is not None
        for line in proc.stdout:
            emit(line, log_file)
        code = proc.wait()
        done = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        if code != 0:
            emit(f"[{done}] ==> Backup zlyhal (exit {code})", log_file)
            return code
        emit(f"[{done}] ==> Denný backup hotový", log_file)
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
