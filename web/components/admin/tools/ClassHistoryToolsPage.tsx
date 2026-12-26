"use client";

import { useActionState, useState } from "react";
import { Link as RaLink } from "react-router-dom";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { AdminEmptyState } from "@/components/admin/AdminEmptyState";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import { AdminFormSubmitButton } from "@/components/forms/form-status";
import {
  BOOKING_STATUS_LABEL,
} from "@/lib/bookings/status";
import { formatDeskDate } from "@/lib/bookings/format";
import type {
  BookingHistory,
  ClassReport,
} from "@/lib/admin/staff-ops";
import {
  fetchClassBookingHistory,
  fetchClassReport,
} from "@/lib/admin/staff-ops";

export function ClassHistoryToolsPage() {
  const notify = useNotify();
  const [className, setClassName] = useState("");
  const [history, setHistory] = useState<BookingHistory | null>(null);
  const [report, setReport] = useState<ClassReport | null>(null);
  const [, loadAction] = useActionState(async (_prev: null, formData: FormData) => {
    const trimmed = String(formData.get("className") ?? className).trim();
    if (!trimmed) return null;
    try {
      const [nextHistory, nextReport] = await Promise.all([
        fetchClassBookingHistory(trimmed),
        fetchClassReport(trimmed),
      ]);
      setHistory(nextHistory);
      setReport(nextReport);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Históriu triedy sa nepodarilo načítať", {
        type: "error",
      });
    }
    return null;
  }, null);

  return (
    <ToolShell
      title="História triedy"
      eyebrow="BookingService · /api/bookings/history/class"
      lead="Výpožičky žiakov podľa triedy z RoleService. Učiteľ na webe vidí len svoju priradenú triedu."
    >
      <form
        className="flex flex-col gap-2 sm:flex-row"
        action={loadAction}
      >
        <TextField
          size="small"
          name="className"
          label="Trieda"
          placeholder="3.A"
          value={className}
          onChange={(event) => setClassName(event.target.value)}
          sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
        />
        <AdminFormSubmitButton
          variant="contained"
          color="secondary"
          disabled={!className.trim()}
          idle="Zobraziť"
          pendingLabel="Načítavam…"
          sx={{ borderRadius: 0 }}
        />
      </form>

      {history ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <ToolCard title="Spolu">
              <p className="font-display text-3xl tabular-nums text-ink">{history.total}</p>
            </ToolCard>
            <ToolCard title="Otvorené">
              <p className="font-display text-3xl tabular-nums text-ink">{history.open}</p>
            </ToolCard>
            <ToolCard title="Po termíne">
              <p className="font-display text-3xl tabular-nums text-stair-2">
                {history.overdue}
              </p>
            </ToolCard>
          </div>
          <ToolCard title={`Lístky · ${history.className ?? className}`}>
            {history.items.length === 0 ? (
              <AdminEmptyState title="Trieda bez výpožičiek" />
            ) : (
              <ul className="divide-y divide-rule dark:divide-white/10">
                {history.items.map((item) => (
                  <li key={item.id} className="py-3">
                    <Button
                      component={RaLink}
                      to={`/bookings/${item.id}/show`}
                      fullWidth
                      sx={{
                        borderRadius: 0,
                        justifyContent: "space-between",
                        px: 0,
                        textAlign: "left",
                      }}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-display text-base text-ink">
                          {item.bookTitle?.trim() || item.bookId}
                        </span>
                        <span className="block truncate font-mono text-[11px] text-muted-foreground">
                          {item.borrowerName} · {item.borrowerEmail}
                        </span>
                      </span>
                      <span className="shrink-0 text-right font-mono text-[11px] text-muted-foreground">
                        {BOOKING_STATUS_LABEL[item.status]}
                        <span className="mt-1 block">{formatDeskDate(item.dueDate)}</span>
                      </span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </ToolCard>
          {report ? (
            <ToolCard title="Žiaci a otvorené výpožičky">
              <ul className="divide-y divide-rule dark:divide-white/10">
                {report.rows.map((student) => (
                  <li key={student.email} className="py-3">
                    <p className="font-display text-base text-ink">{student.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {student.email} · {student.open} otvorené · {student.overdue} po termíne
                    </p>
                  </li>
                ))}
              </ul>
            </ToolCard>
          ) : null}
        </>
      ) : null}
    </ToolShell>
  );
}
