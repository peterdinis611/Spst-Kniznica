"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, useNotify } from "react-admin";
import { AdminErrorBanner } from "@/components/admin/AdminErrorBanner";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import { adminHttp, adminQuery } from "@/lib/admin/http";

type SupportTicket = {
  id: string;
  code: string;
  kind: string;
  subject: string;
  message: string;
  pagePath?: string | null;
  reporterName: string;
  reporterEmail: string;
  source: string;
  status: string;
  staffNote?: string | null;
  notifyStatus: string;
  notifyError?: string | null;
  createdAt: string;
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
      setData(list);
      setSelected((current) =>
        current ? list.items.find((item) => item.id === current.id) ?? list.items[0] ?? null : list.items[0] ?? null,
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

  async function update(nextStatus: string) {
    if (!selected) return;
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3 dark:border-white/10">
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
            <ul className="divide-y divide-rule dark:divide-white/10">
              {data.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className={`flex w-full flex-col gap-1 px-1 py-3 text-left transition ${
                      selected?.id === item.id ? "bg-mint/40 dark:bg-sage/15" : ""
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
            <div className="space-y-4">
              <div>
                <p className="font-mono text-xs text-sage">{selected.code}</p>
                <h2 className="mt-1 font-display text-2xl tracking-tight text-ink">
                  {selected.subject}
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {selected.reporterName} · {selected.reporterEmail}
                  {selected.pagePath ? ` · ${selected.pagePath}` : ""}
                </p>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                {selected.message}
              </p>
              <p className="font-mono text-[11px] text-muted-foreground">
                E-mail adminovi: {selected.notifyStatus}
                {selected.notifyError ? ` · ${selected.notifyError}` : ""}
              </p>
              <label className="block">
                <span className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                  Poznámka
                </span>
                <textarea
                  className="mt-2 min-h-20 w-full border border-rule bg-paper px-3 py-2 text-sm dark:border-white/15"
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
