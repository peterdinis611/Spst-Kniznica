"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { AdminErrorBanner } from "@/components/admin/AdminErrorBanner";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import type {
  BookingMonthlyReport,
  BookingReportSummary,
  CatalogOpsReport,
  InventorySummary,
} from "@/lib/admin/staff-ops";
import {
  fetchBookingReportMonthly,
  fetchBookingReportSummary,
  fetchCatalogOpsReport,
  fetchInventorySummary,
  MONTH_LABEL_SK,
} from "@/lib/admin/staff-ops";

function isoDate(value: Date) {
  return value.toISOString().slice(0, 10);
}

export function ReportsToolsPage() {
  const notify = useNotify();
  const now = useMemo(() => new Date(), []);
  const [from, setFrom] = useState(() => {
    const start = new Date(now);
    start.setMonth(start.getMonth() - 1);
    return isoDate(start);
  });
  const [to, setTo] = useState(() => isoDate(now));
  const [year, setYear] = useState(now.getFullYear());
  const [summary, setSummary] = useState<BookingReportSummary | null>(null);
  const [monthly, setMonthly] = useState<BookingMonthlyReport | null>(null);
  const [inventory, setInventory] = useState<InventorySummary | null>(null);
  const [catalog, setCatalog] = useState<CatalogOpsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextSummary, nextMonthly, nextInventory, nextCatalog] = await Promise.all([
        fetchBookingReportSummary(
          from ? `${from}T00:00:00.000Z` : undefined,
          to ? `${to}T23:59:59.000Z` : undefined,
        ),
        fetchBookingReportMonthly(year),
        fetchInventorySummary(),
        fetchCatalogOpsReport(),
      ]);
      setSummary(nextSummary);
      setMonthly(nextMonthly);
      setInventory(nextInventory);
      setCatalog(nextCatalog);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Reporty sa nepodarilo načítať";
      setError(message);
      notify(message, { type: "error" });
    } finally {
      setLoading(false);
    }
  }, [from, to, year, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const maxMonth = Math.max(
    1,
    ...(monthly?.months.map((item) => Math.max(item.loans, item.returns)) ?? [1]),
  );

  return (
    <ToolShell
      title="Reporty výpožičiek"
      eyebrow="BookingService · /api/bookings/reports"
      lead="Súhrn za obdobie a mesačný priebeh roka. Školský rok na dashboarde ostáva samostatný prehľad."
    >
      <div className="flex flex-wrap items-end gap-3">
        <TextField
          size="small"
          type="date"
          label="Od"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
        />
        <TextField
          size="small"
          type="date"
          label="Do"
          value={to}
          onChange={(event) => setTo(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
        />
        <TextField
          size="small"
          type="number"
          label="Rok"
          value={year}
          onChange={(event) => setYear(Number(event.target.value) || now.getFullYear())}
          sx={{ width: 110, "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
        />
        <Button
          variant="contained"
          color="secondary"
          disabled={loading}
          onClick={() => void load()}
          sx={{ borderRadius: 0 }}
        >
          {loading ? "Počítam…" : "Prepočítať"}
        </Button>
      </div>

      {error ? <AdminErrorBanner message={error} /> : null}

      {loading && !summary ? (
        <AdminSkeleton variant="panel" rows={4} />
      ) : summary ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {(
              [
                ["Spolu", summary.total],
                ["Rezervované", summary.reserved],
                ["Požičané", summary.active],
                ["Po termíne", summary.overdue],
                ["Vrátené", summary.returned],
                ["Zrušené", summary.cancelled],
              ] as const
            ).map(([label, value]) => (
              <ToolCard key={label} title={label}>
                <p className="font-display text-3xl tabular-nums tracking-tight text-ink">
                  {value}
                </p>
              </ToolCard>
            ))}
          </div>

          <ToolCard title="Najpožičiavanejšie tituly">
            {summary.topBooks.length === 0 ? (
              <p className="text-sm text-muted-foreground">V období bez výpožičiek.</p>
            ) : (
              <ol className="divide-y divide-rule dark:divide-white/10">
                {summary.topBooks.map((book, index) => (
                  <li
                    key={book.bookId}
                    className="flex items-baseline justify-between gap-3 py-2"
                  >
                    <span className="min-w-0 truncate font-display text-lg text-ink">
                      <span className="mr-2 font-mono text-[11px] text-muted-foreground">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {book.title}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {book.count}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </ToolCard>
        </>
      ) : null}

      {monthly ? (
        <ToolCard title={`Mesiace ${monthly.year}`}>
          <ul className="space-y-3">
            {monthly.months.map((bucket) => (
              <li key={bucket.month}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="capitalize text-ink">
                    {MONTH_LABEL_SK[bucket.month] ?? bucket.month}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {bucket.loans} výpožičiek · {bucket.returns} vrátení ·{" "}
                    {bucket.overdueOpened} po termíne
                  </span>
                </div>
                <div className="mt-1 flex h-[3px] gap-1">
                  <span
                    className="bg-sage"
                    style={{ width: `${(bucket.loans / maxMonth) * 100}%` }}
                  />
                  <span
                    className="bg-stair-2/70"
                    style={{ width: `${(bucket.returns / maxMonth) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </ToolCard>
      ) : null}

      {inventory ? (
        <ToolCard title="Inventúrna správa">
          <div className="grid gap-3 sm:grid-cols-4">
            {(
              [
                ["Relácie", inventory.sessions],
                ["Otvorené", inventory.openSessions],
                ["Chýbajúce naposledy", inventory.lastMissing],
                ["Poškodené / stratené", inventory.damagedOrLost],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                  {label}
                </p>
                <p className="font-display text-3xl tabular-nums text-ink">{value}</p>
              </div>
            ))}
          </div>
        </ToolCard>
      ) : null}

      {catalog ? (
        <>
          <ToolCard title={`Duplicitné tituly · ${catalog.duplicateGroupCount}`}>
            {catalog.duplicates.length === 0 ? (
              <p className="text-sm text-muted-foreground">Žiadne zhody názvu a autora.</p>
            ) : (
              <ul className="divide-y divide-rule dark:divide-white/10">
                {catalog.duplicates.map((group) => (
                  <li key={`${group.title}-${group.author}`} className="py-3">
                    <p className="font-display text-lg text-ink">{group.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {group.author} · {group.count} záznamov
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </ToolCard>
          <ToolCard title={`Učebnicový fond · ${catalog.textbookCount}`}>
            <p className="mb-3 font-mono text-[11px] text-muted-foreground">
              {catalog.textbookCopies} kusov spolu
            </p>
            {catalog.textbooks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Označ učebnice v karte knihy.
              </p>
            ) : (
              <ul className="divide-y divide-rule dark:divide-white/10">
                {catalog.textbooks.map((book) => (
                  <li key={book.id} className="flex justify-between gap-3 py-2 text-sm">
                    <span>
                      {book.title}
                      <span className="block text-xs text-muted-foreground">{book.author}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {book.availableCopies}/{book.totalCopies}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </ToolCard>
        </>
      ) : null}
    </ToolShell>
  );
}
