"use client";

import { useActionState, useState, useTransition } from "react";
import { Link as RaLink } from "react-router-dom";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { useAdminMutationRefresh } from "@/hooks/use-admin-ops";
import { adminHttp, adminQuery } from "@/lib/admin/http";
import type {
  DeskBooking,
  BookingDto,
} from "@/lib/bookings";
import {
  BOOKING_STATUS,
  bookingItemsOf,
  mapBooking,
} from "@/lib/bookings";
import type {
  BookCopyLookup,
  BookCopyLookupDto,
} from "@/lib/catalog/copy-lookup";
import {
  copyStatusCode,
  mapBookCopyLookup,
} from "@/lib/catalog/copy-lookup";
import { copyStatusLabel } from "@/lib/catalog/mappers";
import type { BookDetail, BookListItem } from "@/lib/catalog/types";
import type { PagedResult } from "@/lib/shared";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import { AdminFormSubmitButton } from "@/components/forms/form-status";

export function BarcodeToolsPage() {
  const notify = useNotify();
  const refreshAfterMutation = useAdminMutationRefresh();
  const [code, setCode] = useState("");
  const [titleQuery, setTitleQuery] = useState("");
  const [titleHits, setTitleHits] = useState<BookListItem[]>([]);
  const [staffBook, setStaffBook] = useState<BookDetail | null>(null);
  const [busy, startBusy] = useTransition();
  const [lookup, setLookup] = useState<BookCopyLookup | null>(null);
  const [matchBooking, setMatchBooking] = useState<DeskBooking | null>(null);

  async function applyCopy(copy: BookCopyLookup) {
    setLookup(copy);
    setCode("");
    const page = await adminHttp<unknown>(
      adminQuery("/api/bookings", {
        bookId: copy.bookId,
        page: 1,
        pageSize: 40,
      }),
    );
    const items = bookingItemsOf(page).map(mapBooking);
    const reserved = items.find(
      (b) => b.status === BOOKING_STATUS.reserved && !b.bookCopyId,
    );
    const activeOnCopy = items.find(
      (b) =>
        b.bookCopyId === copy.copyId &&
        (b.status === BOOKING_STATUS.active ||
          b.status === BOOKING_STATUS.overdue),
    );
    setMatchBooking(activeOnCopy ?? reserved ?? null);
  }

  const [, lookupAction] = useActionState(async (_prev: null, formData: FormData) => {
    const trimmed = String(formData.get("code") ?? code).trim();
    if (!trimmed) return null;
    setLookup(null);
    setMatchBooking(null);
    setStaffBook(null);
    setTitleHits([]);
    try {
      const raw = await adminHttp<BookCopyLookupDto>(
        adminQuery("/api/books/copies/lookup", { code: trimmed }),
      );
      await applyCopy(mapBookCopyLookup(raw));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Výtlačok sa nenašiel", {
        type: "warning",
      });
    }
    return null;
  }, null);

  const [, titleAction] = useActionState(async (_prev: null, formData: FormData) => {
    const trimmed = String(formData.get("title") ?? titleQuery).trim();
    if (!trimmed) return null;
    setLookup(null);
    setMatchBooking(null);
    setStaffBook(null);
    try {
      const page = await adminHttp<PagedResult<BookListItem>>(
        adminQuery("/api/books", { search: trimmed, page: 1, pageSize: 8 }),
      );
      setTitleHits(page.items ?? []);
      notify(
        page.items?.length
          ? `Nájdených ${page.items.length} titulov. Vyber knihu a výtlačok.`
          : "Podľa názvu sa nenašiel žiadny titul.",
        { type: page.items?.length ? "info" : "warning" },
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Hľadanie zlyhalo", {
        type: "warning",
      });
    }
    return null;
  }, null);

  function chooseBook(book: BookListItem) {
    startBusy(async () => {
      try {
        const detail = await adminHttp<BookDetail>(`/api/books/${book.id}`);
        if (!detail.copies?.some((copy) => copy.inventoryNumber.trim())) {
          notify("Inventárne čísla sú dostupné len personálu.", {
            type: "warning",
          });
          return;
        }
        setStaffBook(detail);
        setTitleHits([]);
      } catch (err) {
        notify(err instanceof Error ? err.message : "Kniha sa nenašla", {
          type: "warning",
        });
      }
    });
  }

  function chooseCopy(copyId: string) {
    if (!staffBook) return;
    const copy = staffBook.copies?.find((item) => item.id === copyId);
    if (!copy) return;
    startBusy(async () => {
      try {
        const status = copyStatusCode(copy.status);
        await applyCopy({
          copyId: copy.id,
          bookId: staffBook.id,
          inventoryNumber: copy.inventoryNumber,
          barcode: copy.barcode ?? null,
          status,
          statusLabel: copyStatusLabel(status),
          bookTitle: staffBook.title,
          bookAuthor: staffBook.author,
        });
        setStaffBook(null);
      } catch (err) {
        notify(err instanceof Error ? err.message : "Výtlačok sa nenašiel", {
          type: "warning",
        });
      }
    });
  }

  function checkout() {
    if (!lookup || !matchBooking) return;
    startBusy(async () => {
      try {
        await adminHttp<BookingDto>(
          `/api/bookings/${matchBooking.id}/checkout`,
          { method: "POST" },
          { bookCopyId: lookup.copyId },
        );
        notify(`Vydané: ${lookup.bookTitle}`, { type: "success" });
        setLookup(null);
        setMatchBooking(null);
        refreshAfterMutation();
      } catch (err) {
        notify(err instanceof Error ? err.message : "Vydanie zlyhalo", {
          type: "error",
        });
      }
    });
  }

  function returnLoan() {
    if (!matchBooking) return;
    startBusy(async () => {
      try {
        await adminHttp(
          `/api/bookings/${matchBooking.id}/return`,
          { method: "POST" },
          {},
        );
        notify("Vrátené", { type: "success" });
        setLookup(null);
        setMatchBooking(null);
        refreshAfterMutation();
      } catch (err) {
        notify(err instanceof Error ? err.message : "Vrátenie zlyhalo", {
          type: "error",
        });
      }
    });
  }

  return (
    <ToolShell
      title="Výdaj podľa kódu alebo názvu"
      eyebrow="BookService · copies/lookup"
      lead="Inventárne číslo, čiarový kód alebo názov knihy. Fyzický skener nie je potrebný."
    >
      <ToolCard title="Načítať kód">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          action={lookupAction}
        >
          <TextField
            size="small"
            fullWidth
            autoFocus
            name="code"
            label="Inventár / barcode"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
          />
          <AdminFormSubmitButton
            variant="contained"
            color="secondary"
            disabled={!code.trim()}
            idle="Nájsť"
            pendingLabel="Hľadám…"
            sx={{ borderRadius: 0, whiteSpace: "nowrap" }}
          />
        </form>
      </ToolCard>

      <ToolCard title="Nájsť podľa názvu">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          action={titleAction}
        >
          <TextField
            size="small"
            fullWidth
            name="title"
            label="Názov knihy alebo autor"
            value={titleQuery}
            onChange={(e) => setTitleQuery(e.target.value)}
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 } }}
          />
          <AdminFormSubmitButton
            variant="contained"
            color="secondary"
            disabled={!titleQuery.trim()}
            idle="Hľadať"
            pendingLabel="Hľadám…"
            sx={{ borderRadius: 0, whiteSpace: "nowrap" }}
          />
        </form>
        {titleHits.length > 0 ? (
          <ul className="mt-3 space-y-2" aria-label="Nájdené tituly">
            {titleHits.map((book, index) => (
              <li key={book.id}>
                <Button
                  fullWidth
                  variant="outlined"
                  disabled={busy}
                  onClick={() => chooseBook(book)}
                  sx={{
                    borderRadius: 0,
                    justifyContent: "flex-start",
                    textAlign: "left",
                  }}
                >
                  {book.title} · {book.author} · {index + 1} z {titleHits.length}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        {staffBook ? (
          <ul
            className="mt-3 space-y-2"
            aria-label={`Výtlačky knihy ${staffBook.title}`}
          >
            {(staffBook.copies ?? []).map((copy, index, copies) => (
              <li key={copy.id}>
                <Button
                  fullWidth
                  variant="outlined"
                  disabled={busy}
                  onClick={() => chooseCopy(copy.id)}
                  sx={{
                    borderRadius: 0,
                    justifyContent: "flex-start",
                    fontFamily: "var(--font-mono-family)",
                  }}
                >
                  {copy.inventoryNumber} · {copyStatusLabel(copyStatusCode(copy.status))} ·{" "}
                  {index + 1} z {copies.length}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </ToolCard>

      {lookup ? (
        <ToolCard title="Výtlačok">
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Titul</dt>
              <dd className="text-right font-display text-base text-ink">
                {lookup.bookTitle}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Autor</dt>
              <dd className="text-right">{lookup.bookAuthor}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Inventár</dt>
              <dd className="font-mono text-xs">{lookup.inventoryNumber}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Stav</dt>
              <dd className="font-mono text-xs">{lookup.statusLabel}</dd>
            </div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              component={RaLink}
              to={`/books/${lookup.bookId}/show`}
              size="small"
              variant="outlined"
              sx={{ borderRadius: 0 }}
            >
              Kniha v admin
            </Button>
          </div>
        </ToolCard>
      ) : null}

      {matchBooking ? (
        <ToolCard title="Naviazaná výpožička">
          <p className="text-sm text-ink">
            {matchBooking.borrowerName} · {matchBooking.borrowerEmail}
          </p>
          <p className="mt-1 font-mono text-[11px] text-muted-foreground">
            termín {new Date(matchBooking.dueDate).toLocaleString("sk-SK")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {matchBooking.status === BOOKING_STATUS.reserved ? (
              <Button
                variant="contained"
                color="secondary"
                disabled={busy}
                onClick={() => checkout()}
                sx={{ borderRadius: 0 }}
              >
                Vydať s týmto výtlačkom
              </Button>
            ) : null}
            {matchBooking.status === BOOKING_STATUS.active ||
            matchBooking.status === BOOKING_STATUS.overdue ? (
              <Button
                variant="contained"
                color="success"
                disabled={busy}
                onClick={() => returnLoan()}
                sx={{ borderRadius: 0 }}
              >
                Vrátiť
              </Button>
            ) : null}
            <Button
              component={RaLink}
              to={`/bookings/${matchBooking.id}/show`}
              size="small"
              variant="outlined"
              sx={{ borderRadius: 0 }}
            >
              Detail
            </Button>
          </div>
        </ToolCard>
      ) : lookup ? (
        <p className="text-sm text-muted-foreground">
          Pre tento titul nie je rezervácia bez výtlačku ani aktívna výpožička
          na tento exemplár.
        </p>
      ) : null}
    </ToolShell>
  );
}
