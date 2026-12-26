"use client";

import { useMemo } from "react";
import { useTheme } from "@mui/material/styles";
import { barY, defineChart } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";
import type { AdminAlertOverview } from "@/lib/admin/staff-ops";
import {
  formatAlertBytes,
  formatAlertPercent,
} from "@/lib/admin/staff-ops";

export function AlertsCharts({
  overview,
  diskAlert,
}: {
  overview: AdminAlertOverview;
  diskAlert: boolean;
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const ink = isDark ? "#f7ecdc" : "#0e1a24";
  const sage = isDark ? "#8fb896" : "#4d7356";
  const crit = isDark ? "#ff7a59" : "#b42318";

  const hourRows = useMemo(
    () =>
      (overview.errorsByHour ?? []).map((point) => ({
        label: point.at
          ? new Date(point.at).toLocaleTimeString("sk-SK", {
              hour: "2-digit",
              minute: "2-digit",
            })
          : point.label,
        count: point.count,
      })),
    [overview.errorsByHour],
  );

  const sourceRows = useMemo(
    () =>
      (overview.errorsBySource ?? []).map((point) => ({
        label: point.label,
        count: point.count,
      })),
    [overview.errorsBySource],
  );

  const hourChart = useMemo(
    () =>
      defineChart({
        marks: [
          barY(hourRows, {
            x: "label",
            y: "count",
            fill: (d) => (d.count > 0 ? crit : sage),
          }),
        ],
        scales: {
          x: {
            scale: () => scaleBand().padding(0.22),
            axis: {
              ticks: {
                format: (value) => {
                  const label = String(value);
                  const hour = Number.parseInt(label.slice(0, 2), 10);
                  return Number.isFinite(hour) && hour % 3 === 0 ? label : "";
                },
              },
            },
          },
          y: {
            scale: scaleLinear,
            nice: true,
            grid: true,
            axis: { label: "Chyby" },
          },
        },
        tooltip,
      }),
    [hourRows, crit, sage],
  );

  const sourceMax = Math.max(1, ...sourceRows.map((row) => row.count));

  const freeRatio = overview.diskFreeRatio;
  const usedRatio = freeRatio == null ? null : 1 - freeRatio;
  const warningUsed = 1 - overview.minFreeDiskRatio;
  const criticalUsed = 1 - overview.criticalFreeDiskRatio;

  return (
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      {hourRows.length > 0 ? (
        <section className="min-w-0 self-start border border-rule bg-card/80 p-4 dark:border-white/10 dark:bg-paper-deep/80">
          <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
            Chyby za posledných 24 hodín
          </p>
          <div className="mt-3 h-[220px]">
            <Chart
              definition={hourChart}
              height={220}
              ariaLabel="Počet chybových záznamov po hodinách"
            />
          </div>
        </section>
      ) : null}

      <div className="grid min-w-0 gap-4">
        {sourceRows.length > 0 ? (
          <section className="min-w-0 border border-rule bg-card/80 p-4 dark:border-white/10 dark:bg-paper-deep/80">
            <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
              Chyby podľa služby
            </p>
            <ul className="mt-4 space-y-2.5" aria-label="Počet chybových záznamov podľa služby">
              {sourceRows.map((row) => (
                <li key={row.label} className="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)_2rem] items-center gap-2">
                  <span className="truncate font-mono text-[11px] tracking-[0.08em] text-ink uppercase">
                    {row.label}
                  </span>
                  <span className="h-3 min-w-0 bg-rule dark:bg-white/10">
                    <span
                      className="block h-full"
                      style={{
                        width: `${Math.max(6, Math.round((row.count / sourceMax) * 100))}%`,
                        background: crit,
                      }}
                    />
                  </span>
                  <span className="text-right font-mono text-[11px] tabular-nums text-ink">
                    {row.count}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="min-w-0 border border-rule bg-card/80 p-4 dark:border-white/10 dark:bg-paper-deep/80">
          <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
            Obsadenie disku {overview.diskName ?? ""}
          </p>
          {usedRatio == null ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Kapacita zväzku nie je k dispozícii.
            </p>
          ) : (
            <>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <p
                  className="font-display text-[clamp(2rem,5vw,2.8rem)] leading-none tracking-tight whitespace-nowrap"
                  style={{ color: diskAlert ? crit : sage }}
                >
                  {formatAlertPercent(usedRatio)}
                </p>
                <p className="text-sm break-words text-muted-foreground sm:text-right">
                  voľné {formatAlertPercent(freeRatio ?? 0)}
                  {overview.diskFreeBytes != null && overview.diskTotalBytes != null
                    ? ` · ${formatAlertBytes(overview.diskFreeBytes)} z ${formatAlertBytes(overview.diskTotalBytes)}`
                    : ""}
                </p>
              </div>
              <div
                className="relative mt-4 h-4 w-full bg-rule dark:bg-white/10"
                role="meter"
                aria-label="Obsadenie disku"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(usedRatio * 100)}
              >
                <div
                  className="h-full"
                  style={{
                    width: `${Math.max(2, Math.round(usedRatio * 100))}%`,
                    background: diskAlert ? crit : sage,
                  }}
                />
                <span
                  className="absolute top-[-5px] h-[26px] w-px"
                  style={{
                    left: `${Math.round(warningUsed * 100)}%`,
                    background: ink,
                  }}
                  title={`Varovanie pri ${formatAlertPercent(overview.minFreeDiskRatio)} voľných`}
                />
                <span
                  className="absolute top-[-5px] h-[26px] w-px"
                  style={{
                    left: `${Math.round(criticalUsed * 100)}%`,
                    background: crit,
                  }}
                  title={`Kritické pri ${formatAlertPercent(overview.criticalFreeDiskRatio)} voľných`}
                />
              </div>
              <p className="mt-3 font-mono text-[11px] text-muted-foreground">
                Čiara varovania pri {formatAlertPercent(warningUsed)} obsadení ·
                kritická pri {formatAlertPercent(criticalUsed)}
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
