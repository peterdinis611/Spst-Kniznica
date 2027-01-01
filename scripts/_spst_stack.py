"""Shared .NET service list + restart helpers for host scripts."""

from __future__ import annotations

import os
import signal
import subprocess
import time
from pathlib import Path

from _spst import ROOT, http_ok

DOTNET_SERVICES = (
    ("gateway", "GatewayService/GatewayService.csproj", "http://127.0.0.1:5200"),
    ("book", "BookService/BookService.csproj", "http://127.0.0.1:5203"),
    ("category", "CategoryService/CategoryService.csproj", "http://127.0.0.1:5204"),
    ("messaging", "MessagingService/MessagingService.csproj", "http://127.0.0.1:5205"),
    ("cache", "CacheService/CacheService.csproj", "http://127.0.0.1:5206"),
    ("author", "AuthorService/AuthorService.csproj", "http://127.0.0.1:5207"),
    ("booking", "BookingService/BookingService.csproj", "http://127.0.0.1:5208"),
    ("workers", "WorkersService/WorkersService.csproj", "http://127.0.0.1:5209"),
    ("auth", "AuthService/AuthService.csproj", "http://127.0.0.1:5210"),
    ("admin", "AdminService/AdminService.csproj", "http://127.0.0.1:5211"),
    ("email", "EmailService/EmailService.csproj", "http://127.0.0.1:5212"),
    ("roles", "RoleService/RoleService.csproj", "http://127.0.0.1:5213"),
    ("logs", "LogService/LogService.csproj", "http://127.0.0.1:5214"),
    ("analytics", "AnalyticsService/AnalyticsService.csproj", "http://127.0.0.1:5215"),
)

SERVICE_SHORT_NAMES = frozenset(name for name, _, _ in DOTNET_SERVICES)


def pid_alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    return True


def service_healthy(_name: str, listen: str) -> bool:
    return http_ok(f"{listen}/health", timeout=1.5)


def restart_dotnet_service(name: str, project: str, listen: str) -> None:
    pid_dir = ROOT / ".run" / "pids"
    log_dir = ROOT / ".run" / "logs"
    pidfile = pid_dir / f"{name}.pid"
    logfile = log_dir / f"{name}.log"
    project_dir = ROOT / "src" / Path(project).parent

    if pidfile.is_file():
        raw = pidfile.read_text(encoding="utf-8").strip()
        if raw.isdigit() and pid_alive(int(raw)):
            old = int(raw)
            try:
                os.kill(old, signal.SIGTERM)
            except OSError:
                pass
            time.sleep(0.5)
            if pid_alive(old):
                try:
                    os.kill(old, signal.SIGKILL)
                except OSError:
                    pass

    pid_dir.mkdir(parents=True, exist_ok=True)
    log_dir.mkdir(parents=True, exist_ok=True)
    print(f"  → restart {name} ({listen})")

    env = os.environ.copy()
    dotnet_env = env.get("ASPNETCORE_ENVIRONMENT", "Development")
    env["ASPNETCORE_ENVIRONMENT"] = dotnet_env
    env["ASPNETCORE_URLS"] = listen
    env["DOTNET_ENVIRONMENT"] = dotnet_env

    log_handle = logfile.open("a", encoding="utf-8")
    proc = subprocess.Popen(
        [
            "dotnet",
            "run",
            "--project",
            str(ROOT / "src" / project),
            "--no-build",
            "--no-launch-profile",
        ],
        cwd=project_dir,
        env=env,
        stdout=log_handle,
        stderr=subprocess.STDOUT,
        start_new_session=True,
    )
    pidfile.write_text(str(proc.pid), encoding="utf-8")


def resolve_services(short_names: list[str]) -> list[tuple[str, str, str]]:
    ordered: list[tuple[str, str, str]] = []
    wanted = set(short_names)
    for row in DOTNET_SERVICES:
        if row[0] in wanted:
            ordered.append(row)
    return ordered