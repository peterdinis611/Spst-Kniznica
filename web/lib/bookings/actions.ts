"use server";

import { z } from "zod";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { apiGet, apiPost, apiPut, withQuery } from "@/lib/api";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/session-constants";
import { resolveSessionIdentityFromSealed } from "@/lib/auth/session-guard";
import { readSessionAccessToken } from "@/lib/auth/session";
import { expireCatalogAfterMutation } from "@/lib/catalog/revalidate-catalog";
import { actionClient } from "@/lib/shared";
import type { PagedResult } from "@/lib/shared";
import { explainBookingError } from "./errors";
import type { DeskBooking } from "./map-booking";
import { mapBooking } from "./map-booking";
import { BOOKING_STATUS } from "./status";
import type { BookingDto } from "./types";

/** Cookie-only — ignore client-supplied Bearer to prevent token exfil via action args. */
async function resolveServerToken(_explicit?: string): Promise<string | undefined> {
  return (await readSessionAccessToken()) ?? undefined;
}

/** Readers must not scope bookings via query params — BookingService uses the bearer email. */
async function canUseStaffBookingFilters(): Promise<boolean> {
  const jar = await cookies();
  const sealed = jar.get(SESSION_COOKIE)?.value;
  const identity = await resolveSessionIdentityFromSealed(sealed);
  return Boolean(identity?.isStaff);
}

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const statusCode = z.number().int().min(0).max(4);

const searchBookingsSchema = z.object({
  accessToken: z.string().trim().optional(),
  search: optionalText,
  borrowerEmail: optionalText,
  className: optionalText,
  bookId: optionalText,
  bookCopyId: optionalText,
  status: statusCode.optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(40),
});

const createBookingSchema = z.object({
  accessToken: z.string().trim().optional(),
  bookId: z.string().trim().min(1, "Chýba kniha."),
  dueDate: z.string().trim().min(8, "Vyber termín vrátenia.").optional(),
  notes: z
    .string()
    .trim()
    .max(1000, "Poznámka môže mať najviac 1000 znakov.")
    .optional(),
  turnstileToken: z.string().trim().optional(),
});

const updateBookingSchema = z.object({
  accessToken: z.string().trim().optional(),
  id: z.string().trim().min(1),
  bookId: z.string().trim().min(1),
  bookCopyId: z.string().trim().nullable().optional(),
  borrowerName: z.string().trim().min(1).max(200),
  borrowerEmail: z.string().trim().email().max(256),
  status: statusCode,
  dueDate: z.string().trim().min(8),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type { DeskBooking };

export type SearchBookingsResult = {
  items: DeskBooking[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};

async function runBooking<T>(task: () => Promise<T>): Promise<T> {
  try {
    return await task();
  } catch (error) {
    if (isRedirectError(error)) throw error;
    const message =
      error instanceof Error ? error.message : "Výpožičku sa nepodarilo uložiť.";
    throw new Error(explainBookingError(message));
  }
}

export const searchBookingsAction = actionClient
  .inputSchema(searchBookingsSchema)
  .action(async ({ parsedInput }): Promise<SearchBookingsResult> => {
    const {
      accessToken,
      search,
      borrowerEmail,
      className,
      bookId,
      bookCopyId,
      status,
      page,
      pageSize,
    } = parsedInput;
    const token = await resolveServerToken(accessToken);
    const staffFilters = await canUseStaffBookingFilters();

    const result = await runBooking(() =>
      apiGet<PagedResult<BookingDto>>(
        withQuery("/api/bookings", {
          page,
          pageSize,
          search,
          ...(staffFilters && borrowerEmail ? { borrowerEmail } : {}),
          ...(staffFilters && className ? { className } : {}),
          bookId,
          bookCopyId,
          status,
          sortBy: "dueDate",
          sortDir: "asc",
        }),
        undefined,
        token,
      ),
    );

    const totalCount = result.totalCount ?? 0;
    const safePageSize = result.pageSize || pageSize;

    return {
      items: (result.items ?? []).map(mapBooking),
      page: result.page || page,
      pageSize: safePageSize,
      totalCount,
      totalPages:
        result.totalPages ||
        (safePageSize > 0 ? Math.ceil(totalCount / safePageSize) : 0),
    };
  });

export const createBookingAction = actionClient
  .inputSchema(createBookingSchema)
  .action(async ({ parsedInput }): Promise<DeskBooking> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    const created = await runBooking(() =>
      apiPost<BookingDto>(
        "/api/bookings",
        {
          bookId: parsedInput.bookId,
          status: BOOKING_STATUS.reserved,
          notes: parsedInput.notes || null,
          turnstileToken: parsedInput.turnstileToken ?? null,
        },
        undefined,
        token,
      ),
    );

    expireCatalogAfterMutation("/api/bookings", "POST");

    try {
      await apiPost(
        "/api/orders/enqueue",
        { orderId: created.id },
        undefined,
        token,
      );
    } catch {
      // Workers queue je best-effort — rezervácia už je uložená.
    }

    return mapBooking(created);
  });

export const updateBookingAction = actionClient
  .inputSchema(updateBookingSchema)
  .action(async ({ parsedInput }): Promise<DeskBooking> => {
    const { id, bookCopyId, notes, accessToken, ...rest } = parsedInput;
    const token = await resolveServerToken(accessToken);
    const updated = await runBooking(() =>
      apiPut<BookingDto>(
        `/api/bookings/${id}`,
        {
          ...rest,
          bookCopyId: bookCopyId || null,
          notes: notes || null,
        },
        undefined,
        token,
      ),
    );
    expireCatalogAfterMutation(`/api/bookings/${id}`, "PUT");
    return mapBooking(updated);
  });
