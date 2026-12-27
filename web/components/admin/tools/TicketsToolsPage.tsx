"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { Button, useNotify } from "react-admin";
import { AdminErrorBanner } from "@/components/admin/AdminErrorBanner";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import { adminHttp, adminQuery } from "@/lib/admin/http";
import { safeRelativePath, toPlainText } from "@/lib/ops/support-ticket";

type SupportTicket = {
  id: string;
  code: string;
  kind: string;
  subject: string;
  message: string;
  pagePath?: string | null;
  reporterName: string;
  reporterEmail: string;
  reporterUserId?: string | null;
  source: string;
  status: string;
  staffNote?: string | null;
  notifyStatus: string;
  notifyError?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  closedAt?: string | null;
};

type TicketList = {
  total: number;
  openCount: number;
  items: SupportTicket[];
};

const STATUS_LABEL: Record<string, string> = {
  open: "Otvorený",
  in_progress: "Rieši sa",
  closed: "Uzavretý",
};

const KIND_LABEL: Record<string, string> = {
  bug: "Aplikácia",
  catalog: "Katalóg",
  account: "Účet",
  other: "Iné",
};

const SOURCE_LABEL: Record<string, string> = {
  web: "Verejný web",
  admin: "Admin",
};

const NOTIFY_LABEL: Record<string, string> = {
  pending: "Čaká na odoslanie",
  sent: "Odoslaný",
  skipped: "Preskočený",
  failed: "Zlyhal",
};

const GUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatTicketTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return toPlainText(value, 40) ?? "—";
  return date.toLocaleString("sk-SK", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function sanitizeTicketForDisplay(item: SupportTicket): SupportTicket {
  return {
    ...item,
    id: GUID_RE.test(item.id) ? item.id : "",
    code: toPlainText(item.code, 16) ?? item.code,
    kind: toPlainText(item.kind, 20) ?? item.kind,
    subject: toPlainText(item.subject, 160) ?? "",
    message: toPlainText(item.message, 2000, true) ?? "",
    pagePath: safeRelativePath(item.pagePath ?? undefined) ?? null,
    reporterName: toPlainText(item.reporterName, 120) ?? "",
    reporterEmail: toPlainText(item.reporterEmail, 320) ?? "",
    reporterUserId: toPlainText(item.reporterUserId ?? undefined, 80) ?? null,
    source: toPlainText(item.source, 20) ?? item.source,
    status: toPlainText(item.status, 20) ?? item.status,
    staffNote: toPlainText(item.staffNote ?? undefined, 1000, true) ?? null,
    notifyStatus: toPlainText(item.notifyStatus, 40) ?? item.notifyStatus,
    notifyError: toPlainText(item.notifyError ?? undefined, 500) ?? null,
    createdAt: toPlainText(item.createdAt, 40) ?? item.createdAt,
    updatedAt: toPlainText(item.updatedAt ?? undefined, 40) ?? null,
    closedAt: toPlainText(item.closedAt ?? undefined, 40) ?? null,
  };
}

function Meta({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-1 break-all text-sm text-ink">{children}</dd>
    </div>
  );
}

export function TicketsToolsPage() {
  const notify = useNotify();
  const [status, setStatus] = useState("");
  const [data, setData] = useState<TicketList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const list = await adminHttp<TicketList>(
        adminQuery("/api/admin/tickets", { status: status || undefined }),
      );
      const items = list.items.map(sanitizeTicketForDisplay);
      const next = { ...list, items };
      setData(next);
      setSelected((current) =>
        current
          ? (next.items.find((item) => item.id === current.id) ??
            next.items[0] ??
            null)
          : (next.items[0] ?? null),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tikety sa nepodarilo načítať");
    } finally {
      setBusy(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setNote(selected?.staffNote ?? "");
  }, [selected]);

  const selectedId = selected?.id;

  useEffect(() => {
    if (!selectedId || !GUID_RE.test(selectedId)) return;
    let cancelled = false;
    void adminHttp<SupportTicket>(`/api/admin/tickets/${selectedId}`)
      .then((ticket) => {
        if (cancelled) return;
        const next = sanitizeTicketForDisplay(ticket);
        if (!next.id) return;
        setSelected((current) => (current?.id === next.id ? next : current));
        setData((current) =>
          current
            ? {
                ...current,
                items: current.items.map((item) =>
                  item.id === next.id ? next : item,
                ),
              }
            : current,
        );
      })
      .catch(() => {
        /* list payload is enough if GET by id is unavailable */
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  async function update(nextStatus: string) {
    if (!selected?.id) return;
    setBusy(true);
    try {
      const updated = await adminHttp<SupportTicket>(
        `/api/admin/tickets/${selected.id}`,
        { method: "PATCH" },
        { status: nextStatus, staffNote: note },
      );
      notify(`Tiket ${updated.code} uložený`, { type: "success" });
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Uloženie zlyhalo", {
        type: "warning",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolShell
      eyebrow="AdminService · /api/admin/tickets"
      title="Tikety a hlásenia"
      lead="Hlásenia z webu. Pri novom tikete ide e-mail na adresy v Alerts:NotifyEmails."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
        <p className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
          {data
            ? `${data.openCount} otvorených · ${data.total} v zozname`
            : "Načítavam…"}
        </p>
        <div className="flex flex-wrap gap-2">
          {["", "open", "in_progress", "closed"].map((value) => (
            <Button
              key={value || "all"}
              label={value ? STATUS_LABEL[value] : "Všetky"}
              onClick={() => setStatus(value)}
              variant={status === value ? "contained" : "outlined"}
              sx={{ borderRadius: 0 }}
            />
          ))}
          <Button
            label="Obnoviť"
            onClick={() => void load()}
            disabled={busy}
            variant="contained"
            sx={{ borderRadius: 0 }}
          />
        </div>
      </div>

      {error ? <AdminErrorBanner message={error} /> : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <ToolCard title="Zoznam">
          {!data || data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Žiadne tikety.</p>
          ) : (
            <ul className="divide-y divide-rule">
              {data.items.map((item) => (
                <li key={item.id || item.code}>
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className={`flex w-full flex-col gap-1 px-1 py-3 text-left transition ${
                      selected?.id === item.id ? "bg-mint" : "hover:bg-paper-deep"
                    }`}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-xs text-sage">{item.code}</span>
                      <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                        {STATUS_LABEL[item.status] ?? item.status}
                      </span>
                    </span>
                    <span className="text-sm font-medium text-ink">{item.subject}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.reporterName} · {KIND_LABEL[item.kind] ?? item.kind}
                      {item.createdAt ? ` · ${formatTicketTime(item.createdAt)}` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ToolCard>

        <ToolCard title="Detail">
          {!selected ? (
            <p className="text-sm text-muted-foreground">Vyber tiket zo zoznamu.</p>
          ) : (
            <div className="space-y-5">
              <div>
                <p className="font-mono text-xs text-sage">{selected.code}</p>
                <h2 className="mt-1 font-display text-2xl tracking-tight text-ink">
                  {selected.subject}
                </h2>
                <p className="mt-2 flex flex-wrap gap-2">
                  <span className="border border-rule bg-paper-deep px-2 py-0.5 font-mono text-[10px] tracking-[0.14em] text-ink uppercase">
                    {STATUS_LABEL[selected.status] ?? selected.status}
                  </span>
                  <span className="border border-rule bg-paper px-2 py-0.5 font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                    {KIND_LABEL[selected.kind] ?? selected.kind}
                  </span>
                  <span className="border border-rule bg-paper px-2 py-0.5 font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                    {SOURCE_LABEL[selected.source] ?? selected.source}
                  </span>
                </p>
              </div>

              <dl className="grid gap-3 border-y border-rule py-4 sm:grid-cols-2">
                <Meta label="Odosielateľ">{selected.reporterName}</Meta>
                <Meta label="E-mail">
                  {selected.reporterEmail ? (
                    <a
                      className="text-ink underline decoration-rule underline-offset-4 hover:text-sage"
                      href={`mailto:${encodeURIComponent(selected.reporterEmail)}`}
                    >
                      {selected.reporterEmail}
                    </a>
                  ) : (
                    "—"
                  )}
                </Meta>
                <Meta label="ID používateľa">
                  <span className="font-mono text-xs">
                    {selected.reporterUserId ?? "Anonym / bez účtu"}
                  </span>
                </Meta>
                <Meta label="Zdroj">
                  {SOURCE_LABEL[selected.source] ?? selected.source}
                </Meta>
                <Meta label="Typ hlásenia">
                  {KIND_LABEL[selected.kind] ?? selected.kind}
                </Meta>
                <Meta label="Stav">
                  {STATUS_LABEL[selected.status] ?? selected.status}
                </Meta>
                <Meta label="Stránka">
                  {selected.pagePath ? (
                    <a
                      className="font-mono text-xs text-ink underline decoration-rule underline-offset-4 hover:text-sage"
                      href={selected.pagePath}
                      onClick={(event) => {
                        event.preventDefault();
                        window.location.assign(selected.pagePath ?? "/books");
                      }}
                    >
                      {selected.pagePath}
                    </a>
                  ) : (
                    "—"
                  )}
                </Meta>
                <Meta label="ID tiketu">
                  <span className="font-mono text-xs">{selected.id || "—"}</span>
                </Meta>
                <Meta label="Vytvorený">{formatTicketTime(selected.createdAt)}</Meta>
                <Meta label="Upravený">{formatTicketTime(selected.updatedAt)}</Meta>
                <Meta label="Uzavretý">{formatTicketTime(selected.closedAt)}</Meta>
                <Meta label="E-mail adminovi">
                  {NOTIFY_LABEL[selected.notifyStatus] ?? selected.notifyStatus}
                  {selected.notifyError ? ` · ${selected.notifyError}` : ""}
                </Meta>
              </dl>

              <div>
                <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                  Popis
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                  {selected.message}
                </p>
              </div>

              <label className="block">
                <span className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                  Poznámka
                </span>
                <textarea
                  className="mt-2 min-h-20 w-full border border-rule bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                  value={note}
                  maxLength={1000}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  label="Rieši sa"
                  onClick={() => void update("in_progress")}
                  disabled={busy}
                  variant="outlined"
                  sx={{ borderRadius: 0 }}
                />
                <Button
                  label="Uzavrieť"
                  onClick={() => void update("closed")}
                  disabled={busy}
                  variant="contained"
                  sx={{ borderRadius: 0 }}
                />
                <Button
                  label="Znova otvoriť"
                  onClick={() => void update("open")}
                  disabled={busy}
                  variant="outlined"
                  sx={{ borderRadius: 0 }}
                />
              </div>
            </div>
          )}
        </ToolCard>
      </div>
    </ToolShell>
  );
}
