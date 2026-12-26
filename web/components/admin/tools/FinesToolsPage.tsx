"use client";

import { useEffect, useState } from "react";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import type { FineRow } from "@/lib/admin/staff-ops";
import {
  fetchStaffFines,
  payFine,
  waiveFine,
} from "@/lib/admin/staff-ops";

export function FinesToolsPage() {
  const notify = useNotify();
  const [rows, setRows] = useState<FineRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    try {
      setRows(await fetchStaffFines());
    } catch (err) {
      notify(err instanceof Error ? err.message : "Pokuty sa nepodarilo načítať", {
        type: "error",
      });
    }
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: load fines once on mount
  useEffect(() => {
    void load();
  }, []);

  async function settle(id: string, kind: "pay" | "waive") {
    setBusy(id);
    try {
      if (kind === "pay") await payFine(id);
      else await waiveFine(id);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Pokutu sa nepodarilo uzavrieť", {
        type: "error",
      });
    } finally {
      setBusy(null);
    }
  }

  const unpaid = rows.filter((row) => !row.paid && !row.waived && row.amount > 0);

  return (
    <ToolShell
      title="Pokuty"
      eyebrow="BookingService · 0,20 € / deň"
      lead="Oneskorené vrátenia. Uhradenie alebo odpustenie odomkne čitateľovi nové rezervácie."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <ToolCard title="Otvorené">
          <p className="font-display text-3xl tabular-nums text-ink">{unpaid.length}</p>
        </ToolCard>
        <ToolCard title="Suma">
          <p className="font-display text-3xl tabular-nums text-ink">
            {unpaid.reduce((sum, row) => sum + row.amount, 0).toFixed(2)} €
          </p>
        </ToolCard>
      </div>
      <ul className="divide-y divide-rule border border-rule dark:divide-white/10 dark:border-white/10">
        {rows.length === 0 ? (
          <li className="p-4 text-sm text-muted-foreground">Žiadne pokuty.</li>
        ) : (
          rows.map((row) => (
            <li key={row.bookingId} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-display text-lg text-ink">{row.bookTitle || "Titul"}</p>
                <p className="font-mono text-xs text-muted-foreground">
                  {row.borrowerName} · {row.borrowerEmail}
                </p>
                <p className="mt-1 text-sm text-ink">
                  {row.amount.toFixed(2)} €
                  {row.paid ? " · uhradené" : row.waived ? " · odpustené" : ""}
                </p>
              </div>
              {!row.paid && !row.waived && row.amount > 0 ? (
                <div className="flex gap-2">
                  <Button
                    variant="contained"
                    color="secondary"
                    disabled={busy === row.bookingId}
                    sx={{ borderRadius: 0 }}
                    onClick={() => void settle(row.bookingId, "pay")}
                  >
                    Uhradiť
                  </Button>
                  <Button
                    variant="outlined"
                    disabled={busy === row.bookingId}
                    sx={{ borderRadius: 0 }}
                    onClick={() => void settle(row.bookingId, "waive")}
                  >
                    Odpustiť
                  </Button>
                </div>
              ) : null}
            </li>
          ))
        )}
      </ul>
    </ToolShell>
  );
}
