#!/usr/bin/env python3
"""Online SQLite backup (WAL-safe) for SPST library *.db files.

Usage: ./scripts/backup-sqlite.py [dest-dir]
Env:   SPST_BACKUP_KEEP_DAYS=14  (0 = no prune)
"""

from __future__ import annotations

import sqlite3
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import ROOT, backup_keep_days, prune_backup_dirs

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


def main() -> int:
    backup_root = ROOT / ".backups"
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    dest = Path(sys.argv[1]) if len(sys.argv) > 1 else backup_root / f"sqlite-{stamp}"
    keep_days = backup_keep_days()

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
        return 1

    log(f"==> Hotovo: {count} súbor(ov) v {dest}")
    print(f"Obnova: ./scripts/restore-sqlite.py {dest}")

    pruned = prune_backup_dirs(backup_root, "sqlite", keep_days)
    if pruned:
        log(f"Prune: odstránených {pruned} starších záloh (>{keep_days} dní)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
