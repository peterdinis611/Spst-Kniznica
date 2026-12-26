"use client";

import { useEffect, useState } from "react";
import { useAction } from "next-safe-action/hooks";
import { useAuth } from "@/components/auth/AuthProvider";
import { Input } from "@/components/ui/input";
import { resolveActionAccessToken } from "@/lib/auth/access-token";
import { formatDeskDate } from "@/lib/bookings/format";
import { BOOKING_STATUS_LABEL } from "@/lib/bookings/status";
import {
  getClassHistoryAction,
  getReaderHistoryAction,
} from "@/lib/bookings/history";
import type { BookingHistory } from "@/lib/bookings/history-map";

type BookingHistoryPanelProps = {
  canReadClassLoans: boolean;
  canManageDesk: boolean;
  className?: string;
  /** Storybook seed. When set, history actions are skipped. */
  initialHistory?: BookingHistory | null;
};

export function BookingHistoryPanel({
  canReadClassLoans,
  canManageDesk,
  className,
  initialHistory,
}: BookingHistoryPanelProps) {
  const { entraEnabled, getAccessToken } = useAuth();
  const reader = useAction(getReaderHistoryAction);
  const klass = useAction(getClassHistoryAction);
  const [mode, setMode] = useState<"mine" | "class">(
    canReadClassLoans && !canManageDesk ? "class" : "mine",
  );
  const [staffClass, setStaffClass] = useState(className ?? "");
  const [history, setHistory] = useState<BookingHistory | null>(initialHistory ?? null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (className?.trim()) setStaffClass(className);
  }, [className]);

  // Load when the reader switches mine/class or the staff class changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload on mode/class change
  useEffect(() => {
    if (initialHistory !== undefined) return;
    let cancelled = false;
    void (async () => {
      try {
        const accessToken = await resolveActionAccessToken({
          entraEnabled,
          getAccessToken,
        });
        const resolvedClass = canManageDesk
          ? staffClass.trim()
          : className?.trim() || undefined;
        if (mode === "class" && canManageDesk && !resolvedClass) {
          setHistory(null);
          setError("Zadajte triedu, napríklad 3.A.");
          return;
        }
        const result =
          mode === "class"
            ? await klass.executeAsync({
                accessToken,
                className: canManageDesk ? resolvedClass : undefined,
              })
            : await reader.executeAsync({ accessToken });
        if (cancelled) return;
        if (result?.data) {
          setHistory(result.data);
          setError(null);
        } else if (result?.serverError) {
          setError(result.serverError);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "História sa nenačítala.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, className, staffClass, canManageDesk, entraEnabled, initialHistory]);

  return (
    <section
      className="mt-10 border-t border-rule pt-8 dark:border-white/10"
      aria-labelledby="booking-history-heading"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] text-sage uppercase">
            História lístkov
          </p>
          <h2
            id="booking-history-heading"
            className="mt-2 font-display text-3xl tracking-tight text-ink"
          >
            {mode === "class" ? "Trieda" : "Moje výpožičky"}
          </h2>
        </div>
        {canReadClassLoans ? (
          <div className="flex flex-wrap items-center gap-2">
            {mode === "class" && canManageDesk ? (
              <Input
                value={staffClass}
                onChange={(event) => setStaffClass(event.target.value)}
                placeholder="Trieda (napr. 3.A)"
                aria-label="Trieda pre históriu"
                className="h-9 w-[9.5rem] rounded-none border-rule bg-paper-deep px-3 text-sm dark:border-white/15"
              />
            ) : null}
            <button
              type="button"
              className={
                mode === "mine"
                  ? "border border-ink bg-ink px-3 py-1.5 font-mono text-[11px] tracking-[0.12em] text-paper uppercase"
                  : "border border-rule px-3 py-1.5 font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase"
              }
              onClick={() => setMode("mine")}
            >
              Moje
            </button>
            <button
              type="button"
              className={
                mode === "class"
                  ? "border border-ink bg-ink px-3 py-1.5 font-mono text-[11px] tracking-[0.12em] text-paper uppercase"
                  : "border border-rule px-3 py-1.5 font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase"
              }
              onClick={() => setMode("class")}
            >
              Trieda
            </button>
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="mt-4 text-sm text-stair-2" role="alert">
          {error}
        </p>
      ) : null}

      {history ? (
        <>
          <dl className="mt-5 grid grid-cols-3 border border-rule dark:border-white/10">
            <div className="border-r border-rule px-3 py-4 dark:border-white/10">
              <dt className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                Spolu
              </dt>
              <dd className="mt-1 font-display text-2xl tabular-nums text-ink">
                {history.total}
              </dd>
            </div>
            <div className="border-r border-rule px-3 py-4 dark:border-white/10">
              <dt className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                Otvorené
              </dt>
              <dd className="mt-1 font-display text-2xl tabular-nums text-ink">
                {history.open}
              </dd>
            </div>
            <div className="px-3 py-4">
              <dt className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                Po termíne
              </dt>
              <dd className="mt-1 font-display text-2xl tabular-nums text-stair-2">
                {history.overdue}
              </dd>
            </div>
          </dl>
          {history.items.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              {mode === "class"
                ? "Trieda zatiaľ nemá žiadne výpožičky."
                : "Zatiaľ nemáte žiadne výpožičky."}
            </p>
          ) : (
          <ol className="mt-4 divide-y divide-rule dark:divide-white/10">
            {history.items.slice(0, 8).map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate font-display text-lg text-ink">
                    {item.bookTitle?.trim() || "Titul"}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {mode === "class" ? `${item.borrowerName} · ` : ""}
                    {formatDeskDate(item.dueDate)}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
                  {BOOKING_STATUS_LABEL[item.status]}
                </span>
              </li>
            ))}
          </ol>
          )}
        </>
      ) : !error ? (
        <p className="mt-4 text-sm text-muted-foreground">Načítavam históriu…</p>
      ) : null}
    </section>
  );
}
