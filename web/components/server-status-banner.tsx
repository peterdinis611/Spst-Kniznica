"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Gauge, RefreshCw, WifiOff } from "@/components/icons";
import type { PublicStackLevel, PublicStackStatus } from "@/lib/ops/stack-status";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const POLL_MS = 8_000;
const TIMEOUT_MS = 4_000;

type Reachability = "unknown" | PublicStackLevel;

async function probeStackStatus(): Promise<PublicStackStatus> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch("/api/ops/stack-status", {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) {
      return {
        level: "offline",
        label: "Odpojené",
        userMessage:
          "Nepodarilo sa overiť stav servera. Skús obnoviť stránku o chvíľu.",
        checkedAt: new Date().toISOString(),
      };
    }
    return (await response.json()) as PublicStackStatus;
  } catch {
    return {
      level: "offline",
      label: "Odpojené",
      userMessage:
        "Knižničný server je dočasne nedostupný. Katalóg a výpožičky nemusia fungovať.",
      checkedAt: new Date().toISOString(),
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export function ServerStatusBanner() {
  const [level, setLevel] = useState<Reachability>("unknown");
  const [detail, setDetail] = useState<Pick<PublicStackStatus, "label" | "userMessage">>(
    { label: "Odpojené", userMessage: "" },
  );
  const [checking, setChecking] = useState(false);
  const mounted = useRef(true);

  const check = useCallback(async () => {
    setChecking(true);
    const status = await probeStackStatus();
    if (!mounted.current) return;
    setLevel(status.level);
    setDetail({ label: status.label, userMessage: status.userMessage });
    setChecking(false);
  }, []);

  useEffect(() => {
    mounted.current = true;
    const startId = window.setTimeout(() => {
      void check();
    }, 600);

    const id = window.setInterval(() => {
      void check();
    }, POLL_MS);

    const onOnline = () => {
      void check();
    };
    const onOffline = () => {
      setLevel("offline");
      setDetail({
        label: "Odpojené",
        userMessage:
          "Strata sieťového pripojenia. Po návrate online overíme stav knižnice.",
      });
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      mounted.current = false;
      window.clearTimeout(startId);
      window.clearInterval(id);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [check]);

  if (level === "unknown" || level === "online") return null;

  const degraded = level === "degraded";

  return (
    <div
      role="alert"
      aria-live={degraded ? "polite" : "assertive"}
      className={cn(
        "sticky top-0 z-50 border-b border-rule text-paper",
        degraded ? "bg-surface-raised text-ink" : "bg-surface-inverse",
      )}
    >
      <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 md:px-8">
        <p className="min-w-0 text-[12px] leading-snug break-words sm:text-[13px]">
          <span
            className={cn(
              "mr-2 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.18em] uppercase",
              degraded ? "text-ink" : "text-accent",
            )}
          >
            {degraded ? (
              <Gauge className="size-3.5 shrink-0" strokeWidth={2} aria-hidden />
            ) : (
              <WifiOff className="size-3.5 shrink-0" strokeWidth={2} aria-hidden />
            )}
            {detail.label}
          </span>
          <span className={cn(degraded ? "text-ink/85" : "text-paper/85")}>
            {detail.userMessage}
          </span>
        </p>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            href="/503"
            className={cn(
              "text-[12px] font-medium underline-offset-2 hover:underline",
              degraded ? "text-ink/80 hover:text-ink" : "text-paper/80 hover:text-paper",
            )}
          >
            Viac info
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              "h-8 rounded-none px-3",
              degraded
                ? "border-rule bg-transparent text-ink hover:bg-ink/5"
                : "border-paper/30 bg-transparent text-paper hover:bg-paper/10 hover:text-paper",
            )}
            onClick={() => {
              void check();
            }}
            disabled={checking}
          >
            <RefreshCw
              className={cn("size-3.5", checking && "animate-spin")}
              strokeWidth={1.8}
              aria-hidden
            />
            Skúsiť znova
          </Button>
        </div>
      </div>
    </div>
  );
}