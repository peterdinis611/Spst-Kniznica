"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import { AdminErrorBanner } from "@/components/admin/AdminErrorBanner";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import { adminHttp, adminQuery } from "@/lib/admin/http";

type CountRow = { key: string; count: number };
type DayRow = { day: string; pageViews: number; visitors: number };

type AnalyticsSummary = {
  days: number;
  pageViews: number;
  uniqueVisitors: number;
  searches: number;
  bookViews: number;
  topPaths: CountRow[];
  topBooks: CountRow[];
  topQueries: CountRow[];
  topReferrers: CountRow[];
  daily: DayRow[];
};

type ServiceHealth = {
  name: string;
  url: string;
  healthy: boolean;
  degraded: boolean;
  status: string;
  latencyMs?: number | null;
  httpTotal?: number | null;
  http5xx?: number | null;
  httpAvgDurationMs?: number | null;
  workingSetBytes?: number | null;
  uptimeSeconds?: number | null;
};

type AnalyticsOverview = {
  generatedAt: string;
  days: number;
  healthyCount: number;
  degradedCount: number;
  unhealthyCount: number;
  httpTotal: number;
  http5xx: number;
  services: ServiceHealth[];
  web: AnalyticsSummary;
};

const WINDOWS = [7, 14, 30] as const;

function CountList({
  rows,
  empty,
}: {
  rows: CountRow[];
  empty: string;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  }

  return (
    <ol className="divide-y divide-rule dark:divide-white/10">
      {rows.map((row, index) => (
        <li
          key={row.key}
          className="flex items-baseline justify-between gap-3 py-2"
        >
          <span className="min-w-0 truncate text-sm text-ink">
            <span className="mr-2 font-mono text-[11px] text-muted-foreground">
              {String(index + 1).padStart(2, "0")}
            </span>
            {row.key}
          </span>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {row.count}
          </span>
        </li>
      ))}
    </ol>
  );
}

function formatBytes(value?: number | null): string {
  if (!value || value <= 0) return "—";
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function statusTone(service: ServiceHealth): string {
  if (service.healthy) return "text-sage";
  if (service.degraded) return "text-stair-2";
  return "text-stair-2";
}

export function AnalyticsToolsPage() {
  const notify = useNotify();
  const [days, setDays] = useState<(typeof WINDOWS)[number]>(14);
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await adminHttp<AnalyticsOverview>(
        adminQuery("/api/analytics", { days }),
      );
      setData(overview);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Analytiku sa nepodarilo načítať";
      setError(message);
      notify(message, { type: "error" });
    } finally {
      setLoading(false);
    }
  }, [days, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const web = data?.web ?? null;
  const maxDay = useMemo(
    () => Math.max(1, ...(web?.daily.map((item) => item.pageViews) ?? [1])),
    [web],
  );

  return (
    <ToolShell
      title="Analytika aplikácie"
      eyebrow="AnalyticsService · /api/analytics"
      lead="Stav mikroslužieb, HTTP prevádzka a meranie verejného katalógu. IP adresa sa neukladá, admin a API sa nesledujú."
    >
      <div className="flex flex-wrap items-center gap-2">
        {WINDOWS.map((window) => (
          <Button
            key={window}
            variant={days === window ? "contained" : "outlined"}
            color="secondary"
            size="small"
            onClick={() => setDays(window)}
            sx={{ borderRadius: 0 }}
          >
            {window} dní
          </Button>
        ))}
        <Button
          variant="outlined"
          size="small"
          disabled={loading}
          onClick={() => void load()}
          sx={{ borderRadius: 0 }}
        >
          {loading ? "Načítavam…" : "Obnoviť"}
        </Button>
      </div>

      {error ? <AdminErrorBanner message={error} /> : null}

      {loading && !data ? (
        <AdminSkeleton variant="panel" rows={4} />
      ) : data && web ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ["Zdravé služby", data.healthyCount],
                ["Degradované", data.degradedCount],
                ["HTTP požiadavky", data.httpTotal],
                ["HTTP 5xx", data.http5xx],
              ] as const
            ).map(([label, value]) => (
              <ToolCard key={label} title={label}>
                <p className="font-display text-3xl tabular-nums tracking-tight text-ink">
                  {value}
                </p>
              </ToolCard>
            ))}
          </div>

          <ToolCard title="Analýza služieb">
            <ul className="divide-y divide-rule dark:divide-white/10">
              {data.services.map((service) => (
                <li
                  key={service.name}
                  className="grid gap-1 py-2 sm:grid-cols-[minmax(0,1.4fr)_auto_auto_auto] sm:items-baseline sm:gap-4"
                >
                  <span className="min-w-0 truncate text-sm text-ink">
                    {service.name}
                    <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                      {service.latencyMs != null ? `${service.latencyMs} ms` : "—"}
                    </span>
                  </span>
                  <span className={`font-mono text-[11px] uppercase ${statusTone(service)}`}>
                    {service.status}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {service.httpTotal ?? "—"} req
                    {service.http5xx ? ` · ${service.http5xx} 5xx` : ""}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {formatBytes(service.workingSetBytes)}
                  </span>
                </li>
              ))}
            </ul>
          </ToolCard>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ["Zobrazenia", web.pageViews],
                ["Návštevníci", web.uniqueVisitors],
                ["Vyhľadávania", web.searches],
                ["Detaily kníh", web.bookViews],
              ] as const
            ).map(([label, value]) => (
              <ToolCard key={label} title={label}>
                <p className="font-display text-3xl tabular-nums tracking-tight text-ink">
                  {value}
                </p>
              </ToolCard>
            ))}
          </div>

          <ToolCard title={`Priebeh · ${web.days} dní`}>
            {web.daily.every((item) => item.pageViews === 0) ? (
              <p className="text-sm text-muted-foreground">
                V období zatiaľ nie sú žiadne záznamy.
              </p>
            ) : (
              <ul className="space-y-2">
                {web.daily.map((item) => (
                  <li key={item.day}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-mono text-[11px] text-ink">
                        {item.day}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        {item.pageViews} zobrazení · {item.visitors} návštevníkov
                      </span>
                    </div>
                    <div className="mt-1 h-[3px] bg-rule/60 dark:bg-white/10">
                      <span
                        className="block h-full bg-sage"
                        style={{
                          width: `${(item.pageViews / maxDay) * 100}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ToolCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <ToolCard title="Najčastejšie cesty">
              <CountList
                rows={web.topPaths}
                empty="Zatiaľ žiadne zobrazenia."
              />
            </ToolCard>
            <ToolCard title="Najhľadanejšie výrazy">
              <CountList
                rows={web.topQueries}
                empty="Zatiaľ žiadne vyhľadávania."
              />
            </ToolCard>
            <ToolCard title="Najotváranejšie knihy">
              <CountList
                rows={web.topBooks}
                empty="Zatiaľ žiadne detaily kníh."
              />
            </ToolCard>
            <ToolCard title="Odkiaľ prišli">
              <CountList
                rows={web.topReferrers}
                empty="Žiadne externé odkazy."
              />
            </ToolCard>
          </div>
        </>
      ) : null}
    </ToolShell>
  );
}
