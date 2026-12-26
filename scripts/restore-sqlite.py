#!/usr/bin/env python3
"""Restore SQLite *.db from a backup directory created by backup-sqlite.py.

Stops nothing — stop the stack first: ./scripts/stop-all.sh
Usage: ./scripts/restore-sqlite.py <backup-dir>
"""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import ROOT

DEFAULT_TARGETS = {
    "bookings.db": ROOT / "src" / "BookingService" / "bookings.db",
    "books.db": ROOT / "src" / "BookService" / "books.db",
}


def main() -> int:
    if len(sys.argv) < 2 or not Path(sys.argv[1]).is_dir():
        print(f"Usage: {sys.argv[0]} <backup-dir>", file=sys.stderr)
        return 1

    source = Path(sys.argv[1])
    print(f"==> Restore SQLite from {source}")
    print("    Uisti sa, že služby sú zastavené (./scripts/stop-all.sh).")

    restored = 0
    files = sorted(
        path
        for path in source.iterdir()
        if path.is_file() and path.suffix in {".db", ".sqlite", ".sqlite3"}
    )
    for db in files:
        targets = [
            candidate
            for candidate in (ROOT / "src").rglob(db.name)
            if candidate.is_file()
        ]
        if not targets:
            fallback = DEFAULT_TARGETS.get(db.name)
            if fallback is None:
                print(f"  ? neznámy {db.name} — skopíruj ručne")
                continue
            targets = [fallback]

        for target in targets:
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(db, target)
            for suffix in ("-wal", "-shm"):
                sidecar = Path(str(target) + suffix)
                if sidecar.exists():
                    sidecar.unlink()
            print(f"  ✓ {db.name} → {target}")
            restored += 1

    if restored == 0:
        print("Žiadne súbory obnovené.", file=sys.stderr)
        return 1

    print(f"==> Obnovené: {restored}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
