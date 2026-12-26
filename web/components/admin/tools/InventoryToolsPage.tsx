"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { AdminEmptyState } from "@/components/admin/AdminEmptyState";
import { AdminErrorBanner } from "@/components/admin/AdminErrorBanner";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import { AdminFormSubmitButton } from "@/components/forms/form-status";
import type {
  InventoryReport,
  InventoryScan,
  InventorySession,
} from "@/lib/admin/staff-ops";
import {
  closeInventorySession,
  fetchInventoryReport,
  fetchOpenInventorySession,
  scanInventorySession,
  startInventorySession,
} from "@/lib/admin/staff-ops";
import { cn } from "@/lib/utils";

export function InventoryToolsPage() {
  const notify = useNotify();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<InventorySession | null>(null);
  const [report, setReport] = useState<InventoryReport | null>(null);
  const [notes, setNotes] = useState("");
  const [code, setCode] = useState("");
  const [tape, setTape] = useState<InventoryScan[]>([]);

  const loadOpen = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const open = await fetchOpenInventorySession();
      setSession(open);
      if (open) {
        const nextReport = await fetchInventoryReport(open.id);
        setReport(nextReport);
        setTape(nextReport.unknownScans.slice(-12).reverse());
      } else {
        setReport(null);
        setTape([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inventúru sa nepodarilo načítať");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOpen();
  }, [loadOpen]);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const next = await startInventorySession(notes);
      setSession(next);
      setNotes("");
      const nextReport = await fetchInventoryReport(next.id);
      setReport(nextReport);
      setTape([]);
      notify("Inventúra otvorená", { type: "success" });
    } catch (err) {
      notify(err instanceof Error ? err.message : "Otvorenie zlyhalo", {
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  const [, scanAction] = useActionState(async (_prev: null, formData: FormData) => {
    if (!session) return null;
    const trimmed = String(formData.get("code") ?? code).trim();
    if (!trimmed) return null;
    try {
      const next = await scanInventorySession(session.id, trimmed);
      setTape((prev) => [next, ...prev].slice(0, 24));
      setCode("");
      const [open, nextReport] = await Promise.all([
        fetchOpenInventorySession(),
        fetchInventoryReport(session.id),
      ]);
      if (open) setSession(open);
      setReport(nextReport);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Sken zlyhal", {
        type: "warning",
      });
    }
    return null;
  }, null);

  async function close() {
    if (!session) return;
    if (!window.confirm("Uzavrieť inventúru a spočítať chýbajúce výtlačky?")) {
      return;
    }
    setBusy(true);
    try {
      const nextReport = await closeInventorySession(session.id);
      setReport(nextReport);
      setSession(nextReport.session);
      notify(
        `Inventúra uzavretá · chýba ${nextReport.missing.length}`,
        { type: "info" },
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Uzavretie zlyhalo", {
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  const live = Boolean(session && !session.closedAt);

  return (
    <ToolShell
      title="Inventúra fondu"
      eyebrow="BookService · /api/books/inventory"
      lead="Otvor reláciu, naskenuj inventárne čísla alebo barcode a uzavri ju. Toto nie je pultový lookup exemplára — každý kód ostáva v relácii."
    >
      {error ? <AdminErrorBanner message={error} /> : null}

      {loading ? (
        <AdminSkeleton variant="panel" rows={4} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-[1.2fr_0.8fr]">
            <ToolCard title={live ? "Bežiaca relácia" : "Nová relácia"}>
              {live && session ? (
                <div className="space-y-3">
                  <p className="font-display text-2xl tracking-tight text-ink">
                    {session.startedBy}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {new Date(session.startedAt).toLocaleString("sk-SK")}
                    {session.notes ? ` · ${session.notes}` : ""}
                  </p>
                  <p className="font-mono text-xs tabular-nums text-sage">
                    {session.scanCount} skenov · {session.matchedCount} nájdených ·{" "}
                    {session.unknownCount} neznámych
                  </p>
                  <form
                    className="flex flex-col gap-2 sm:flex-row"
                    action={scanAction}
                  >
                    <TextField
                      size="small"
                      fullWidth
                      autoFocus
                      name="code"
                      label="Inventár / barcode"
                      value={code}
                      onChange={(event) => setCode(event.target.value)}
                      sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
                    />
                    <AdminFormSubmitButton
                      variant="contained"
                      color="secondary"
                      disabled={!code.trim()}
                      idle="Skenovať"
                      pendingLabel="Zapisujem…"
                      sx={{ borderRadius: 0, whiteSpace: "nowrap" }}
                    />
                  </form>
                  <Button
                    variant="outlined"
                    color="primary"
                    disabled={busy}
                    onClick={() => void close()}
                    sx={{ borderRadius: 0 }}
                  >
                    Uzavrieť inventúru
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <TextField
                    size="small"
                    fullWidth
                    label="Poznámka (voliteľné)"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
                  />
                  <Button
                    variant="contained"
                    color="secondary"
                    disabled={busy}
                    onClick={() => void start()}
                    sx={{ borderRadius: 0 }}
                  >
                    {busy ? "Otváram…" : "Otvoriť inventúru"}
                  </Button>
                </div>
              )}
            </ToolCard>

            <div className="border border-rule bg-ink px-4 py-5 text-paper dark:border-white/10">
              <p className="font-mono text-[10px] tracking-[0.2em] text-sage uppercase">
                Páska skenera
              </p>
              {tape.length === 0 ? (
                <p className="mt-4 text-sm text-paper/70">
                  Čakám na prvý kód. Čítačka odošle Enter.
                </p>
              ) : (
                <ol className="mt-4 space-y-2">
                  {tape.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-baseline justify-between gap-3 border-b border-white/10 pb-2"
                    >
                      <span className="truncate font-mono text-xs">{item.code}</span>
                      <span
                        className={cn(
                          "shrink-0 font-mono text-[10px] tracking-[0.16em] uppercase",
                          item.result === "matched" ? "text-sage" : "text-stair-2",
                        )}
                      >
                        {item.result === "matched" ? "nájdené" : "neznáme"}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          {report ? (
            <InventoryReportCards report={report} />
          ) : (
            <AdminEmptyState
              title="Žiadna relácia"
              description="Po otvorení sa tu ukáže, ktoré výtlačky ešte chýbajú."
            />
          )}
        </>
      )}
    </ToolShell>
  );
}

function InventoryReportCards({ report }: { report: InventoryReport }) {
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <ToolCard title={`Očakávané · ${report.expectedCount}`}>
        <p className="font-display text-3xl tabular-nums text-ink">
          {report.matchedCount}
        </p>
        <p className="mt-1 font-mono text-[11px] text-muted-foreground">
          nájdených z očakávaných
        </p>
      </ToolCard>
      <ToolCard title={`Chýba · ${report.missing.length}`}>
        {report.missing.length === 0 ? (
          <p className="text-sm text-muted-foreground">Všetky výtlačky sú naskenované.</p>
        ) : (
          <ul className="max-h-64 divide-y divide-rule overflow-auto dark:divide-white/10">
            {report.missing.slice(0, 40).map((item) => (
              <li key={item.copyId} className="py-2">
                <p className="font-mono text-xs text-ink">{item.inventoryNumber}</p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {item.shelfLocation || "bez police"} · {item.status}
                </p>
              </li>
            ))}
          </ul>
        )}
      </ToolCard>
      <ToolCard title={`Poškodené / stratené · ${report.damagedOrLost.length}`}>
        {report.damagedOrLost.length === 0 ? (
          <p className="text-sm text-muted-foreground">Bez výnimiek.</p>
        ) : (
          <ul className="max-h-64 divide-y divide-rule overflow-auto dark:divide-white/10">
            {report.damagedOrLost.slice(0, 40).map((item) => (
              <li key={item.copyId} className="py-2">
                <p className="font-mono text-xs text-ink">{item.inventoryNumber}</p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {item.status}
                </p>
              </li>
            ))}
          </ul>
        )}
      </ToolCard>
    </div>
  );
}
