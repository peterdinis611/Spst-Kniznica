#!/usr/bin/env python3
"""Online SQLite backup (WAL-safe) for SPST library *.db files.

Usage: ./scripts/backup-sqlite.py [dest-dir]
Env:   SPST_BACKUP_KEEP_DAYS=14  (0 = no prune)
"""

from __future__ import annotations

import os
import shutil
import sqlite3
import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import ROOT

SKIP_PARTS = {"bin", "obj", "node_modules"}


def log(message: str) -> None:
    print(f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] {message}")


def iter_databases(src: Path):
    for path in src.rglob("*"):
        if not path.is_file():
            continue
        if path.suffix not in {".db", ".sqlite", ".sqlite3"}:
            continue
        if any(part in SKIP_PARTS for part in path.parts):
            continue
        yield path


def backup_one(source: Path, dest: Path) -> None:
    src = sqlite3.connect(source)
    try:
        dst = sqlite3.connect(dest)
        try:
            src.backup(dst)
        finally:
            dst.close()
    finally:
        src.close()


def prune(backup_root: Path, keep_days: int) -> None:
    if keep_days <= 0:
        return
    cutoff = time.time() - keep_days * 86400
    pruned = 0
    for old in backup_root.glob("sqlite-*"):
        if old.is_dir() and old.stat().st_mtime < cutoff:
            shutil.rmtree(old)
            pruned += 1
    if pruned:
        log(f"Prune: odstránených {pruned} starších záloh (>{keep_days} dní)")


def main() -> int:
    backup_root = ROOT / ".backups"
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    dest = Path(sys.argv[1]) if len(sys.argv) > 1 else backup_root / f"sqlite-{stamp}"
    keep_raw = os.environ.get("SPST_BACKUP_KEEP_DAYS", "14")
    keep_days = int(keep_raw) if keep_raw.isdigit() else 0

    dest.mkdir(parents=True, exist_ok=True)
    backup_root.mkdir(parents=True, exist_ok=True)

    log(f"==> SQLite backup → {dest}")
    count = 0
    for db in iter_databases(ROOT / "src"):
        rel = db.relative_to(ROOT)
        print(f"  · {rel}")
        backup_one(db, dest / db.name)
        count += 1

    if count == 0:
        log(f"  (žiadne .db pod {ROOT / 'src'} — spusti stack aspoň raz)")
    else:
        log(f"==> Hotovo: {count} súbor(ov) v {dest}")
        print(f"Obnova: ./scripts/restore-sqlite.py {dest}")

    prune(backup_root, keep_days)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
