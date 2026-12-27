"use client";

import { useMemo } from "react";
import { useTheme } from "@mui/material/styles";
import { barY, defineChart } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";

type ServiceRow = {
  name: string;
  healthy: boolean;
  degraded?: boolean;
  status: string;
  latencyMs?: number | null;
  readyLatencyMs?: number | null;
};

type AdminHealthChartProps = {
  services: ServiceRow[];
  healthyCount: number;
  degradedCount?: number;
  unhealthyCount: number;
};

function shortName(name: string) {
  return name.replace(/Service$/i, "").replace(/Gateway/i, "Gateway");
}

export function AdminHealthChart({
  services,
  healthyCount,
  degradedCount = 0,
  unhealthyCount,
}: AdminHealthChartProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const ok = isDark ? "#8fb896" : "#4d7356";
  const warn = isDark ? "#e0a36a" : "#c97d4a";
  const down = isDark ? "#ff7a59" : "#b42318";

  const rows = useMemo(
    () =>
      services.map((service) => ({
        name: shortName(service.name),
        latency: Math.max(service.latencyMs ?? 0, service.readyLatencyMs ?? 0),
        tone: service.degraded ? "degraded" : service.healthy ? "ok" : "down",
        status: service.status,
      })),
    [services],
  );

  const summary = useMemo(
    () => [
      { label: "V poriadku", count: healthyCount },
      { label: "Degradované", count: degradedCount },
      { label: "Nefunguje", count: unhealthyCount },
    ],
    [healthyCount, degradedCount, unhealthyCount],
  );

  const serviceChart = useMemo(
    () =>
      defineChart({
        marks: [
          barY(rows, {
            x: "name",
            y: "latency",
            fill: (d) =>
              d.tone === "ok" ? ok : d.tone === "degraded" ? warn : down,
          }),
        ],
        scales: {
          x: {
            scale: () => scaleBand().padding(0.32),
            axis: {
              ticks: {
                format: (value) => String(value),
              },
            },
          },
          y: {
            scale: scaleLinear,
            nice: true,
            grid: true,
            axis: {
              label: "ms",
            },
          },
        },
        tooltip,
      }),
    [rows, ok, warn, down],
  );

  const summaryChart = useMemo(
    () =>
      defineChart({
        marks: [
          barY(summary, {
            x: "label",
            y: "count",
            fill: (d) =>
              d.label === "V poriadku"
                ? ok
                : d.label === "Degradované"
                  ? warn
                  : down,
          }),
        ],
        scales: {
          x: {
            scale: () => scaleBand().padding(0.4),
          },
          y: {
            scale: scaleLinear,
            nice: true,
            grid: true,
            axis: { label: "Počet" },
          },
        },
        tooltip,
      }),
    [summary, ok, warn, down],
  );

  if (services.length === 0) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(11rem,0.45fr)]">
      <section className="border border-rule bg-card/80 p-4 dark:border-white/10 dark:bg-paper-deep/80">
        <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
          Odozva služieb
        </p>
        <div className="mt-3 min-h-[200px]">
          <Chart
            definition={serviceChart}
            height={200}
            ariaLabel="Odozva mikroslužieb v milisekundách"
          />
        </div>
      </section>
      <section className="border border-rule bg-card/80 p-4 dark:border-white/10 dark:bg-paper-deep/80">
        <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
          Súhrn
        </p>
        <div className="mt-3 min-h-[200px]">
          <Chart
            definition={summaryChart}
            height={200}
            ariaLabel="Počet služieb v poriadku, degradovaných a mimo prevádzky"
          />
        </div>
        <dl className="mt-2 flex gap-4 font-mono text-[11px] tracking-wide text-muted-foreground">
          <div>
            <dt className="uppercase opacity-70">V poriadku</dt>
            <dd className="text-lg text-sage tabular-nums">{healthyCount}</dd>
          </div>
          <div>
            <dt className="uppercase opacity-70">Degrad.</dt>
            <dd className="text-lg text-stair-1 tabular-nums">{degradedCount}</dd>
          </div>
          <div>
            <dt className="uppercase opacity-70">Nefunguje</dt>
            <dd className="text-lg text-stair-2 tabular-nums">{unhealthyCount}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
