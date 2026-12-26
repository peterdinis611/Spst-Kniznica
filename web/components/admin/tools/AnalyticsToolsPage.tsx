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

export function AnalyticsToolsPage() {
  const notify = useNotify();
  const [days, setDays] = useState<(typeof WINDOWS)[number]>(14);
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = await adminHttp<AnalyticsSummary>(
        adminQuery("/api/admin/analytics", { days }),
      );
      setData(summary);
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

  const maxDay = useMemo(
    () => Math.max(1, ...(data?.daily.map((item) => item.pageViews) ?? [1])),
    [data],
  );

  return (
    <ToolShell
      title="Analytika webu"
      eyebrow="AdminService · /api/admin/analytics"
      lead="Vlastné meranie verejného katalógu: zobrazenia, vyhľadávania a detaily kníh. IP adresa sa neukladá, admin a API sa nesledujú."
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
      ) : data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ["Zobrazenia", data.pageViews],
                ["Návštevníci", data.uniqueVisitors],
                ["Vyhľadávania", data.searches],
                ["Detaily kníh", data.bookViews],
              ] as const
            ).map(([label, value]) => (
              <ToolCard key={label} title={label}>
                <p className="font-display text-3xl tabular-nums tracking-tight text-ink">
                  {value}
                </p>
              </ToolCard>
            ))}
          </div>

          <ToolCard title={`Priebeh · ${data.days} dní`}>
            {data.daily.every((item) => item.pageViews === 0) ? (
              <p className="text-sm text-muted-foreground">
                V období zatiaľ nie sú žiadne záznamy.
              </p>
            ) : (
              <ul className="space-y-2">
                {data.daily.map((item) => (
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
                rows={data.topPaths}
                empty="Zatiaľ žiadne zobrazenia."
              />
            </ToolCard>
            <ToolCard title="Najhľadanejšie výrazy">
              <CountList
                rows={data.topQueries}
                empty="Zatiaľ žiadne vyhľadávania."
              />
            </ToolCard>
            <ToolCard title="Najotváranejšie knihy">
              <CountList
                rows={data.topBooks}
                empty="Zatiaľ žiadne detaily kníh."
              />
            </ToolCard>
            <ToolCard title="Odkiaľ prišli">
              <CountList
                rows={data.topReferrers}
                empty="Žiadne externé odkazy."
              />
            </ToolCard>
          </div>
        </>
      ) : null}
    </ToolShell>
  );
}
