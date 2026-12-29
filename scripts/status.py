#!/usr/bin/env python3
"""Stav bežiacich služieb SPST stacku.

Exit 1 ak padne core (web/gateway/book/booking) alebo kritický disk/Redis.
"""

from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import ROOT, http_ok, redis_ping, which

FAILED_CORE = False
WARNINGS = False

CHECKS = (
    ("web", "http://127.0.0.1:3000", True),
    ("storybook", "http://127.0.0.1:6006", False),
    ("gateway", "http://127.0.0.1:5200/health", True),
    ("metrics", "http://127.0.0.1:5200/metrics", False),
    ("book", "http://127.0.0.1:5203/health", True),
    ("category", "http://127.0.0.1:5204/health", False),
    ("messaging", "http://127.0.0.1:5205/health", False),
    ("cache", "http://127.0.0.1:5206/health", False),
    ("author", "http://127.0.0.1:5207/health", False),
    ("booking", "http://127.0.0.1:5208/health", True),
    ("workers", "http://127.0.0.1:5209/health", False),
    ("auth", "http://127.0.0.1:5210/health", False),
    ("admin", "http://127.0.0.1:5211/health", False),
    ("email", "http://127.0.0.1:5212/health", False),
    ("roles", "http://127.0.0.1:5213/health", False),
    ("logs", "http://127.0.0.1:5214/health", False),
    ("analytics", "http://127.0.0.1:5215/health", False),
)


def check_disk() -> None:
    global FAILED_CORE, WARNINGS
    free_mb = shutil.disk_usage(ROOT).free // (1024 * 1024)
    if free_mb < 512:
        print(f"  ✗ {'disk':<12} {free_mb} MB free (< 512 MB)")
        FAILED_CORE = True
    elif free_mb < 2048:
        print(f"  ! {'disk':<12} {free_mb} MB free (low)")
        WARNINGS = True
    else:
        print(f"  ✓ {'disk':<12} {free_mb} MB free")


def check_redis() -> None:
    global WARNINGS
    if which("redis-cli"):
        result = subprocess.run(
            ["redis-cli", "-h", "127.0.0.1", "-p", "6379", "ping"],
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode == 0 and "pong" in result.stdout.lower():
            print(f"  ✓ {'redis':<12} 127.0.0.1:6379")
        else:
            print(f"  ✗ {'redis':<12} 127.0.0.1:6379")
            WARNINGS = True
            print(
                "      (Production s RequireRedis=true bez Redis nenštartuje; "
                "AllowMemoryFallback=true = soft-start)"
            )
        return

    if which("docker"):
        result = subprocess.run(
            ["docker", "compose", "exec", "-T", "redis", "redis-cli", "ping"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode == 0 and "pong" in result.stdout.lower():
            print(f"  ✓ {'redis':<12} docker compose")
        else:
            print(f"  ! {'redis':<12} nedostupný / redis-cli chýba")
            WARNINGS = True
        return

    if redis_ping():
        print(f"  ✓ {'redis':<12} 127.0.0.1:6379")
        return

    print(f"  ! {'redis':<12} redis-cli/docker nedostupné — skip")
    WARNINGS = True


def main() -> int:
    global FAILED_CORE
    print("==> SPST Knižnica – status")
    print()
    check_disk()
    check_redis()
    print()
    for name, url, core in CHECKS:
        if http_ok(url, timeout=1):
            print(f"  ✓ {name:<12} {url}")
        else:
            print(f"  ✗ {name:<12} {url}")
            if core:
                FAILED_CORE = True

    if FAILED_CORE:
        print()
        print("Core služby (web/gateway/book/booking) nie sú ready alebo disk je kriticky plný.")
        print("Skús: ./scripts/restart-unhealthy.py · záloha: ./scripts/backup.py")
        return 1

    if WARNINGS:
        print()
        print("Varovania vyššie — stack beží, ale skontroluj Redis/disk.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
