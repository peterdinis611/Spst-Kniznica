"use client";

import { useEffect } from "react";
import { Button, Link as RaLink, useNotify, usePermissions } from "react-admin";
import { AdminErrorBanner } from "@/components/admin/AdminErrorBanner";
import { AlertsCharts } from "@/components/admin/tools/AlertsCharts";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import { useAdminAlerts } from "@/hooks/use-admin-ops";
import { hasAdminRole } from "@/lib/admin/roles";
import type {
  AdminAlert,
  AdminAlertIncident,
  AdminAlertNotify,
  AdminAlertOverview,
} from "@/lib/admin/staff-ops";
import {
  alertCanOpen,
  alertHeadline,
  formatAlertBytes,
  formatAlertPercent,
} from "@/lib/admin/staff-ops";

const SEVERITY_LABEL: Record<string, string> = {
  critical: "Kritické",
  warning: "Varovanie",
  info: "Info",
};

const ACTION_LABEL: Record<string, string> = {
  "/tools/health": "Otvoriť zdravie služieb",
  "/tools/emails": "Otvoriť e-maily",
  "/logs": "Otvoriť aplikačné logy",
};

export function AlertsToolsPage() {
  const notify = useNotify();
  const { permissions } = usePermissions();
  const isAdmin = hasAdminRole(permissions);
  const { data, error, isFetching, refetch, dataUpdatedAt } =
    useAdminAlerts();

  useEffect(() => {
    if (!error) return;
    notify(error instanceof Error ? error.message : "Alerty sa nepodarilo načítať", {
      type: "warning",
    });
  }, [error, notify]);

  const alertCount = data?.alertCount ?? data?.alerts.length ?? 0;
  const generated = data?.generatedAt
    ? new Date(data.generatedAt).toLocaleString("sk-SK")
    : dataUpdatedAt
      ? new Date(dataUpdatedAt).toLocaleTimeString("sk-SK")
      : null;
  const diskAlert = data?.alerts.some((alert) => alert.code === "disk.low") ?? false;

  return (
    <ToolShell
      eyebrow="AdminService · /api/admin/alerts"
      title="Prevádzkové alerty"
      lead="Najprv grafy a zoskupené incidenty, potom technický detail. Health probe ostáva na samostatnej stránke."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3 dark:border-white/10">
        <p className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
          {data ? `${alertCount} ${alertCount === 1 ? "alert" : alertCount >= 2 && alertCount <= 4 ? "alerty" : "alertov"}` : "Načítavam…"}
          {generated ? ` · ${generated}` : ""}
          {data?.actor ? ` · ${data.actor}` : ""}
        </p>
        <Button
          label="Obnoviť"
          onClick={() => void refetch()}
          disabled={isFetching}
          variant="contained"
          sx={{ borderRadius: 0 }}
        />
      </div>

      {error ? (
        <AdminErrorBanner
          message={
            error instanceof Error
              ? error.message
              : "Alerty sa nepodarilo načítať"
          }
        />
      ) : null}

      {data?.notify ? <NotifyStatus notify={data.notify} /> : null}

      {data?.overview ? (
        <AlertsCharts overview={data.overview} diskAlert={diskAlert} />
      ) : null}

      {data?.overview ? (
        <OverviewGrid overview={data.overview} alerts={data.alerts} />
      ) : null}

      {!data && !error ? (
        <p className="text-sm text-muted-foreground">Načítavam alerty…</p>
      ) : null}

      {data && data.alerts.length === 0 ? (
        <ToolCard title="Aktuálne">
          <p className="text-sm text-ink">Žiadne prevádzkové alerty.</p>
        </ToolCard>
      ) : null}

      {data && data.alerts.length > 0 ? (
        <ToolCard title="Aktuálne">
          <ul className="min-w-0 space-y-5">
            {data.alerts.map((alert) => (
              <AlertRecord
                key={`${alert.code}-${alert.source}-${alert.message}`}
                alert={alert}
                isAdmin={isAdmin}
              />
            ))}
          </ul>
        </ToolCard>
      ) : null}
    </ToolShell>
  );
}

function NotifyStatus({ notify }: { notify: AdminAlertNotify }) {
  const sentAt = notify.lastSentAt
    ? new Date(notify.lastSentAt).toLocaleString("sk-SK")
    : null;
  const recipients = notify.recipients.join(", ") || "bez adresy";
  const status =
    notify.lastStatus === "sent"
      ? `Odoslané ${sentAt ?? ""}`.trim()
      : notify.lastStatus === "failed"
        ? "Odoslanie zlyhalo"
        : notify.lastStatus === "cleared"
          ? "Alerty sú vyriešené"
          : notify.enabled
            ? "Čaká na prvý odoslaný alert"
            : "Odosielanie je vypnuté";

  return (
    <ToolCard title="Upozornenie adminovi">
      <p className="text-sm text-ink">
        {notify.enabled
          ? `Pri chybe (služba, log Error/Fatal, pád adminu alebo webu) ide e-mail na ${recipients}.`
          : "Automatický e-mail adminovi je vypnutý."}
      </p>
      <p className="mt-2 font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
        {status}
        {notify.lastReason ? ` · ${notify.lastReason}` : ""}
        {notify.lastRecipient ? ` · ${notify.lastRecipient}` : ""}
      </p>
      {notify.lastError ? (
        <p className="mt-2 text-sm break-words text-stair-2">{notify.lastError}</p>
      ) : null}
    </ToolCard>
  );
}

function OverviewGrid({
  overview,
  alerts,
}: {
  overview: AdminAlertOverview;
  alerts: AdminAlert[];
}) {
  const logAlert = alerts.some((alert) => alert.code === "logs.errors");
  const diskAlert = alerts.some((alert) => alert.code === "disk.low");
  const emailAlert = alerts.some((alert) => alert.code === "email.failed");
  const serviceAlert = overview.unhealthyCount > 0;
  const serviceDegraded = (overview.degradedCount ?? 0) > 0;
  const freeRatio = overview.diskFreeRatio ?? null;

  return (
    <ToolCard title="Prevádzkový prehľad">
      <div className="grid min-w-0 gap-px bg-rule dark:bg-white/10 sm:grid-cols-2 xl:grid-cols-4">
        <OverviewTile
          label="Služby"
          value={`${overview.healthyCount} zdravých`}
          detail={
            overview.unhealthyCount === 0 && !serviceDegraded
              ? "Žiadna služba nie je dole."
              : [
                  overview.unhealthyCount > 0
                    ? `${overview.unhealthyCount} mimo prevádzky`
                    : null,
                  serviceDegraded
                    ? `${overview.degradedCount} degradované`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")
          }
          tone={serviceAlert ? "critical" : serviceDegraded ? "warning" : "ok"}
        />
        <OverviewTile
          label="E-maily"
          value={
            overview.emailsAvailable === false
              ? "nedostupné"
              : `${overview.failedEmailCount ?? 0} zlyhaných`
          }
          detail={
            overview.emailsAvailable === false
              ? "Stav EmailService sa nepodarilo načítať."
              : `SMTP ${overview.smtpEnabled ? "zapnuté" : "vypnuté"} · ${overview.emailHost ?? "—"}:${overview.emailPort ?? "—"}`
          }
          tone={emailAlert ? "warning" : "ok"}
        />
        <OverviewTile
          label="Logy za 24 h"
          value={
            overview.logsAvailable === false
              ? "iba admin"
              : `${overview.errorsLast24Hours ?? 0} chýb`
          }
          detail={
            overview.logsAvailable === false
              ? "Zoznam aplikačných logov je len pre administrátora."
              : `${overview.logLast24Hours ?? 0} záznamov · kritické od ${overview.logErrorCriticalThreshold}`
          }
          tone={logAlert ? "critical" : "ok"}
        />
        <OverviewTile
          label="Disk"
          value={
            freeRatio == null
              ? "neznáme"
              : `${formatAlertPercent(freeRatio)} voľných`
          }
          detail={
            freeRatio == null
              ? "Hostiteľské úložisko sa nepodarilo zmerať."
              : overview.diskFreeBytes != null && overview.diskTotalBytes != null
                ? `${formatAlertBytes(overview.diskFreeBytes)} z ${formatAlertBytes(overview.diskTotalBytes)}`
                : `${overview.diskName ?? "—"} · prah ${formatAlertPercent(overview.minFreeDiskRatio)}`
          }
          tone={diskAlert ? "critical" : "ok"}
        />
      </div>
    </ToolCard>
  );
}

function OverviewTile({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  tone: "ok" | "warning" | "critical";
}) {
  return (
    <div className="min-w-0 bg-card px-4 py-3 dark:bg-paper-deep">
      <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
        {label}
      </p>
      <p
        className={
          tone === "critical"
            ? "mt-2 font-display text-2xl tracking-tight text-stair-2"
            : tone === "warning"
              ? "mt-2 font-display text-2xl tracking-tight text-ink"
              : "mt-2 font-display text-2xl tracking-tight text-sage"
        }
      >
        {value}
      </p>
      <p className="mt-1 text-sm break-words text-muted-foreground">{detail}</p>
    </div>
  );
}

function AlertRecord({
  alert,
  isAdmin,
}: {
  alert: AdminAlert;
  isAdmin: boolean;
}) {
  const severity = SEVERITY_LABEL[alert.severity] ?? alert.severity;
  const href =
    alert.href && alertCanOpen(alert.href, isAdmin) ? alert.href : undefined;
  const facts = alert.facts ?? [];
  const incidents = alert.incidents ?? [];
  const samples = alert.samples ?? [];

  return (
    <li className="min-w-0 border-b border-rule pb-5 last:border-b-0 last:pb-0 dark:border-white/10">
      <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
        <div className="min-w-0">
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
            {alert.source} · {alert.code}
          </p>
          <h2 className="mt-1 font-display text-[1.45rem] leading-tight tracking-tight text-ink">
            {alertHeadline(alert)}
          </h2>
          {alert.title && alert.message !== alertHeadline(alert) ? (
            <p className="mt-2 max-w-2xl text-sm break-words text-ink">{alert.message}</p>
          ) : null}
        </div>
        <p
          className={
            alert.severity === "critical"
              ? "font-mono text-[10px] tracking-[0.16em] text-stair-2 uppercase"
              : "font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase"
          }
        >
          {severity}
        </p>
      </div>

      {facts.length > 0 ? (
        <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {facts.map((fact) => (
            <div
              key={`${alert.code}-${fact.label}`}
              className="flex items-baseline justify-between gap-3 border-b border-rule/70 pb-1 dark:border-white/10"
            >
              <dt className="font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
                {fact.label}
              </dt>
              <dd className="min-w-0 text-right text-sm break-all text-ink">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {incidents.length > 0 ? (
        <div className="mt-4">
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
            Zoskupené incidenty
          </p>
          <ol className="mt-2 space-y-2">
            {incidents.map((incident) => (
              <IncidentRow
                key={incident.key}
                incident={incident}
                isAdmin={isAdmin}
              />
            ))}
          </ol>
        </div>
      ) : samples.length > 0 ? (
        <div className="mt-4">
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
            Posledné chybové záznamy
          </p>
          <ol className="mt-2 space-y-3">
            {samples.map((sample) => (
              <SampleLine key={sample.id} sample={sample} isAdmin={isAdmin} />
            ))}
          </ol>
        </div>
      ) : null}

      {href ? (
        <div className="mt-4">
          <Button
            component={RaLink}
            to={href}
            label={ACTION_LABEL[href] ?? "Otvoriť súvisiace záznamy"}
            variant="outlined"
            sx={{ borderRadius: 0 }}
          />
        </div>
      ) : null}
    </li>
  );
}

function IncidentRow({
  incident,
  isAdmin,
}: {
  incident: AdminAlertIncident;
  isAdmin: boolean;
}) {
  const samples = incident.samples ?? [];
  return (
    <li className="min-w-0 border border-rule bg-paper/60 dark:border-white/10 dark:bg-paper-deep/50">
      <details className="group">
        <summary className="cursor-pointer list-none px-3 py-3 marker:content-none">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-lg leading-tight tracking-tight text-ink">
              {incident.title}
            </p>
            <p className="font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
              {incident.count} {incident.count === 1 ? "záznam" : incident.count >= 2 && incident.count <= 4 ? "záznamy" : "záznamov"}
              {" · "}
              {new Date(incident.lastOccurredAt).toLocaleString("sk-SK")}
            </p>
          </div>
          <p className="mt-1 text-sm break-words text-ink">{incident.summary}</p>
          {incident.source ? (
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              {incident.source}
            </p>
          ) : null}
          <p className="mt-2 font-mono text-[10px] tracking-[0.14em] text-sage uppercase group-open:hidden">
            Rozbaliť technický detail
          </p>
        </summary>
        <ol className="space-y-3 border-t border-rule px-3 py-3 dark:border-white/10">
          {samples.map((sample) => (
            <SampleLine key={sample.id} sample={sample} isAdmin={isAdmin} />
          ))}
        </ol>
      </details>
    </li>
  );
}

function SampleLine({
  sample,
  isAdmin,
}: {
  sample: NonNullable<AdminAlert["samples"]>[number];
  isAdmin: boolean;
}) {
  return (
    <li className="min-w-0 border-l-2 border-stair-2/70 pl-3">
      <p className="font-mono text-[11px] break-words text-muted-foreground">
        {new Date(sample.occurredAt).toLocaleString("sk-SK")}
        {sample.source ? ` · ${sample.source}` : ""}
        {` · ${sample.level}`}
      </p>
      <p className="mt-1 text-sm break-words text-ink">{sample.message}</p>
      {sample.exception ? (
        <p className="mt-1 font-mono text-[11px] leading-5 break-all text-muted-foreground">
          {sample.exception}
        </p>
      ) : null}
      {isAdmin ? (
        <RaLink
          to={`/logs/${sample.id}/show`}
          className="mt-1 inline-block font-mono text-[11px] tracking-[0.08em] text-sage uppercase"
        >
          Otvoriť záznam
        </RaLink>
      ) : null}
    </li>
  );
}
