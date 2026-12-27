#!/usr/bin/env python3
"""Static gate: Production appsettings must fail-closed on secrets/metrics/signing.

Does not need live secrets — catches overlay regressions in PR CI.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _spst import ROOT, Gate


def walk(node: object):
    if isinstance(node, dict):
        for key, value in node.items():
            yield key, value
            yield from walk(value)
    elif isinstance(node, list):
        for item in node:
            yield from walk(item)


def has_pair(data: object, key: str, expected: object) -> bool:
    return any(found == key and value == expected for found, value in walk(data))


def contains_text(data: object, needle: str) -> bool:
    if isinstance(data, dict):
        return any(contains_text(value, needle) for value in data.values())
    if isinstance(data, list):
        return any(contains_text(item, needle) for item in data)
    return isinstance(data, str) and needle in data


def main() -> int:
    gate = Gate()
    print("==> Production overlay hardening (static)")

    files = sorted((ROOT / "src").glob("*/appsettings.Production.json"))
    if not files:
        gate.warn("No appsettings.Production.json found")
        return 1

    for path in files:
        name = path.parent.name
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as error:
            gate.warn(f"{name}: invalid JSON ({error})")
            continue

        if has_pair(data, "AllowInsecureDefaultKey", True):
            gate.warn(f"{name}: AllowInsecureDefaultKey=true in Production overlay")
        if has_pair(data, "RequireSigning", False):
            gate.warn(f"{name}: RequireSigning=false in Production overlay")

        signing_ok = True
        enabled_ok = True
        for bus in ("Kafka", "RabbitMq"):
            block = data.get(bus) if isinstance(data, dict) else None
            if isinstance(block, dict) and block.get("RequireSigning") is not True:
                signing_ok = False
            if isinstance(block, dict) and block.get("Enabled") is not True:
                enabled_ok = False
        if not signing_ok:
            gate.warn(f"{name}: Kafka/RabbitMq RequireSigning must be true in Production overlay")
        if not enabled_ok:
            gate.warn(f"{name}: Kafka/RabbitMq Enabled must be true in Production overlay")

        if has_pair(data, "AllowMemoryFallback", True):
            gate.warn(f"{name}: AllowMemoryFallback=true in Production overlay")

        if not has_pair(data, "RequirePerServiceKeys", True):
            gate.warn(f"{name}: InternalApi:RequirePerServiceKeys is not true")
        else:
            gate.ok(f"{name} InternalApi:RequirePerServiceKeys")

        if not has_pair(data, "RequireKey", True):
            gate.warn(f"{name}: Metrics:RequireKey is not true")
        else:
            gate.ok(f"{name} Metrics:RequireKey")

        if has_pair(data, "BindLoopbackOnly", False):
            gate.warn(f"{name}: Network:BindLoopbackOnly=false (must be true for public internet)")
        elif contains_text(data, "0.0.0.0"):
            gate.warn(f"{name}: ListenUrl binds 0.0.0.0 (use 127.0.0.1)")
        elif has_pair(data, "BindLoopbackOnly", True):
            gate.ok(f"{name} Network:BindLoopbackOnly")
        else:
            gate.warn(f"{name}: missing Network:BindLoopbackOnly=true in Production overlay")

        if name == "EmailService" and not has_pair(data, "UseSsl", True):
            gate.warn("EmailService: Smtp:UseSsl is not true in Production overlay")

    print()
    if gate.failed:
        print("Production overlays failed hardening checks.", file=sys.stderr)
        return 1
    print("Production overlays: OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
