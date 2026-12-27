"use client";

import { useMemo, useState } from "react";
import { Link as RaLink } from "react-router-dom";
import type { ServiceHealth } from "@/lib/admin/ops";
import {
  filterServices,
  formatBytes,
  formatLatency,
  formatUptime,
  hopLabel,
  isSlowService,
  logsFilterHref,
  serviceStatusLabel,
  serviceTone,
  sortServicesForOps,
  worstLatencyMs,
} from "@/lib/admin/service-health";
import type { ServiceFilter } from "@/lib/admin/service-health";
import { cn } from "@/lib/utils";

const FILTERS: Array<{ id: ServiceFilter; label: string }> = [
  { id: "all", label: "Všetky" },
  { id: "problems", label: "Problémy" },
  { id: "slow", label: "Pomalé" },
];

function shortName(name: string) {
  return name.replace(/Service$/i, "");
}

function toneRail(tone: ReturnType<typeof serviceTone>) {
  if (tone === "ok") return "before:bg-sage";
  if (tone === "degraded") return "before:bg-stair-1";
  return "before:bg-stair-2";
}

function toneText(tone: ReturnType<typeof serviceTone>) {
  if (tone === "ok") return "text-sage";
  if (tone === "degraded") return "text-stair-1";
  return "text-stair-2";
}

export function ServiceHealthBoard({
  services,
  healthyCount,
  degradedCount = 0,
  unhealthyCount,
  generatedAt,
  dataUpdatedAt,
  isFetching = false,
  isAdmin = true,
  onRefresh,
}: {
  services: ServiceHealth[];
  healthyCount: number;
  degradedCount?: number;
  unhealthyCount: number;
  generatedAt?: string;
  dataUpdatedAt?: number;
  isFetching?: boolean;
  isAdmin?: boolean;
  onRefresh?: () => void;
}) {
  const [filter, setFilter] = useState<ServiceFilter>("all");
  const [openName, setOpenName] = useState<string | null>(null);

  const ordered = useMemo(() => sortServicesForOps(services), [services]);
  const visible = useMemo(
    () => filterServices(ordered, filter),
    [ordered, filter],
  );
  const slowestService = [...services].sort(
    (left, right) => worstLatencyMs(right) - worstLatencyMs(left),
  )[0];
  const slowest = slowestService ? worstLatencyMs(slowestService) : 0;
  const maxBar = Math.max(1, ...services.map(worstLatencyMs));

  return (
    <section
      data-tour="admin-services"
      aria-labelledby="admin-services-heading"
      className="min-w-0 space-y-4"
    >
      <div className="flex min-w-0 flex-col gap-3 border-b border-rule pb-4 dark:border-white/10">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p
              id="admin-services-heading"
              className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase"
            >
              Mikroslužby
            </p>
            <p className="mt-2 font-display text-2xl tracking-tight text-ink">
              Kontrola služieb
            </p>
          </div>
          {onRefresh ? (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isFetching}
              className="shrink-0 border border-rule bg-card px-3 py-1.5 font-mono text-[11px] tracking-[0.14em] text-ink uppercase transition-colors hover:border-sage disabled:opacity-50 dark:border-white/10 dark:bg-paper-deep"
            >
              {isFetching ? "Kontrolujem…" : "Skontrolovať teraz"}
            </button>
          ) : null}
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Živé <span className="font-mono text-[11px]">/health</span>, pripravenosť{" "}
          <span className="font-mono text-[11px]">/health/ready</span> a metriky
          procesu. Problémy sú hore.
        </p>
      </div>

      <dl className="grid gap-px bg-rule dark:bg-white/10 sm:grid-cols-4">
        <SummaryTile label="V poriadku" value={healthyCount} tone="ok" />
        <SummaryTile label="Degradované" value={degradedCount} tone="degraded" />
        <SummaryTile label="Mimo prevádzky" value={unhealthyCount} tone="down" />
        <div className="bg-card px-4 py-3 dark:bg-paper-deep">
          <dt className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
            Najpomalšia
          </dt>
          <dd className="mt-1 font-display text-xl tracking-tight text-ink">
            {slowestService ? shortName(slowestService.name) : "—"}
          </dd>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-muted-foreground">
            {slowestService ? formatLatency(slowest) : "—"}
            {dataUpdatedAt ? (
              <>
                {" · "}
                {new Date(dataUpdatedAt).toLocaleTimeString("sk-SK")}
                {isFetching ? " · obnovujem…" : ""}
              </>
            ) : generatedAt ? (
              <>
                {" · "}
                {new Date(generatedAt).toLocaleTimeString("sk-SK")}
              </>
            ) : null}
          </p>
        </div>
      </dl>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter služieb">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={cn(
              "border px-3 py-1 font-mono text-[10px] tracking-[0.16em] uppercase transition-colors",
              filter === item.id
                ? "border-ink bg-ink text-paper dark:border-paper dark:bg-paper dark:text-ink"
                : "border-rule text-muted-foreground hover:border-sage hover:text-ink dark:border-white/10",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="border border-dashed border-rule px-4 py-6 text-sm text-muted-foreground dark:border-white/10">
          V tomto filtri teraz nič nie je.
        </p>
      ) : (
        <ul className="divide-y divide-rule border border-rule dark:divide-white/10 dark:border-white/10" aria-label="Stav mikroslužieb">
          {visible.map((service) => {
            const tone = serviceTone(service);
            const open = openName === service.name;
            const latency = worstLatencyMs(service);
            return (
              <li
                key={service.name}
                className={cn(
                  "relative bg-card/80 dark:bg-paper-deep/80",
                  "before:absolute before:inset-y-0 before:left-0 before:w-[3px]",
                  toneRail(tone),
                )}
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() =>
                    setOpenName((current) =>
                      current === service.name ? null : service.name,
                    )
                  }
                  className="flex w-full min-w-0 flex-col gap-3 px-4 py-3 text-left lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 pl-1">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h3 className="font-display text-xl leading-tight tracking-tight text-ink">
                        {shortName(service.name)}
                        <span className="font-sans text-sm font-normal text-muted-foreground">
                          {" "}
                          služba
                        </span>
                      </h3>
                      <span
                        className={cn(
                          "font-mono text-[10px] tracking-[0.16em] uppercase",
                          toneText(tone),
                        )}
                      >
                        {serviceStatusLabel(service)}
                      </span>
                      {isSlowService(service) ? (
                        <span className="font-mono text-[10px] tracking-[0.14em] text-stair-1 uppercase">
                          pomalá
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                      {service.url}
                    </p>
                  </div>
                  <div className="grid w-full min-w-0 grid-cols-3 gap-3 pl-1 font-mono text-[11px] lg:w-auto lg:min-w-[16rem] lg:text-right">
                    <HopStat
                      label="Živé"
                      value={hopLabel(service.liveStatus ?? service.status)}
                      hint={formatLatency(service.latencyMs)}
                      tone={
                        service.healthy || service.degraded ? "ok" : "down"
                      }
                    />
                    <HopStat
                      label="Ready"
                      value={hopLabel(
                        service.readyStatus,
                        service.readyAvailable ?? false,
                      )}
                      hint={
                        service.readyAvailable
                          ? formatLatency(service.readyLatencyMs)
                          : "bez ready"
                      }
                      tone={
                        !service.readyAvailable
                          ? "muted"
                          : service.readyStatus === "Healthy"
                            ? "ok"
                            : service.readyStatus === "Degraded"
                              ? "degraded"
                              : "down"
                      }
                    />
                    <HopStat
                      label="Beh"
                      value={formatUptime(service.uptimeSeconds)}
                      hint={formatBytes(service.workingSetBytes)}
                      tone="muted"
                    />
                  </div>
                </button>
                <div className="px-4 pb-3 pl-5">
                  <div className="h-[3px] bg-rule dark:bg-white/10">
                    <div
                      className={cn(
                        "h-full",
                        tone === "ok"
                          ? "bg-sage/80"
                          : tone === "degraded"
                            ? "bg-stair-1"
                            : "bg-stair-2",
                      )}
                      style={{ width: `${Math.max(6, (latency / maxBar) * 100)}%` }}
                    />
                  </div>
                </div>
                {open ? (
                  <div className="space-y-3 border-t border-rule px-4 py-3 pl-5 dark:border-white/10">
                    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Detail label="HTTP live" value={service.liveHttpStatus?.toString() ?? "—"} />
                      <Detail
                        label="HTTP ready"
                        value={
                          service.readyAvailable
                            ? (service.readyHttpStatus?.toString() ?? "—")
                            : "—"
                        }
                      />
                      <Detail
                        label="HTTP spolu"
                        value={
                          service.httpTotal != null
                            ? `${service.httpTotal}${service.http5xx ? ` · 5xx ${service.http5xx}` : ""}`
                            : "—"
                        }
                      />
                      <Detail
                        label="Priemer API"
                        value={
                          service.httpAvgDurationMs != null
                            ? `${service.httpAvgDurationMs.toFixed(1)} ms`
                            : "—"
                        }
                      />
                      <Detail
                        label="Vlákna"
                        value={service.threadCount?.toString() ?? "—"}
                      />
                      <Detail
                        label="Kontrola"
                        value={
                          service.checkedAt
                            ? new Date(service.checkedAt).toLocaleTimeString("sk-SK")
                            : "—"
                        }
                      />
                      <Detail
                        label="Ready URL"
                        value={service.readyUrl ?? "—"}
                        mono
                      />
                      <Detail label="Detail" value={service.detail ?? "bez výhrad"} />
                    </dl>
                    {service.gauges && Object.keys(service.gauges).length > 0 ? (
                      <ul className="flex flex-wrap gap-2">
                        {Object.entries(service.gauges).map(([key, value]) => (
                          <li
                            key={key}
                            className="border border-rule px-2 py-1 font-mono text-[10px] text-muted-foreground dark:border-white/10"
                          >
                            {key} · {value}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <div className="flex flex-wrap gap-3 font-mono text-[11px]">
                      <a
                        href={service.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sage underline-offset-2 hover:underline"
                      >
                        Otvoriť /health
                      </a>
                      {service.readyUrl ? (
                        <a
                          href={service.readyUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sage underline-offset-2 hover:underline"
                        >
                          Otvoriť /health/ready
                        </a>
                      ) : null}
                      {isAdmin ? (
                        <RaLink
                          to={logsFilterHref(service.name)}
                          className="text-sage underline-offset-2 hover:underline"
                        >
                          Logy služby
                        </RaLink>
                      ) : null}
                      {service.name === "GatewayService" ? (
                        <RaLink
                          to="/tools/gateway"
                          className="text-sage underline-offset-2 hover:underline"
                        >
                          Trasy brány
                        </RaLink>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function SummaryTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "ok" | "degraded" | "down";
}) {
  return (
    <div className="bg-card px-4 py-3 dark:bg-paper-deep">
      <dt className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-1 font-display text-3xl tabular-nums tracking-tight",
          tone === "ok" ? "text-sage" : tone === "degraded" ? "text-stair-1" : "text-stair-2",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function HopStat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone: "ok" | "degraded" | "down" | "muted";
}) {
  return (
    <div>
      <p className="tracking-[0.14em] text-muted-foreground uppercase">{label}</p>
      <p
        className={cn(
          "mt-0.5",
          tone === "ok"
            ? "text-sage"
            : tone === "degraded"
              ? "text-stair-1"
              : tone === "down"
                ? "text-stair-2"
                : "text-ink",
        )}
      >
        {value}
      </p>
      <p className="tabular-nums text-muted-foreground">{hint}</p>
    </div>
  );
}

function Detail({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-1 break-all text-sm text-ink",
          mono && "font-mono text-[11px] text-muted-foreground",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
