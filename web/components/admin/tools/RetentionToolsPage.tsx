"use client";

import { useCallback, useEffect, useState } from "react";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { AdminErrorBanner } from "@/components/admin/AdminErrorBanner";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import type {
  ApplicationLogStats,
  PurgeResult,
} from "@/lib/admin/staff-ops";
import {
  clampKeepDays,
  fetchLogStats,
  purgeAnalytics,
  purgeAuditLogs,
  purgeEmails,
  purgeLogs,
} from "@/lib/admin/staff-ops";

type Target = "logs" | "audit" | "emails" | "analytics";

const TARGETS: Array<{
  id: Target;
  title: string;
  path: string;
  run: (keepDays: number) => Promise<PurgeResult>;
}> = [
  {
    id: "logs",
    title: "Aplikačné logy",
    path: "POST /api/logs/purge",
    run: purgeLogs,
  },
  {
    id: "audit",
    title: "Audit",
    path: "POST /api/admin/audit-logs/purge",
    run: purgeAuditLogs,
  },
  {
    id: "emails",
    title: "E-maily",
    path: "POST /api/emails/purge",
    run: purgeEmails,
  },
  {
    id: "analytics",
    title: "Analytika",
    path: "POST /api/analytics/purge",
    run: purgeAnalytics,
  },
];

export function RetentionToolsPage() {
  const notify = useNotify();
  const [keepDays, setKeepDays] = useState(90);
  const [busy, setBusy] = useState<Target | null>(null);
  const [stats, setStats] = useState<ApplicationLogStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<Partial<Record<Target, PurgeResult>>>({});

  const loadStats = useCallback(async () => {
    try {
      setStats(await fetchLogStats());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Štatistiky logov zlyhali");
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  async function run(target: (typeof TARGETS)[number]) {
    const days = clampKeepDays(keepDays);
    if (
      !window.confirm(
        `Zmazať ${target.title.toLowerCase()} staršie ako ${days} dní?`,
      )
    ) {
      return;
    }
    setBusy(target.id);
    try {
      const result = await target.run(days);
      setLast((prev) => ({ ...prev, [target.id]: result }));
      notify(`${target.title}: zmazaných ${result.deleted}`, { type: "success" });
      if (target.id === "logs") await loadStats();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Purge zlyhal", {
        type: "error",
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <ToolShell
      title="Retencia dát"
      eyebrow="Log / Admin / Email / Analytics · purge"
      lead="Manuálne zmazanie starých logov, auditu, e-mailov a analytiky. Služby to robia aj samy podľa Retention:KeepDays."
    >
      {error ? <AdminErrorBanner message={error} /> : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <ToolCard title="Logy spolu">
          <p className="font-display text-3xl tabular-nums text-ink">
            {stats?.total ?? "—"}
          </p>
        </ToolCard>
        <ToolCard title="Za 24 h">
          <p className="font-display text-3xl tabular-nums text-ink">
            {stats?.last24Hours ?? "—"}
          </p>
        </ToolCard>
        <ToolCard title="Chyby 24 h">
          <p className="font-display text-3xl tabular-nums text-stair-2">
            {stats?.errorsLast24Hours ?? "—"}
          </p>
        </ToolCard>
      </div>

      <ToolCard title="Ponechať dní">
        <div className="flex flex-wrap items-end gap-3">
          <TextField
            size="small"
            type="number"
            label="KeepDays"
            value={keepDays}
            onChange={(event) => setKeepDays(Number(event.target.value))}
            helperText="7–3650, predvolene 90"
            sx={{ width: 160, "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
          />
        </div>
      </ToolCard>

      <div className="grid gap-3 lg:grid-cols-2">
        {TARGETS.map((target) => (
          <ToolCard key={target.id} title={target.title}>
            <p className="font-mono text-[11px] text-muted-foreground">{target.path}</p>
            {last[target.id] ? (
              <p className="mt-2 font-mono text-xs tabular-nums text-sage">
                zmazaných {last[target.id]?.deleted} · ponechaných{" "}
                {last[target.id]?.keepDays} dní
              </p>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Ešte nespustené v tejto relácii.
              </p>
            )}
            <Button
              className="mt-3"
              variant="outlined"
              color="primary"
              disabled={busy !== null}
              onClick={() => void run(target)}
              sx={{ borderRadius: 0 }}
            >
              {busy === target.id ? "Mažem…" : "Purge"}
            </Button>
          </ToolCard>
        ))}
      </div>
    </ToolShell>
  );
}
