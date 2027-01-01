"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { useAction } from "next-safe-action/hooks";
import { Barcode, ScanLine } from "@/components/icons";
import { useAbility } from "@/components/auth/AbilityProvider";
import { useAuth } from "@/components/auth/AuthProvider";
import { useAnnounce } from "@/components/a11y/LiveAnnouncer";
import { resolveActionAccessToken } from "@/lib/auth/access-token";
import type { DeskBooking } from "@/lib/bookings";
import {
  BOOKING_STATUS,
  checkoutBookingAction,
  returnBookingAction,
  searchBookingsAction,
} from "@/lib/bookings";
import { searchBooksAction } from "@/lib/catalog/actions";
import type { CatalogBook } from "@/lib/catalog";
import type {
  BookCopyLookup,
  StaffBookCopies,
} from "@/lib/catalog/actions/copies";
import {
  getStaffBookCopiesAction,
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

function ScanSubmitButton({
  disabled,
  idle,
}: {
  disabled: boolean;
  idle: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={disabled || pending}
      className="h-12 rounded-none bg-ink px-6 text-paper hover:bg-ink/90"
    >
      {pending ? "Hľadám…" : idle}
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
  const [titleQuery, setTitleQuery] = useState("");
  const [titleHits, setTitleHits] = useState<CatalogBook[]>([]);
  const [staffCopies, setStaffCopies] = useState<StaffBookCopies | null>(null);
  const [lookup, setLookup] = useState<BookCopyLookup | null>(null);
  const [pendingStatus, setPendingStatus] = useState<3 | 5 | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();
  const ability = useAbility();
  const { entraEnabled, getAccessToken } = useAuth();
  const announce = useAnnounce();
  const canManage = ability.can("manage", "BookingsDesk");

  const lookupCopy = useAction(lookupBookCopyAction);
  const staffCopiesAction = useAction(getStaffBookCopiesAction);
  const titleSearch = useAction(searchBooksAction);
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

  function reportError(text: string) {
    setError(text);
    announce(text, "assertive");
  }

  function reportMessage(text: string) {
    setMessage(text);
    announce(text);
  }

  const [, submitLookup] = useActionState(async (_prev: null, formData: FormData) => {
    const trimmed = String(formData.get("code") ?? code).trim();
    if (!trimmed) return null;
    setError(null);
    setMessage(null);
    setLookup(null);
    setStaffCopies(null);
    setPendingStatus(null);
    const accessToken = await resolveToken();
    const result = await lookupCopy.executeAsync({ code: trimmed, accessToken });
    if (result?.serverError) {
      reportError(result.serverError);
      return null;
    }
    if (result?.validationErrors) {
      reportError("Zadaj platný kód výtlačku.");
      return null;
    }
    if (result?.data) {
      setLookup(result.data);
      setCode("");
      reportMessage(
        `Nájdený výtlačok ${result.data.inventoryNumber}: ${result.data.bookTitle}, ${result.data.statusLabel}.`,
      );
    }
    return null;
  }, null);

  const [, submitTitleSearch] = useActionState(
    async (_prev: null, formData: FormData) => {
      const trimmed = String(formData.get("title") ?? titleQuery).trim();
      if (!trimmed) return null;
      setError(null);
      setMessage(null);
      setLookup(null);
      setStaffCopies(null);
      setTitleHits([]);
      setPendingStatus(null);
      const result = await titleSearch.executeAsync({
        search: trimmed,
        page: 1,
        pageSize: 8,
      });
      if (result?.serverError) {
        reportError(result.serverError);
        return null;
      }
      const items = result?.data?.items ?? [];
      setTitleHits(items);
      reportMessage(
        items.length === 0
          ? "Podľa názvu sa nenašiel žiadny titul."
          : `Nájdených ${items.length} titulov. Vyber knihu a potom výtlačok.`,
      );
      return null;
    },
    null,
  );

  function chooseBook(book: CatalogBook) {
    startBusy(async () => {
      setError(null);
      setMessage(null);
      setLookup(null);
      setPendingStatus(null);
      const accessToken = await resolveToken();
      const result = await staffCopiesAction.executeAsync({
        bookId: book.id,
        accessToken,
      });
      if (result?.serverError) {
        reportError(result.serverError);
        return;
      }
      if (result?.validationErrors) {
        reportError("Túto knihu sa nepodarilo načítať.");
        return;
      }
      if (result?.data) {
        setStaffCopies(result.data);
        reportMessage(
          `${result.data.title}: ${result.data.copies.length} výtlačkov. Vyber inventárne číslo.`,
        );
      }
    });
  }

  function chooseCopy(copy: StaffBookCopies["copies"][number]) {
    if (!staffCopies) return;
    const next: BookCopyLookup = {
      copyId: copy.copyId,
      bookId: staffCopies.bookId,
      inventoryNumber: copy.inventoryNumber,
      barcode: copy.barcode,
      status: copy.status,
      statusLabel: copy.statusLabel,
      bookTitle: staffCopies.title,
      bookAuthor: staffCopies.author,
    };
    setLookup(next);
    setPendingStatus(null);
    reportMessage(
      `Vybraný výtlačok ${copy.inventoryNumber}: ${staffCopies.title}, ${copy.statusLabel}.`,
    );
  }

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
          reportError(found.serverError);
          return;
        }
        booking = pickReservedBooking(found?.data?.items ?? [], lookup.bookId);
      }
      if (!booking) {
        reportError("Pre tento titul nie je rezervácia bez priradeného výtlačku.");
        return;
      }
      const result = await checkout.executeAsync({
        accessToken: accessToken ?? undefined,
        id: booking.id,
        bookCopyId: lookup.copyId,
      });
      if (result?.serverError) {
        reportError(result.serverError);
        return;
      }
      reportMessage(`Vydané: ${lookup.bookTitle} (${lookup.inventoryNumber})`);
      setLookup(null);
      setStaffCopies(null);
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
        reportError(found.serverError);
        return;
      }
      const items = found?.data?.items ?? [];
      const booking = items.find(
        (item) =>
          item.status === BOOKING_STATUS.active ||
          item.status === BOOKING_STATUS.overdue,
      );
      if (!booking) {
        reportError("Pre tento výtlačok nie je aktívna výpožička.");
        return;
      }
      const result = await returnLoan.executeAsync({
        accessToken: accessToken ?? undefined,
        id: booking.id,
      });
      if (result?.serverError) {
        reportError(result.serverError);
        return;
      }
      reportMessage(`Vrátené: ${lookup.bookTitle} (${lookup.inventoryNumber})`);
      setLookup(null);
      setStaffCopies(null);
      onBookingsChanged?.();
    });
  }

  function applyCopyStatus(status: 0 | 3 | 4 | 5 | 6) {
    if (!lookup) return;
    startBusy(async () => {
      setError(null);
      setMessage(null);
      setPendingStatus(null);
      const accessToken = await resolveToken();
      const result = await updateCopyStatus.executeAsync({
        accessToken: accessToken ?? undefined,
        bookId: lookup.bookId,
        copyId: lookup.copyId,
        status,
      });
      if (result?.serverError) {
        reportError(result.serverError);
        return;
      }
      if (result?.validationErrors) {
        reportError("Neplatný stav výtlačku.");
        return;
      }
      if (result?.data) {
        const next = {
          ...lookup,
          status: copyStatusCode(result.data.status),
          statusLabel: result.data.statusLabel,
        };
        setLookup(next);
        reportMessage(
          `Stav výtlačku: ${result.data.statusLabel} (${lookup.inventoryNumber})`,
        );
        onBookingsChanged?.();
      }
    });
  }

  function setCopyStatus(status: 0 | 3 | 4 | 5 | 6) {
    if (!lookup) return;
    if (lookup.status === 1 || lookup.status === 2) {
      reportError("Požičaný alebo rezervovaný výtlačok mení len výdaj a vrátenie.");
      return;
    }
    if (status === 3 || status === 5) {
      setPendingStatus(status);
      setError(null);
      return;
    }
    applyCopyStatus(status);
  }

  if (!canManage) return null;

  return (
    <section
      className="reveal reveal-delay-2 mt-8 border border-ink bg-paper-deep p-5 dark:border-white/15"
      aria-labelledby="desk-issue-heading"
    >
      <div className="flex flex-wrap items-center gap-3">
        <ScanLine className="size-5 text-accent" aria-hidden />
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
            Pult
          </p>
          <h2 id="desk-issue-heading" className="font-display text-2xl text-ink">
            Výdaj a vrátenie
          </h2>
        </div>
      </div>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Výtlačok nájdeš inventárnym číslom, čiarovým kódom alebo názvom knihy.
        Fyzický skener nie je potrebný.
      </p>

      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-stretch"
        action={submitLookup}
      >
        <label className="relative block min-w-0 flex-1" htmlFor="desk-copy-code">
          <span className="sr-only">Inventárne číslo alebo čiarový kód</span>
          <Barcode
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id="desk-copy-code"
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
        <ScanSubmitButton disabled={!code.trim()} idle="Vyhľadať kód" />
      </form>

      <form
        className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-stretch"
        action={submitTitleSearch}
      >
        <label className="block min-w-0 flex-1" htmlFor="desk-copy-title">
          <span className="sr-only">Názov knihy alebo autor</span>
          <Input
            id="desk-copy-title"
            name="title"
            value={titleQuery}
            onChange={(event) => setTitleQuery(event.target.value)}
            placeholder="Názov knihy alebo autor"
            autoComplete="off"
            className="h-12 rounded-none border-ink bg-paper text-sm dark:border-white/20"
          />
        </label>
        <ScanSubmitButton disabled={!titleQuery.trim()} idle="Hľadať podľa názvu" />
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

      {titleHits.length > 0 && !staffCopies ? (
        <ul className="mt-4 space-y-2" aria-label="Nájdené tituly">
          {titleHits.map((book, index) => (
            <li key={book.id}>
              <button
                type="button"
                className="w-full border border-rule bg-paper px-3 py-2 text-left text-sm text-ink hover:border-ink"
                onClick={() => chooseBook(book)}
              >
                <span className="font-medium">{book.title}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {book.author} · {index + 1} z {titleHits.length}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {staffCopies && !lookup ? (
        <ul
          className="mt-4 space-y-2"
          aria-label={`Výtlačky knihy ${staffCopies.title}`}
        >
          {staffCopies.copies.map((copy, index) => (
            <li key={copy.copyId}>
              <button
                type="button"
                className="w-full border border-rule bg-paper px-3 py-2 text-left font-mono text-sm text-ink hover:border-ink"
                onClick={() => chooseCopy(copy)}
              >
                {copy.inventoryNumber} · {copy.statusLabel} · {index + 1} z{" "}
                {staffCopies.copies.length}
              </button>
            </li>
          ))}
        </ul>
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
          {pendingStatus ? (
            <fieldset className="mt-3 border-t border-rule pt-3 dark:border-white/10">
              <legend id="desk-status-confirm" className="text-sm text-ink">
                {pendingStatus === 3
                  ? `Označiť ${lookup.inventoryNumber} ako stratený?`
                  : `Označiť ${lookup.inventoryNumber} ako poškodený?`}
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={busy}
                  className="h-9 rounded-none bg-ink px-3 text-paper"
                  onClick={() => applyCopyStatus(pendingStatus)}
                >
                  Áno, zmeniť stav
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-none border-ink"
                  onClick={() => setPendingStatus(null)}
                >
                  Späť
                </Button>
              </div>
            </fieldset>
          ) : lookup.status === 1 || lookup.status === 2 ? (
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
