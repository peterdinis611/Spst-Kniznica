#!/usr/bin/env python3
"""Install daily SQLite backup at 20:00 local time.

macOS → launchd (LaunchAgents)
Linux → user crontab

Usage:
  ./scripts/install-daily-backup.py           # install
  ./scripts/install-daily-backup.py --uninstall
  ./scripts/install-daily-backup.py --run-now # test once
"""

from __future__ import annotations

import os
import platform
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import ROOT, python_script, which

BACKUP_SCRIPT = ROOT / "scripts" / "backup-sqlite.py"
LABEL = "sk.spst.kniznica.backup"
PLIST = Path.home() / "Library" / "LaunchAgents" / f"{LABEL}.plist"
CRON_MARK = "# spst-kniznica-daily-backup"
HOUR = 20
MINUTE = 0


def usage() -> None:
    print(
        f"""Usage: {Path(sys.argv[0]).name} [--uninstall|--run-now|--help]

  Nainštaluje denný backup o {HOUR}:{MINUTE:02d} (lokálny čas).
  Zálohy: {ROOT}/.backups/   log: {ROOT}/.backups/backup.log"""
    )


def run_backup() -> None:
    (ROOT / ".backups").mkdir(parents=True, exist_ok=True)
    log = ROOT / ".backups" / "backup.log"
    with log.open("a", encoding="utf-8") as handle:
        subprocess.run(python_script("backup-sqlite.py"), stdout=handle, stderr=subprocess.STDOUT, check=False)


def uninstall_launchd() -> None:
    if not PLIST.is_file():
        return
    uid = os.getuid()
    subprocess.run(["launchctl", "bootout", f"gui/{uid}/{LABEL}"], capture_output=True, check=False)
    subprocess.run(["launchctl", "unload", str(PLIST)], capture_output=True, check=False)
    PLIST.unlink(missing_ok=True)
    print(f"Odstránený launchd job: {LABEL}")


def crontab_text() -> str:
    if which("crontab") is None:
        return ""
    result = subprocess.run(["crontab", "-l"], capture_output=True, text=True, check=False)
    return result.stdout if result.returncode == 0 else ""


def write_crontab(text: str) -> None:
    subprocess.run(["crontab", "-"], input=text, text=True, check=True)


def uninstall_cron() -> None:
    if which("crontab") is None:
        return
    existing = crontab_text()
    if CRON_MARK not in existing:
        return
    kept = "\n".join(line for line in existing.splitlines() if CRON_MARK not in line)
    write_crontab(kept + ("\n" if kept else ""))
    print(f"Odstránený crontab riadok ({CRON_MARK})")


def install_launchd() -> None:
    PLIST.parent.mkdir(parents=True, exist_ok=True)
    (ROOT / ".backups").mkdir(parents=True, exist_ok=True)
    python = sys.executable
    PLIST.write_text(
        f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>{LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>{python}</string>
    <string>{BACKUP_SCRIPT}</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key>
    <integer>{HOUR}</integer>
    <key>Minute</key>
    <integer>{MINUTE}</integer>
  </dict>
  <key>WorkingDirectory</key>
  <string>{ROOT}</string>
  <key>StandardOutPath</key>
  <string>{ROOT}/.backups/backup.log</string>
  <key>StandardErrorPath</key>
  <string>{ROOT}/.backups/backup.log</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
    <key>SPST_BACKUP_KEEP_DAYS</key>
    <string>14</string>
  </dict>
</dict>
</plist>
""",
        encoding="utf-8",
    )
    uid = os.getuid()
    subprocess.run(["launchctl", "bootout", f"gui/{uid}/{LABEL}"], capture_output=True, check=False)
    loaded = subprocess.run(["launchctl", "bootstrap", f"gui/{uid}", str(PLIST)], capture_output=True, check=False)
    if loaded.returncode != 0:
        subprocess.run(["launchctl", "load", "-w", str(PLIST)], check=True)
    print(f"Nainštalovaný launchd: {PLIST}")
    print(f"Každý deň o {HOUR}:{MINUTE:02d} → {ROOT}/.backups/")


def install_cron() -> None:
    (ROOT / ".backups").mkdir(parents=True, exist_ok=True)
    python = sys.executable
    line = (
        f"{MINUTE} {HOUR} * * * SPST_BACKUP_KEEP_DAYS=14 {python} '{BACKUP_SCRIPT}' "
        f">> '{ROOT}/.backups/backup.log' 2>&1 {CRON_MARK}"
    )
    existing = crontab_text()
    kept = [row for row in existing.splitlines() if CRON_MARK not in row]
    kept.append(line)
    write_crontab("\n".join(kept) + "\n")
    print(f"Nainštalovaný crontab: {MINUTE} {HOUR} * * * (denne)")
    print(f"Zálohy → {ROOT}/.backups/")


def main() -> int:
    arg = sys.argv[1] if len(sys.argv) > 1 else ""
    if arg in {"-h", "--help"}:
        usage()
        return 0
    if arg == "--run-now":
        print("==> Manuálny backup teraz…")
        run_backup()
        print(f"Hotovo. Pozri {ROOT}/.backups/backup.log")
        return 0
    if arg == "--uninstall":
        if platform.system() == "Darwin":
            uninstall_launchd()
        uninstall_cron()
        return 0
    if arg:
        print(f"Neznámy argument: {arg}", file=sys.stderr)
        usage()
        return 1

    BACKUP_SCRIPT.chmod(BACKUP_SCRIPT.stat().st_mode | 0o111)

    if platform.system() == "Darwin":
        uninstall_cron()
        install_launchd()
    else:
        uninstall_launchd()
        install_cron()

    print()
    print("Test:  ./scripts/install-daily-backup.py --run-now")
    print("Stop:  ./scripts/install-daily-backup.py --uninstall")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
