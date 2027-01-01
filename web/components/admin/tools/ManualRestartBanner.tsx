"use client";

import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ALLOWED = new Set([
  "gateway",
  "book",
  "category",
  "messaging",
  "cache",
  "author",
  "booking",
  "workers",
  "auth",
  "admin",
  "email",
  "roles",
  "logs",
  "analytics",
]);

function parseRestartParam(raw: string | null): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(/[,\s]+/)
    .map((part) => part.trim().toLowerCase())
    .filter((part) => ALLOWED.has(part));
}

export function ManualRestartBanner() {
  const [searchParams] = useSearchParams();
  const services = useMemo(
    () => parseRestartParam(searchParams.get("restart")),
    [searchParams],
  );

  const command = useMemo(() => {
    if (services.length === 0) return "";
    return `./scripts/restart-services.py ${services.join(" ")}`;
  }, [services]);

  const copyCommand = useCallback(async () => {
    if (!command) return;
    try {
      await navigator.clipboard.writeText(command);
    } catch {
      // ignore — admin can select manually
    }
  }, [command]);

  if (services.length === 0) return null;

  return (
    <div
      role="status"
      className={cn(
        "mb-6 border border-rule border-l-4 border-l-accent bg-surface-raised px-4 py-3",
      )}
    >
      <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-accent uppercase">
        Watchdog · manuálny reštart
      </p>
      <p className="mt-1 text-sm leading-snug text-ink/90">
        Automatický reštart týchto služieb zlyhal:{" "}
        <span className="font-medium text-ink">{services.join(", ")}</span>.
        Prihlás sa na server (SSH), prejdi do koreňa repa a spusti:
      </p>
      <pre
        className="mt-3 overflow-x-auto border border-rule bg-paper px-3 py-2 font-mono text-[12px] leading-relaxed text-ink"
      >
        {command}
      </pre>
      <p className="mt-2 text-[12px] text-muted-foreground">
        Produkcia: typicky{" "}
        <span className="font-mono text-ink/80">/opt/spst-kniznica</span>. Potom
        obnovte túto stránku a overte /health.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3 rounded-none"
        onClick={() => {
          void copyCommand();
        }}
      >
        Skopírovať príkaz
      </Button>
    </div>
  );
}