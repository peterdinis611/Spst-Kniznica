"use client";

import { useCallback, useEffect, useState } from "react";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { adminHttp } from "@/lib/admin/http";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";

type OutboxRow = {
  id: string;
  eventType: string;
  createdAt: string;
  attemptCount: number;
  lastError?: string | null;
  state: string;
};

type OutboxBoard = {
  pendingCount: number;
  deadLetterCount: number;
  processedCount: number;
  maxAttempts: number;
  pending: OutboxRow[];
  deadLetter: OutboxRow[];
};

export function OutboxToolsPage() {
  const notify = useNotify();
  const [board, setBoard] = useState<OutboxBoard | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setBoard(await adminHttp<OutboxBoard>("/api/bookings/outbox"));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Outbox sa nepodarilo načítať", {
        type: "error",
      });
    }
  }, [notify]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function retry(id?: string) {
    setBusy(true);
    try {
      const result = await adminHttp<{ reset: number }>(
        id ? `/api/bookings/outbox/${id}/retry` : "/api/bookings/outbox/retry",
        { method: "POST" },
      );
      notify(`Znova zaradené: ${result.reset}`, { type: "success" });
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Retry zlyhal", { type: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolShell
      title="Outbox a dead-letter"
      eyebrow="BookingService · /api/bookings/outbox"
      lead="Nepublikované integračné udalosti. Payload ostáva na serveri — tu vidíš typ, pokusy a chybu."
    >
      {!board ? (
        <AdminSkeleton variant="panel" rows={5} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <ToolCard title="Čaká">
              <p className="font-display text-3xl tabular-nums text-ink">
                {board.pendingCount}
              </p>
            </ToolCard>
            <ToolCard title="Dead-letter">
              <p className="font-display text-3xl tabular-nums text-stair-2">
                {board.deadLetterCount}
              </p>
            </ToolCard>
            <ToolCard title="Spracované">
              <p className="font-display text-3xl tabular-nums text-sage">
                {board.processedCount}
              </p>
            </ToolCard>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outlined" onClick={() => void load()} sx={{ borderRadius: 0 }}>
              Obnoviť
            </Button>
            <Button
              variant="contained"
              color="secondary"
              disabled={busy || board.deadLetterCount === 0}
              onClick={() => void retry()}
              sx={{ borderRadius: 0 }}
            >
              Znova zaradiť dead-letter
            </Button>
          </div>
          <OutboxList
            title="Dead-letter"
            rows={board.deadLetter}
            onRetry={(id) => void retry(id)}
            busy={busy}
          />
          <OutboxList title="Čakajúce" rows={board.pending} />
        </>
      )}
    </ToolShell>
  );
}

function OutboxList({
  title,
  rows,
  onRetry,
  busy,
}: {
  title: string;
  rows: OutboxRow[];
  onRetry?: (id: string) => void;
  busy?: boolean;
}) {
  return (
    <ToolCard title={`${title} · ${rows.length}`}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Prázdne</p>
      ) : (
        <ul className="divide-y divide-rule dark:divide-white/10">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="font-mono text-sm text-ink">{row.eventType}</p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {row.id} · pokusy {row.attemptCount} ·{" "}
                  {new Date(row.createdAt).toLocaleString("sk-SK")}
                </p>
                {row.lastError ? (
                  <p className="mt-1 text-xs text-stair-2">{row.lastError}</p>
                ) : null}
              </div>
              {onRetry ? (
                <Button
                  size="small"
                  disabled={busy}
                  onClick={() => onRetry(row.id)}
                  sx={{ borderRadius: 0 }}
                >
                  Retry
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </ToolCard>
  );
}
