"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useAction } from "next-safe-action/hooks";
import { ArrowLeft, ArrowRight, Clock, Ticket } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BOOKING_STATUS,
  BOOKING_STATUS_LABEL,
  duePhrase,
  formatDeskDate,
  renewBookingAction,
} from "@/lib/bookings";
import type {
  ReaderCalendar,
  ReaderCalendarItem,
} from "@/lib/bookings/calendar";
import { toast } from "@/lib/toast";
import {
  WEEKDAY_LABELS_SK,
  groupLoansByDueDay,
  localDateKey,
  monthGrid,
  monthTitleSk,
} from "@/lib/bookings/calendar";
import { cn } from "@/lib/utils";

type LoanCalendarProps = {
  calendar: ReaderCalendar;
  compact?: boolean;
  openingHours?: string | null;
  onChanged?: () => void;
};

function padCount(n: number) {
  return String(n).padStart(2, "0");
}

function dayTone(loans: ReaderCalendarItem[]) {
  if (loans.some((item) => item.status === BOOKING_STATUS.overdue)) return "overdue";
  if (loans.some((item) => item.status === BOOKING_STATUS.reserved)) return "reserved";
  if (loans.length > 0) return "due";
  return "empty";
}

export function LoanCalendar({
  calendar,
  compact = false,
  openingHours,
  onChanged,
}: LoanCalendarProps) {
  const todayKey = localDateKey(new Date());
  const now = new Date();
  const [cursor, setCursor] = useState({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [selectedKey, setSelectedKey] = useState(todayKey);

  const byDay = useMemo(() => groupLoansByDueDay(calendar.items), [calendar.items]);
  const cells = useMemo(
    () => monthGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month],
  );
  const selectedLoans = byDay.get(selectedKey) ?? [];
  const upcoming = calendar.items;

  function shiftMonth(delta: number) {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }

  function goToday() {
    const current = new Date();
    setCursor({ year: current.getFullYear(), month: current.getMonth() });
    setSelectedKey(localDateKey(current));
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden border border-rule bg-paper dark:border-white/10 dark:bg-white/[0.02]",
        compact ? "p-4 sm:p-5" : "p-5 sm:p-7",
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.28]"
        aria-hidden
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--rule) 80%, transparent) 1px, transparent 0)",
          backgroundSize: "16px 16px",
        }}
      />

      <div className="relative grid gap-6 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-start">
        <div>
          <p className="font-mono text-[10px] tracking-[0.22em] text-sage uppercase">
            Termínový lístok
          </p>
          <p className="mt-3 font-display text-[clamp(3.4rem,10vw,6.4rem)] leading-[0.82] tracking-tight text-ink tabular-nums">
            {padCount(calendar.borrowedCount)}
          </p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
            {calendar.borrowedCount === 1
              ? "kniha je teraz požičaná"
              : calendar.borrowedCount >= 2 && calendar.borrowedCount <= 4
                ? "knihy sú teraz požičané"
                : "kníh je teraz požičaných"}
            {calendar.reservedCount > 0
              ? ` · ${calendar.reservedCount} ${calendar.reservedCount === 1 ? "rezervácia čaká" : "rezervácie čakajú"} na výdaj`
              : ""}
            .
          </p>
          {openingHours ? (
            <p className="mt-2 font-mono text-[11px] text-muted-foreground">
              Výdaj · {openingHours}
            </p>
          ) : null}

          <dl className="mt-6 grid grid-cols-3 border border-rule dark:border-white/10">
            {[
              { label: "Otvorené", value: calendar.openCount },
              { label: "Rezervácie", value: calendar.reservedCount },
              { label: "Po termíne", value: calendar.overdueCount, alert: calendar.overdueCount > 0 },
            ].map((stat, index) => (
              <div
                key={stat.label}
                className={cn(
                  "px-3 py-3",
                  index > 0 && "border-l border-rule dark:border-white/10",
                  stat.alert && "bg-stair-2/10",
                )}
              >
                <dt className="font-mono text-[9px] tracking-[0.16em] text-muted-foreground uppercase">
                  {stat.label}
                </dt>
                <dd
                  className={cn(
                    "mt-1 font-display text-2xl tabular-nums",
                    stat.alert ? "text-stair-2" : "text-ink",
                  )}
                >
                  {padCount(stat.value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
                Mesiac vrátenia
              </p>
              <h2 className="mt-1 font-display text-[clamp(1.8rem,4vw,2.8rem)] leading-none tracking-tight text-ink">
                {monthTitleSk(cursor.year, cursor.month)}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-none"
                onClick={() => shiftMonth(-1)}
                aria-label="Predchádzajúci mesiac"
              >
                <ArrowLeft className="size-4" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-none"
                onClick={goToday}
              >
                Dnes
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-none"
                onClick={() => shiftMonth(1)}
                aria-label="Nasledujúci mesiac"
              >
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>

          <div
            className="mt-5 grid grid-cols-7 border-t border-l border-rule dark:border-white/10"
            aria-label="Kalendár termínov vrátenia"
          >
            {WEEKDAY_LABELS_SK.map((label) => (
              <div
                key={label}
                className="border-r border-b border-rule bg-paper-deep/70 px-1 py-2 text-center font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase dark:border-white/10 dark:bg-white/[0.03]"
              >
                {label}
              </div>
            ))}
            {cells.map((cell) => {
              const key = localDateKey(cell);
              const inMonth = cell.getMonth() === cursor.month;
              const loans = byDay.get(key) ?? [];
              const tone = dayTone(loans);
              const selected = key === selectedKey;
              const isToday = key === todayKey;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${cell.getDate()}. ${monthTitleSk(cell.getFullYear(), cell.getMonth())}${
                    loans.length ? `, ${loans.length} na vrátenie` : ""
                  }`}
                  onClick={() => {
                    setSelectedKey(key);
                    if (!inMonth) {
                      setCursor({ year: cell.getFullYear(), month: cell.getMonth() });
                    }
                  }}
                  className={cn(
                    "relative min-h-[3.15rem] border-r border-b border-rule px-1 py-1.5 text-left transition sm:min-h-[4.1rem] dark:border-white/10",
                    inMonth ? "bg-paper dark:bg-transparent" : "bg-paper-deep/40 text-muted-foreground",
                    selected && "bg-mint/70 dark:bg-sage/20",
                    isToday && "shadow-[inset_0_0_0_1px_var(--sage)]",
                    tone === "overdue" && "bg-stair-2/12",
                  )}
                >
                  <span className="font-mono text-[11px] tabular-nums text-ink">
                    {cell.getDate()}
                  </span>
                  {loans.length > 0 ? (
                    <span className="mt-1 flex flex-wrap gap-0.5">
                      {loans.slice(0, compact ? 2 : 3).map((loan) => (
                        <span
                          key={loan.id}
                          className={cn(
                            "h-1.5 w-1.5",
                            loan.status === BOOKING_STATUS.overdue
                              ? "bg-stair-2"
                              : loan.status === BOOKING_STATUS.reserved
                                ? "bg-stair-1"
                                : "bg-sage",
                          )}
                          aria-hidden
                        />
                      ))}
                      {loans.length > (compact ? 2 : 3) ? (
                        <span className="font-mono text-[9px] text-muted-foreground">
                          +{loans.length - (compact ? 2 : 3)}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="relative mt-6 grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="calendar-day-heading">
          <div className="flex items-end justify-between gap-3 border-b border-rule pb-3 dark:border-white/10">
            <h3
              id="calendar-day-heading"
              className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase"
            >
              Termín {formatDeskDate(`${selectedKey}T12:00:00`)}
            </h3>
            <span className="font-display text-2xl tabular-nums text-ink">
              {padCount(selectedLoans.length)}
            </span>
          </div>
          {selectedLoans.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              V tento deň nemáš naplánované vrátenie.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-rule dark:divide-white/10">
              {selectedLoans.map((loan) => (
                <LoanSlip key={loan.id} loan={loan} onChanged={onChanged} />
              ))}
            </ul>
          )}
        </section>

        {!compact ? (
          <section aria-labelledby="calendar-upcoming-heading">
            <div className="flex items-end justify-between gap-3 border-b border-rule pb-3 dark:border-white/10">
              <h3
                id="calendar-upcoming-heading"
                className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase"
              >
                Všetky otvorené termíny
              </h3>
              <span className="font-display text-2xl tabular-nums text-ink">
                {padCount(upcoming.length)}
              </span>
            </div>
            {upcoming.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Nemáš otvorenú výpožičku ani rezerváciu.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-rule dark:divide-white/10">
                {upcoming.map((loan) => (
                  <LoanSlip key={loan.id} loan={loan} showDate onChanged={onChanged} />
                ))}
              </ul>
            )}
          </section>
        ) : upcoming.length > 0 ? (
          <section aria-labelledby="calendar-next-heading">
            <h3
              id="calendar-next-heading"
              className="border-b border-rule pb-3 font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase dark:border-white/10"
            >
              Najbližší termín
            </h3>
            <div className="mt-3">
              <LoanSlip loan={upcoming[0]!} showDate onChanged={onChanged} />
            </div>
            <Button
              render={<Link href="/library/calendar" prefetch="navigation" />}
              className="mt-4 rounded-none bg-accent text-accent-foreground hover:bg-accent-deep"
            >
              Celý kalendár
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </section>
        ) : (
          <p className="self-center text-sm text-muted-foreground">
            Keď si požičiaš knihu, termín vrátenia sa objaví v mriežke.
          </p>
        )}
      </div>
    </div>
  );
}

function LoanSlip({
  loan,
  showDate = false,
  onChanged,
}: {
  loan: ReaderCalendarItem;
  showDate?: boolean;
  onChanged?: () => void;
}) {
  const overdue = loan.status === BOOKING_STATUS.overdue;
  const reserved = loan.status === BOOKING_STATUS.reserved;
  const deadline = reserved && loan.pickupBy ? loan.pickupBy : loan.dueDate;
  const renew = useAction(renewBookingAction);
  const [, startRenew] = useTransition();
  const [error, renewAction, busy] = useActionState(async () => {
    const result = await renew.executeAsync({ id: loan.id });
    if (result?.data) {
      onChanged?.();
      toast.renewed({
        description: "Nový termín je uložený na lístku.",
        book: loan.bookTitle
          ? {
              title: loan.bookTitle,
              author: loan.bookAuthor || undefined,
            }
          : undefined,
        meta: [{ label: "Termín", value: formatDeskDate(result.data.dueDate) }],
      });
      return null;
    }
    const message = result?.serverError ?? "Predĺženie zlyhalo.";
    toast.error({
      title: "Predĺženie zlyhalo",
      description: message,
      book: loan.bookTitle
        ? { title: loan.bookTitle, author: loan.bookAuthor || undefined }
        : undefined,
    });
    return message;
  }, null);

  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <Badge
          variant="outline"
          className={cn("rounded-none", overdue && "border-stair-2 text-stair-2")}
        >
          {BOOKING_STATUS_LABEL[loan.status]}
        </Badge>
        <p className="mt-2 font-display text-xl leading-snug text-ink">
          <Link href={`/books/${loan.bookId}`} className="hover:text-sage">
            {loan.bookTitle || "Titul"}
          </Link>
        </p>
        {loan.bookAuthor ? (
          <p className="text-xs text-muted-foreground">{loan.bookAuthor}</p>
        ) : null}
        {loan.canRenew ? (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => startRenew(() => renewAction())}
            className="mt-2 rounded-none"
          >
            {busy ? "Predlžujem…" : "Predĺžiť výpožičku"}
          </Button>
        ) : null}
        {error ? (
          <p className="mt-1 text-xs text-stair-2" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {overdue ? (
          <Ticket className="size-3.5 shrink-0 text-stair-2" aria-hidden />
        ) : (
          <Clock className="size-3.5 shrink-0" aria-hidden />
        )}
        <span>
          {reserved
            ? `vyzdvihnúť ${duePhrase(deadline, loan.status)}`
            : duePhrase(deadline, loan.status)}
          {showDate ? ` · ${formatDeskDate(deadline)}` : ""}
        </span>
      </p>
    </li>
  );
}
