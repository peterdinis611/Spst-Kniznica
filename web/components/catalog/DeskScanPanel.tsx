"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { useAction } from "next-safe-action/hooks";
import { Barcode, ScanLine } from "@/components/icons";
import { useAbility } from "@/components/auth/AbilityProvider";
import { useAuth } from "@/components/auth/AuthProvider";
import { resolveActionAccessToken } from "@/lib/auth/access-token";
import type { DeskBooking } from "@/lib/bookings";
import {
  BOOKING_STATUS,
  checkoutBookingAction,
  returnBookingAction,
  searchBookingsAction,
} from "@/lib/bookings";
import type { BookCopyLookup } from "@/lib/catalog/actions/copies";
import {
  lookupBookCopyAction,
  updateBookCopyStatusAction,
} from "@/lib/catalog/actions/copies";
import { copyStatusCode } from "@/lib/catalog/copy-lookup";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type DeskScanPanelProps = {
  deskBookings: DeskBooking[];
  scanFocus?: boolean;
  onBookingsChanged?: () => void;
};

function ScanSubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={disabled || pending}
      className="h-12 rounded-none bg-ink px-6 text-paper hover:bg-ink/90"
    >
      {pending ? "Hľadám…" : "Vyhľadať"}
    </Button>
  );
}

function pickReservedBooking(
  items: DeskBooking[],
  bookId: string,
): DeskBooking | undefined {
  const reserved = items.filter(
    (item) =>
      item.bookId === bookId &&
      item.status === BOOKING_STATUS.reserved &&
      !item.bookCopyId,
  );
  if (reserved.length === 0) return undefined;
  return [...reserved].sort(
    (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
  )[0];
}

export function DeskScanPanel({
  deskBookings,
  scanFocus = false,
  onBookingsChanged,
}: DeskScanPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [lookup, setLookup] = useState<BookCopyLookup | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();
  const ability = useAbility();
  const { entraEnabled, getAccessToken } = useAuth();
  const canManage = ability.can("manage", "BookingsDesk");

  const lookupCopy = useAction(lookupBookCopyAction);
  const updateCopyStatus = useAction(updateBookCopyStatusAction);
  const search = useAction(searchBookingsAction);
  const checkout = useAction(checkoutBookingAction);
  const returnLoan = useAction(returnBookingAction);

  useEffect(() => {
    if (scanFocus) inputRef.current?.focus();
  }, [scanFocus]);

  useEffect(() => {
    if (canManage) inputRef.current?.focus();
  }, [canManage]);

  async function resolveToken() {
    return resolveActionAccessToken({ entraEnabled, getAccessToken });
  }

  const [, submitLookup] = useActionState(async (_prev: null, formData: FormData) => {
    const trimmed = String(formData.get("code") ?? code).trim();
    if (!trimmed) return null;
    setError(null);
    setMessage(null);
    setLookup(null);
    const accessToken = await resolveToken();
    const result = await lookupCopy.executeAsync({ code: trimmed, accessToken });
    if (result?.serverError) {
      setError(result.serverError);
      return null;
    }
    if (result?.validationErrors) {
      setError("Zadaj platný kód výtlačku.");
      return null;
    }
    if (result?.data) {
      setLookup(result.data);
      setCode("");
    }
    return null;
  }, null);

  function issueCopy() {
    if (!lookup) return;
    startBusy(async () => {
      setError(null);
      setMessage(null);
      const accessToken = await resolveToken();
      let booking = pickReservedBooking(deskBookings, lookup.bookId);
      if (!booking) {
        const found = await search.executeAsync({
          accessToken: accessToken ?? undefined,
          bookId: lookup.bookId,
          status: BOOKING_STATUS.reserved,
          page: 1,
          pageSize: 50,
        });
        if (found?.serverError) {
          setError(found.serverError);
          return;
        }
        booking = pickReservedBooking(found?.data?.items ?? [], lookup.bookId);
      }
      if (!booking) {
        setError("Pre tento titul nie je rezervácia bez priradeného výtlačku.");
        return;
      }
      const result = await checkout.executeAsync({
        accessToken: accessToken ?? undefined,
        id: booking.id,
        bookCopyId: lookup.copyId,
      });
      if (result?.serverError) {
        setError(result.serverError);
        return;
      }
      setMessage(`Vydané: ${lookup.bookTitle} (${lookup.inventoryNumber})`);
      setLookup(null);
      onBookingsChanged?.();
    });
  }

  function returnCopy() {
    if (!lookup) return;
    startBusy(async () => {
      setError(null);
      setMessage(null);
      const accessToken = await resolveToken();
      const found = await search.executeAsync({
        accessToken: accessToken ?? undefined,
        bookCopyId: lookup.copyId,
        page: 1,
        pageSize: 20,
      });
      if (found?.serverError) {
        setError(found.serverError);
        return;
      }
      const items = found?.data?.items ?? [];
      const booking = items.find(
        (item) =>
          item.status === BOOKING_STATUS.active ||
          item.status === BOOKING_STATUS.overdue,
      );
      if (!booking) {
        setError("Pre tento výtlačok nie je aktívna výpožička.");
        return;
      }
      const result = await returnLoan.executeAsync({
        accessToken: accessToken ?? undefined,
        id: booking.id,
      });
      if (result?.serverError) {
        setError(result.serverError);
        return;
      }
      setMessage(`Vrátené: ${lookup.bookTitle} (${lookup.inventoryNumber})`);
      setLookup(null);
      onBookingsChanged?.();
    });
  }

  function setCopyStatus(status: 0 | 3 | 4 | 5 | 6) {
    if (!lookup) return;
    if (lookup.status === 1 || lookup.status === 2) {
      setError("Požičaný alebo rezervovaný výtlačok mení len výdaj a vrátenie.");
      return;
    }
    if (status === 3) {
      const ok = window.confirm(
        `Označiť ${lookup.inventoryNumber} ako stratený?`,
      );
      if (!ok) return;
    }
    if (status === 5) {
      const ok = window.confirm(
        `Označiť ${lookup.inventoryNumber} ako poškodený?`,
      );
      if (!ok) return;
    }
    startBusy(async () => {
      setError(null);
      setMessage(null);
      const accessToken = await resolveToken();
      const result = await updateCopyStatus.executeAsync({
        accessToken: accessToken ?? undefined,
        bookId: lookup.bookId,
        copyId: lookup.copyId,
        status,
      });
      if (result?.serverError) {
        setError(result.serverError);
        return;
      }
      if (result?.validationErrors) {
        setError("Neplatný stav výtlačku.");
        return;
      }
      if (result?.data) {
        const next = {
          ...lookup,
          status: copyStatusCode(result.data.status),
          statusLabel: result.data.statusLabel,
        };
        setLookup(next);
        setMessage(
          `Stav výtlačku: ${result.data.statusLabel} (${lookup.inventoryNumber})`,
        );
        onBookingsChanged?.();
      }
    });
  }

  if (!canManage) return null;

  return (
    <section
      className="reveal reveal-delay-2 mt-8 border border-ink bg-paper-deep p-5 dark:border-white/15"
      aria-label="Skener výtlačkov"
    >
      <div className="flex flex-wrap items-center gap-3">
        <ScanLine className="size-5 text-accent" aria-hidden />
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
            Skener
          </p>
          <h2 className="font-display text-2xl text-ink">Výdaj a vrátenie</h2>
        </div>
      </div>

      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-stretch"
        action={submitLookup}
      >
        <label className="relative block min-w-0 flex-1">
          <span className="sr-only">Inventárne číslo alebo čiarový kód</span>
          <Barcode
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            ref={inputRef}
            name="code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Inventárne číslo / čiarový kód"
            autoComplete="off"
            spellCheck={false}
            className="h-12 rounded-none border-ink bg-paper pr-3 pl-10 font-mono text-sm dark:border-white/20"
          />
        </label>
        <ScanSubmitButton disabled={!code.trim()} />
      </form>

      {error ? (
        <p className="mt-3 text-sm text-stair-2" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="mt-3 text-sm text-sage" role="status">
          {message}
        </p>
      ) : null}

      {lookup ? (
        <div className="mt-5 border border-rule bg-paper p-4 dark:border-white/10">
          <p className="font-display text-xl text-ink">{lookup.bookTitle}</p>
          <p className="mt-1 text-sm text-muted-foreground">{lookup.bookAuthor}</p>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 font-mono text-xs text-muted-foreground">
            <div>
              <dt className="inline">Inventárne č. </dt>
              <dd className="inline text-ink">{lookup.inventoryNumber}</dd>
            </div>
            {lookup.barcode ? (
              <div>
                <dt className="inline">Čiarový kód </dt>
                <dd className="inline text-ink">{lookup.barcode}</dd>
              </div>
            ) : null}
            <div>
              <dt className="inline">Stav výtlačku </dt>
              <dd
                className={cn(
                  "inline",
                  lookup.status === 0 ? "text-sage" : "text-ink",
                )}
              >
                {lookup.statusLabel}
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={busy || checkout.isPending}
              className="h-10 rounded-none bg-ink px-4 text-paper hover:bg-ink/85"
              onClick={() => issueCopy()}
            >
              {busy ? "Ukladám…" : "Vydať"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || returnLoan.isPending}
              className="h-10 rounded-none border-ink"
              onClick={() => returnCopy()}
            >
              Vrátiť
            </Button>
          </div>
          {lookup.status === 1 || lookup.status === 2 ? (
            <p className="mt-3 border-t border-rule pt-3 text-sm text-muted-foreground dark:border-white/10">
              Požičaný a rezervovaný stav mení len výdaj alebo vrátenie.
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-rule pt-3 dark:border-white/10">
              {lookup.status !== 3 ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || updateCopyStatus.isPending}
                  className="h-9 rounded-none border-stair-2 text-stair-2"
                  onClick={() => setCopyStatus(3)}
                >
                  Stratený
                </Button>
              ) : null}
              {lookup.status !== 5 ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || updateCopyStatus.isPending}
                  className="h-9 rounded-none border-orange-700/50 text-orange-800 dark:text-orange-200"
                  onClick={() => setCopyStatus(5)}
                >
                  Poškodený
                </Button>
              ) : null}
              {lookup.status !== 6 ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || updateCopyStatus.isPending}
                  className="h-9 rounded-none border-sky-700/50 text-sky-800 dark:text-sky-200"
                  onClick={() => setCopyStatus(6)}
                >
                  Inventúra
                </Button>
              ) : null}
              {lookup.status !== 4 ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || updateCopyStatus.isPending}
                  className="h-9 rounded-none border-amber-700/50 text-amber-800 dark:text-amber-200"
                  onClick={() => setCopyStatus(4)}
                >
                  Údržba
                </Button>
              ) : null}
              {lookup.status !== 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || updateCopyStatus.isPending}
                  className="h-9 rounded-none border-sage text-sage"
                  onClick={() => setCopyStatus(0)}
                >
                  Obnoviť dostupný
                </Button>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}