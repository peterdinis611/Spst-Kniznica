"use client";

import { useEffect, useRef } from "react";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import { AdminEmptyState } from "@/components/admin/AdminEmptyState";
import { AdminErrorBanner } from "@/components/admin/AdminErrorBanner";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import { useAdminAlerts } from "@/hooks/use-admin-ops";
import { cn } from "@/lib/utils";

export function AlertsToolsPage() {
  const notify = useNotify();
  const { data, isFetching, isPending, dataUpdatedAt, refetch, error } =
    useAdminAlerts();
  const lastError = useRef<unknown>(null);

  useEffect(() => {
    if (!error || error === lastError.current) return;
    lastError.current = error;
    notify(error instanceof Error ? error.message : "Alerty sa nepodarilo načítať", {
      type: "error",
    });
  }, [error, notify]);

  const alerts = data?.alerts ?? [];

  return (
    <ToolShell
      title="Prevádzkové alerty"
      eyebrow="AdminService · /api/admin/alerts"
      lead="Súhrn mimo prevádzky, zlyhaných e-mailov, chýb v logoch a voľného disku. Health probe ostáva na samostatnej stránke."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs text-muted-foreground">
          {data
            ? `${data.alertCount} ${data.alertCount === 1 ? "alert" : "alertov"}`
            : isPending
              ? "Čakám na výsledky…"
              : "Zatiaľ prázdne"}
          {dataUpdatedAt ? (
            <span className="ml-2 tabular-nums">
              · {new Date(dataUpdatedAt).toLocaleTimeString("sk-SK")}
              {isFetching ? " · obnovujem…" : ""}
            </span>
          ) : null}
        </p>
        <Button
          variant="contained"
          color="secondary"
          disabled={isFetching}
          onClick={() => void refetch()}
          sx={{ borderRadius: 0 }}
        >
          {isFetching ? "Obnovujem…" : "Obnoviť"}
        </Button>
      </div>

      {error ? (
        <AdminErrorBanner
          message={error instanceof Error ? error.message : "Načítanie zlyhalo"}
        />
      ) : null}

      <ToolCard title="Aktuálne">
        {isPending && alerts.length === 0 ? (
          <AdminSkeleton variant="list" rows={4} />
        ) : alerts.length === 0 ? (
          <AdminEmptyState
            title="Ticho na pulte"
            description="Služby, e-maily, logy aj disk sú v poriadku."
          />
        ) : (
          <ul className="divide-y divide-rule dark:divide-white/10">
            {alerts.map((alert) => (
              <li
                key={`${alert.code}-${alert.source}-${alert.message}`}
                className="flex flex-wrap items-start justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="font-display text-lg text-ink">{alert.message}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {alert.source} · {alert.code}
                  </p>
                </div>
                <span
                  className={cn(
                    "font-mono text-[10px] tracking-[0.16em] uppercase",
                    alert.severity === "critical" ? "text-stair-2" : "text-sage",
                  )}
                >
                  {alert.severity === "critical" ? "kritické" : "upozornenie"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </ToolCard>
    </ToolShell>
  );
}
