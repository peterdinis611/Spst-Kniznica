"use client";

import { useEffect, useEffectEvent } from "react";
import Link from "next/link";
import { useAction } from "next-safe-action/hooks";
import { ArrowRight } from "@/components/icons";
import { useAbility } from "@/components/auth/AbilityProvider";
import { useAuth } from "@/components/auth/AuthProvider";
import { useHydrated } from "@/hooks/use-hydrated";
import { resolveActionAccessToken } from "@/lib/auth/access-token";
import type { BookingStatusCode, DeskBooking } from "@/lib/bookings";
import {
  BOOKING_STATUS,
  BOOKING_STATUS_LABEL,
  duePhrase,
  formatDeskDate,
  normalizeBookingStatus,
  searchBookingsAction,
} from "@/lib/bookings";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type BookOpenTicketsProps = {
  bookId: string;
  /** Storybook seed. When set, the bookings search action is skipped. */
  initialItems?: DeskBooking[];
};

function isOpenStatus(status: number): boolean {
  return (
    status === BOOKING_STATUS.reserved ||
    status === BOOKING_STATUS.active ||
    status === BOOKING_STATUS.overdue
  );
}

export function BookOpenTickets({ bookId, initialItems }: BookOpenTicketsProps) {
  const hydrated = useHydrated();
  const { ready, entraEnabled, getAccessToken } = useAuth();
  const authReady = hydrated && ready;
  const ability = useAbility();
  const search = useAction(searchBookingsAction);

  const loadOpenTickets = useEffectEvent(async () => {
    if (initialItems) return;
    if (!authReady || !ability.can("access", "BookingsPage")) return;
    try {
      const accessToken = await resolveActionAccessToken({
        entraEnabled,
        getAccessToken,
      });
      search.execute({
        bookId,
        page: 1,
        pageSize: 8,
        accessToken: accessToken ?? undefined,
      });
    } catch {
      /* ignore */
    }
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload on auth/title/seed change; Effect Event sees latest ability/token helpers
  useEffect(() => {
    void loadOpenTickets();
  }, [authReady, bookId, entraEnabled, initialItems]);

  if (!authReady || !ability.can("access", "BookingsPage")) {
    return null;
  }

  const source = initialItems ?? search.result?.data?.items ?? [];
  const items = source.filter((item) =>
    isOpenStatus(normalizeBookingStatus(item.status)),
  );

  if (items.length === 0) {
    return null;
  }

  const canSeeNames = ability.can("manage", "BookingsDesk");

  return (
    <section className="mt-8 max-w-xl border border-rule">
      <div className="flex items-end justify-between gap-3 border-b border-rule px-4 py-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.22em] text-muted-foreground uppercase">
            Otvorené lístky
          </p>
          <p className="mt-1 font-display text-2xl text-ink">
            {items.length}{" "}
            <span className="font-sans text-sm font-normal text-muted-foreground">
              {canSeeNames ? "na tomto titule" : "tvoje na tomto titule"}
            </span>
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="rounded-none border-ink"
          render={<Link href={`/bookings?book=${bookId}`} />}
        >
          Pult
          <ArrowRight className="size-3.5" aria-hidden />
        </Button>
      </div>
      <ul className="divide-y divide-rule">
        {items.map((item) => {
          const status = normalizeBookingStatus(item.status) as BookingStatusCode;
          return (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                {canSeeNames ? (
                  <>
                    <p className="truncate text-sm font-medium text-ink">
                      {item.borrowerName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.borrowerEmail}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Tvoja rezervácia / výpožička
                  </p>
                )}
              </div>
              <div className="text-right">
                <p
                  className={cn(
                    "font-display text-xs tracking-[0.14em] uppercase",
                    status === BOOKING_STATUS.overdue
                      ? "text-stair-2"
                      : "text-ink",
                  )}
                >
                  {BOOKING_STATUS_LABEL[status]}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatDeskDate(item.dueDate)} · {duePhrase(item.dueDate, status)}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
