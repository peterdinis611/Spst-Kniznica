"""Shared helpers for SPST operational scripts."""

from __future__ import annotations

import json
import os
import re
import shutil
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = Path(__file__).resolve().parent

DEV_INTERNAL_KEY = "spst-dev-internal-key-change-me"
INTERNAL_API_HEADER = "X-Internal-Api-Key"

INTERNAL_SERVICES = (
    "AdminService",
    "AuthService",
    "AuthorService",
    "BookService",
    "BookingService",
    "CacheService",
    "CategoryService",
    "EmailService",
    "GatewayService",
    "LogService",
    "AnalyticsService",
    "MessagingService",
    "RoleService",
    "WorkersService",
)

PG_DATABASES = (
    "spst_book",
    "spst_booking",
    "spst_author",
    "spst_category",
    "spst_email",
    "spst_admin",
    "spst_auth",
    "spst_messaging",
    "spst_roles",
    "spst_logs",
    "spst_analytics",
)

BACKUP_DIR_RE = re.compile(r"^(sqlite|pg)-\d{8}-\d{6}$")


def python_script(name: str) -> list[str]:
    return [sys.executable, str(SCRIPTS / name)]


def load_env_file(path: Path) -> None:
    """Load KEY=VALUE pairs. File values override the current process environment."""
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[7:].strip()
        if "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        if not key:
            continue
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
            value = value[1:-1]
        elif " #" in value:
            value = value.split(" #", 1)[0].rstrip()
        os.environ[key] = value


def load_default_env() -> None:
    """Match the secrets gate: SPST_ENV_FILE, else .env.production, else .env."""
    override = os.environ.get("SPST_ENV_FILE", "")
    if override and Path(override).is_file():
        load_env_file(Path(override))
        return
    production = ROOT / ".env.production"
    if production.is_file():
        load_env_file(production)
        return
    local = ROOT / ".env"
    if local.is_file():
        load_env_file(local)


def incoming_key_for(service: str) -> str:
    return os.environ.get(f"InternalApi__IncomingKey_{service}", "")


def outbound_internal_key_for(target: str) -> str:
    """Key for host scripts calling a service internal API (matches BFF/script outbound rules)."""
    outbound = os.environ.get(f"InternalApi__OutboundKeys__{target}", "")
    if outbound:
        return outbound
    incoming = incoming_key_for(target)
    if incoming:
        return incoming
    shared = os.environ.get("InternalApi__SharedKey", "")
    if shared:
        return shared
    allow_insecure = os.environ.get("InternalApi__AllowInsecureDefaultKey", "").lower()
    if allow_insecure in {"true", "1", "yes"}:
        return DEV_INTERNAL_KEY
    dotnet_env = os.environ.get("ASPNETCORE_ENVIRONMENT", "Development")
    if dotnet_env == "Development":
        return DEV_INTERNAL_KEY
    return ""


def admin_service_base() -> str:
    return env_first(
        "Services__AdminService",
        "ADMIN_SERVICE_URL",
        default="http://127.0.0.1:5211",
    ).rstrip("/")


def post_internal_json(
    target: str,
    path: str,
    payload: dict,
    *,
    base_url: str | None = None,
    timeout: float = 12.0,
) -> tuple[int, bytes]:
    key = outbound_internal_key_for(target)
    base = (base_url or admin_service_base()).rstrip("/")
    normalized = path if path.startswith("/") else f"/{path}"
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    headers = {
        "Content-Type": "application/json",
        INTERNAL_API_HEADER: key,
    }
    return http_exchange(
        f"{base}{normalized}",
        timeout=timeout,
        method="POST",
        headers=headers,
        data=data,
    )


def env_first(*names: str, default: str = "") -> str:
    for name in names:
        value = os.environ.get(name)
        if value:
            return value
    return default


def which(command: str) -> str | None:
    return shutil.which(command)


def backup_keep_days() -> int:
    raw = os.environ.get("SPST_BACKUP_KEEP_DAYS", "14")
    return int(raw) if raw.isdigit() else 0


def prune_backup_dirs(backup_root: Path, prefix: str, keep_days: int) -> int:
    """Remove dated backup dirs (`sqlite-YYYYMMDD-HHMMSS` / `pg-…`). Named snapshots stay."""
    if keep_days <= 0 or not backup_root.is_dir():
        return 0
    cutoff = time.time() - keep_days * 86400
    pruned = 0
    for old in backup_root.iterdir():
        if not old.is_dir() or not BACKUP_DIR_RE.fullmatch(old.name):
            continue
        if not old.name.startswith(f"{prefix}-"):
            continue
        if old.stat().st_mtime < cutoff:
            shutil.rmtree(old)
            pruned += 1
    return pruned


def run(
    args: list[str],
    *,
    cwd: Path | None = None,
    env: dict[str, str] | None = None,
    check: bool = True,
    capture: bool = False,
) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        args,
        cwd=cwd,
        env=env,
        check=check,
        text=True,
        capture_output=capture,
    )


class Gate:
    def __init__(self) -> None:
        self.failed = False

    def warn(self, message: str) -> None:
        print(f"  ✗ {message}", file=sys.stderr)
        self.failed = True

    def ok(self, message: str) -> None:
        print(f"  ✓ {message}")

    def fail(self, message: str) -> None:
        self.warn(message)


def http_exchange(
    url: str,
    *,
    timeout: float,
    method: str = "GET",
    headers: dict[str, str] | None = None,
    data: bytes | None = None,
) -> tuple[int, bytes, dict[str, str]]:
    request = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers=headers or {},
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read() if method != "HEAD" else b""
            return response.status, body, {k.lower(): v for k, v in response.headers.items()}
    except urllib.error.HTTPError as error:
        body = error.read() if method != "HEAD" else b""
        headers_out = {k.lower(): v for k, v in error.headers.items()} if error.headers else {}
        return error.code, body, headers_out
    except (urllib.error.URLError, TimeoutError, OSError):
        return 0, b"", {}


def http_ok(url: str, *, timeout: float) -> bool:
    status, _, _ = http_exchange(url, timeout=timeout)
    return 200 <= status < 300


def redis_ping(host: str = "127.0.0.1", port: int = 6379, timeout: float = 1.0) -> bool:
    try:
        with socket.create_connection((host, port), timeout=timeout) as sock:
            sock.sendall(b"PING\r\n")
            return sock.recv(16).startswith(b"+PONG")
    except OSError:
        return False
