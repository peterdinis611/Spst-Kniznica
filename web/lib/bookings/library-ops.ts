"use server";

import { z } from "zod";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { apiDelete, apiGet, apiPost, apiPut, withQuery } from "@/lib/api";
import { readSessionAccessToken } from "@/lib/auth/session";
import { expireCatalogAfterMutation } from "@/lib/catalog/revalidate-catalog";
import { actionClient } from "@/lib/shared";
import type {
  ReaderCalendar,
  ReaderCalendarItem,
} from "./calendar";
import { explainBookingError } from "./errors";
import type {
  DeskBooking,
  DeskDaily,
  DeskDailyDto,
} from "./map-booking";
import {
  mapBooking,
  mapDeskDaily,
} from "./map-booking";
import { normalizeBookingStatus } from "./status";
import type { BookingDto } from "./types";

/** Cookie-only — ignore client-supplied Bearer to prevent token exfil via action args. */
async function resolveServerToken(_explicit?: string): Promise<string | undefined> {
  return (await readSessionAccessToken()) ?? undefined;
}

async function runOps<T>(task: () => Promise<T>): Promise<T> {
  try {
    return await task();
  } catch (error) {
    if (isRedirectError(error)) throw error;
    const message =
      error instanceof Error ? error.message : "Operácia zlyhala.";
    throw new Error(explainBookingError(message));
  }
}

export type LoanPolicy = {
  defaultLoanDays: number;
  maxActiveLoansPerReader: number;
  renewExtraDays: number;
  maxRenewals: number;
  freezeNewLoans: boolean;
  schoolYearEndUtc?: string | null;
  reminderDaysBeforeDue: number;
  skipNonSchoolDays: boolean;
  holidayCountryCode?: string;
  finePerDay?: number;
  maxFine?: number;
  blockLoansWhenFinesUnpaid?: boolean;
  pickupDays?: number;
  openingHours?: string;
};

export type UpdateLoanPolicyInput = {
  defaultLoanDays: number;
  maxActiveLoansPerReader: number;
  renewExtraDays: number;
  maxRenewals: number;
  freezeNewLoans: boolean;
  schoolYearEndUtc?: string | null;
  reminderDaysBeforeDue: number;
  skipNonSchoolDays: boolean;
  finePerDay: number;
  maxFine: number;
  blockLoansWhenFinesUnpaid: boolean;
  pickupDays: number;
  openingHours: string;
};

export type WaitlistEntry = {
  id: string;
  bookId: string;
  borrowerName: string;
  borrowerEmail: string;
  createdAt: string;
  position: number;
  notes?: string | null;
};

export type FavoriteBook = {
  id: string;
  bookId: string;
  listName: string;
  createdAt: string;
};

export type { DeskDaily };

const tokenSchema = z.object({
  accessToken: z.string().trim().optional(),
});

export const getLoanPolicyAction = actionClient
  .inputSchema(tokenSchema)
  .action(async (): Promise<LoanPolicy> => {
    return runOps(() =>
      apiGet<LoanPolicy>("/api/bookings/policy", undefined, undefined, {
        skipStatusRedirect: true,
      }),
    );
  });

const loanPolicyUpdateSchema = tokenSchema.extend({
  defaultLoanDays: z.number().int().min(1).max(365),
  maxActiveLoansPerReader: z.number().int().min(0).max(50),
  renewExtraDays: z.number().int().min(1).max(365),
  maxRenewals: z.number().int().min(0).max(20),
  freezeNewLoans: z.boolean(),
  schoolYearEndUtc: z.string().trim().nullable().optional(),
  reminderDaysBeforeDue: z.number().int().min(0).max(60),
  skipNonSchoolDays: z.boolean(),
  finePerDay: z.number().min(0).max(50).optional(),
  maxFine: z.number().min(0).max(500).optional(),
  blockLoansWhenFinesUnpaid: z.boolean().optional(),
  pickupDays: z.number().int().min(1).max(30).optional(),
  openingHours: z.string().trim().max(200).optional(),
});

export const updateLoanPolicyAction = actionClient
  .inputSchema(loanPolicyUpdateSchema)
  .action(async ({ parsedInput }): Promise<LoanPolicy> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    const schoolYearEndUtc =
      parsedInput.schoolYearEndUtc?.trim() ?
        parsedInput.schoolYearEndUtc.trim()
      : null;
    return runOps(() =>
      apiPut<LoanPolicy>(
        "/api/bookings/policy",
        {
          defaultLoanDays: parsedInput.defaultLoanDays,
          maxActiveLoansPerReader: parsedInput.maxActiveLoansPerReader,
          renewExtraDays: parsedInput.renewExtraDays,
          maxRenewals: parsedInput.maxRenewals,
          freezeNewLoans: parsedInput.freezeNewLoans,
          schoolYearEndUtc,
          reminderDaysBeforeDue: parsedInput.reminderDaysBeforeDue,
          skipNonSchoolDays: parsedInput.skipNonSchoolDays,
          finePerDay: parsedInput.finePerDay ?? 0.2,
          maxFine: parsedInput.maxFine ?? 10,
          blockLoansWhenFinesUnpaid: parsedInput.blockLoansWhenFinesUnpaid ?? true,
          pickupDays: parsedInput.pickupDays ?? 3,
          openingHours: parsedInput.openingHours ?? "Po–Pi 8:00–15:30",
        },
        undefined,
        token,
      ),
    );
  });

export const cancelBookingAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      id: z.string().trim().min(1),
    }),
  )
  .action(async ({ parsedInput }): Promise<DeskBooking> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    const updated = await runOps(() =>
      apiPost<BookingDto>(
        `/api/bookings/${parsedInput.id}/cancel`,
        {},
        undefined,
        token,
      ),
    );
    expireCatalogAfterMutation(`/api/bookings/${parsedInput.id}/cancel`, "POST");
    return mapBooking(updated);
  });

export const renewBookingAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      id: z.string().trim().min(1),
      extraDays: z.number().int().positive().optional(),
    }),
  )
  .action(async ({ parsedInput }): Promise<DeskBooking> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    const updated = await runOps(() =>
      apiPost<BookingDto>(
        `/api/bookings/${parsedInput.id}/renew`,
        { extraDays: parsedInput.extraDays },
        undefined,
        token,
      ),
    );
    expireCatalogAfterMutation(`/api/bookings/${parsedInput.id}/renew`, "POST");
    return mapBooking(updated);
  });

export const checkoutBookingAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      id: z.string().trim().min(1),
      bookCopyId: z
        .string()
        .trim()
        .optional()
        .nullable()
        .transform((value) => {
          if (!value) return null;
          return z.string().uuid().parse(value);
        }),
    }),
  )
  .action(async ({ parsedInput }): Promise<DeskBooking> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    const updated = await runOps(() =>
      apiPost<BookingDto>(
        `/api/bookings/${parsedInput.id}/checkout`,
        { bookCopyId: parsedInput.bookCopyId },
        undefined,
        token,
      ),
    );
    expireCatalogAfterMutation(
      `/api/bookings/${parsedInput.id}/checkout`,
      "POST",
    );
    return mapBooking(updated);
  });

export const returnBookingAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      id: z.string().trim().min(1),
    }),
  )
  .action(async ({ parsedInput }): Promise<DeskBooking> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    const updated = await runOps(() =>
      apiPost<BookingDto>(
        `/api/bookings/${parsedInput.id}/return`,
        {},
        undefined,
        token,
      ),
    );
    expireCatalogAfterMutation(`/api/bookings/${parsedInput.id}/return`, "POST");
    return mapBooking(updated);
  });

export const promoteWaitlistAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      bookId: z.string().trim().min(1),
    }),
  )
  .action(
    async ({
      parsedInput,
    }): Promise<{ promoted: boolean; booking: DeskBooking | null }> => {
      const token = await resolveServerToken(parsedInput.accessToken);
      const result = await runOps(() =>
        apiPost<{
          promoted: boolean;
          booking: BookingDto | null;
        }>(
          `/api/bookings/waitlist/book/${parsedInput.bookId}/promote`,
          {},
          undefined,
          token,
        ),
      );
      expireCatalogAfterMutation(
        `/api/bookings/waitlist/book/${parsedInput.bookId}/promote`,
        "POST",
      );
      return {
        promoted: result.promoted,
        booking: result.booking ? mapBooking(result.booking) : null,
      };
    },
  );

export const markOverdueBatchAction = actionClient
  .inputSchema(tokenSchema)
  .action(async ({ parsedInput }) => {
    const token = await resolveServerToken(parsedInput.accessToken);
    return runOps(() =>
      apiPost<{
        markedOverdue: number;
        remindersQueued: number;
        overdueIds: string[];
        reminderBookingIds: string[];
      }>("/api/bookings/lifecycle/mark-overdue", {}, undefined, token),
    );
  });

export const queueDueRemindersAction = actionClient
  .inputSchema(tokenSchema)
  .action(async ({ parsedInput }) => {
    const token = await resolveServerToken(parsedInput.accessToken);
    return runOps(() =>
      apiPost<{
        markedOverdue: number;
        remindersQueued: number;
        overdueIds: string[];
        reminderBookingIds: string[];
      }>("/api/bookings/lifecycle/due-reminders", {}, undefined, token),
    );
  });

export const joinWaitlistAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      bookId: z.string().trim().min(1),
      borrowerName: z.string().trim().min(1).max(200),
      notes: z.string().trim().max(1000).optional(),
      turnstileToken: z.string().trim().optional(),
    }),
  )
  .action(async ({ parsedInput }): Promise<WaitlistEntry> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    return runOps(() =>
      apiPost<WaitlistEntry>(
        "/api/bookings/waitlist",
        {
          bookId: parsedInput.bookId,
          borrowerName: parsedInput.borrowerName,
          borrowerEmail: "ignored@server",
          notes: parsedInput.notes,
          turnstileToken: parsedInput.turnstileToken ?? null,
        },
        undefined,
        token,
      ),
    );
  });

export const listStaffWaitlistAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      limit: z.number().int().min(1).max(500).optional(),
    }),
  )
  .action(async ({ parsedInput }): Promise<WaitlistEntry[]> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    return runOps(() =>
      apiGet<WaitlistEntry[]>(
        withQuery("/api/bookings/waitlist", {
          limit: parsedInput.limit,
        }),
        undefined,
        token,
      ),
    );
  });

export const listWaitlistForBookAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      bookId: z.string().trim().min(1),
    }),
  )
  .action(async ({ parsedInput }): Promise<WaitlistEntry[]> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    return runOps(() =>
      apiGet<WaitlistEntry[]>(
        `/api/bookings/waitlist/book/${parsedInput.bookId}`,
        undefined,
        token,
      ),
    );
  });

export type ReaderFine = {
  bookingId: string;
  bookTitle: string;
  amount: number;
  paid: boolean;
  waived: boolean;
  dueDate: string;
};

export type ReaderNotice = {
  id: string;
  kind: string;
  title: string;
  body: string;
  createdAt: string;
  readAt?: string | null;
};

type ReaderCalendarDto = {
  openCount: number;
  borrowedCount: number;
  reservedCount: number;
  overdueCount: number;
  items?: Array<{
    id: string;
    bookId: string;
    bookTitle?: string | null;
    bookAuthor?: string | null;
    status: number | string;
    dueDate: string;
    reservedAt: string;
    borrowedAt?: string | null;
    pickupBy?: string | null;
    renewalCount?: number;
    canRenew?: boolean;
  }>;
};

function mapReaderCalendar(dto: ReaderCalendarDto): ReaderCalendar {
  const items: ReaderCalendarItem[] = (dto.items ?? []).map((item) => ({
    id: item.id,
    bookId: item.bookId,
    bookTitle: item.bookTitle?.trim() || "",
    bookAuthor: item.bookAuthor?.trim() || "",
    status: normalizeBookingStatus(item.status),
    dueDate: item.dueDate,
    reservedAt: item.reservedAt,
    borrowedAt: item.borrowedAt ?? null,
    pickupBy: item.pickupBy ?? null,
    renewalCount: item.renewalCount ?? 0,
    canRenew: Boolean(item.canRenew),
  }));
  return {
    openCount: dto.openCount ?? items.length,
    borrowedCount: dto.borrowedCount ?? 0,
    reservedCount: dto.reservedCount ?? 0,
    overdueCount: dto.overdueCount ?? 0,
    items,
  };
}

export const getMyCalendarAction = actionClient
  .inputSchema(tokenSchema)
  .action(async ({ parsedInput }): Promise<ReaderCalendar> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    const dto = await runOps(() =>
      apiGet<ReaderCalendarDto>("/api/bookings/calendar/mine", undefined, token),
    );
    return mapReaderCalendar(dto);
  });

export const listMyFinesAction = actionClient
  .inputSchema(tokenSchema)
  .action(async ({ parsedInput }): Promise<ReaderFine[]> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    return runOps(() =>
      apiGet<ReaderFine[]>("/api/bookings/fines/mine", undefined, token),
    );
  });

export const listMyNotificationsAction = actionClient
  .inputSchema(tokenSchema)
  .action(async ({ parsedInput }): Promise<ReaderNotice[]> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    return runOps(() =>
      apiGet<ReaderNotice[]>("/api/bookings/notifications/mine", undefined, token),
    );
  });

export const markNotificationReadAction = actionClient
  .inputSchema(tokenSchema.extend({ id: z.string().trim().min(1) }))
  .action(async ({ parsedInput }): Promise<void> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    await runOps(() =>
      apiPost(`/api/bookings/notifications/${parsedInput.id}/read`, {}, undefined, token),
    );
  });

export const listMyWaitlistAction = actionClient
  .inputSchema(tokenSchema)
  .action(async ({ parsedInput }): Promise<WaitlistEntry[]> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    return runOps(() =>
      apiGet<WaitlistEntry[]>("/api/bookings/waitlist/mine", undefined, token),
    );
  });

export const leaveWaitlistAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      id: z.string().trim().min(1),
    }),
  )
  .action(async ({ parsedInput }): Promise<void> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    await runOps(() =>
      apiDelete(`/api/bookings/waitlist/${parsedInput.id}`, undefined, token),
    );
  });

export const listFavoritesAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      listName: z.string().trim().optional(),
    }),
  )
  .action(async ({ parsedInput }): Promise<FavoriteBook[]> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    return runOps(() =>
      apiGet<FavoriteBook[]>(
        withQuery("/api/bookings/favorites", {
          listName: parsedInput.listName,
        }),
        undefined,
        token,
      ),
    );
  });

export const addFavoriteAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      bookId: z.string().trim().min(1),
      listName: z.string().trim().max(120).optional(),
    }),
  )
  .action(async ({ parsedInput }): Promise<FavoriteBook> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    return runOps(() =>
      apiPost<FavoriteBook>(
        "/api/bookings/favorites",
        {
          bookId: parsedInput.bookId,
          listName: parsedInput.listName,
        },
        undefined,
        token,
      ),
    );
  });

export const removeFavoriteByBookAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      bookId: z.string().trim().min(1),
      listName: z.string().trim().optional(),
    }),
  )
  .action(async ({ parsedInput }): Promise<void> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    await runOps(() =>
      apiDelete(
        withQuery(`/api/bookings/favorites/book/${parsedInput.bookId}`, {
          listName: parsedInput.listName,
        }),
        undefined,
        token,
      ),
    );
  });

export const getDeskDailyAction = actionClient
  .inputSchema(tokenSchema)
  .action(async ({ parsedInput }): Promise<DeskDaily> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    const board = await runOps(() =>
      apiGet<DeskDailyDto>("/api/bookings/desk/daily", undefined, token),
    );
    return mapDeskDaily(board);
  });

export type ReaderPrivacyExport = {
  email: string;
  exportedAt: string;
  bookings: unknown[];
  waitlist: unknown[];
  favorites: unknown[];
  fines: unknown[];
  notifications: unknown[];
};

export const exportMyPrivacyAction = actionClient
  .inputSchema(tokenSchema)
  .action(async ({ parsedInput }): Promise<ReaderPrivacyExport> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    return runOps(() =>
      apiGet<ReaderPrivacyExport>("/api/bookings/privacy/export", undefined, token),
    );
  });

export const eraseMyPrivacyAction = actionClient
  .inputSchema(tokenSchema)
  .action(async ({ parsedInput }): Promise<{
    cancelledReservations: number;
    anonymizedBookings: number;
  }> => {
    const token = await resolveServerToken(parsedInput.accessToken);
    const result = await runOps(() =>
      apiPost<{
        cancelledReservations: number;
        anonymizedBookings: number;
      }>("/api/bookings/privacy/erase", {}, undefined, token),
    );
    expireCatalogAfterMutation("/api/bookings/privacy/erase", "POST");
    return result;
  });
