"use server";

import { isRedirectError } from "next/dist/client/components/redirect-error";
import { apiGet, withQuery } from "@/lib/api";
import { readSessionAccessToken } from "@/lib/auth/session";
import { actionClient } from "@/lib/shared";
import { z } from "zod";
import { explainBookingError } from "./errors";
import type {
  BookingHistory,
  BookingHistoryDto,
} from "./history-map";
import {
  mapBookingHistory,
} from "./history-map";

async function resolveServerToken(): Promise<string | undefined> {
  return (await readSessionAccessToken()) ?? undefined;
}

async function runHistory<T>(task: () => Promise<T>): Promise<T> {
  try {
    return await task();
  } catch (error) {
    if (isRedirectError(error)) throw error;
    const message =
      error instanceof Error ? error.message : "Históriu sa nepodarilo načítať.";
    throw new Error(explainBookingError(message));
  }
}

const tokenSchema = z.object({
  accessToken: z.string().trim().optional(),
});

export const getReaderHistoryAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      email: z.string().trim().email().optional(),
    }),
  )
  .action(async ({ parsedInput }): Promise<BookingHistory> => {
    const token = await resolveServerToken();
    const raw = await runHistory(() =>
      apiGet<BookingHistoryDto>(
        withQuery("/api/bookings/history", { email: parsedInput.email }),
        undefined,
        token,
      ),
    );
    return mapBookingHistory(raw);
  });

export const getClassHistoryAction = actionClient
  .inputSchema(
    tokenSchema.extend({
      className: z.string().trim().max(40).optional(),
    }),
  )
  .action(async ({ parsedInput }): Promise<BookingHistory> => {
    const token = await resolveServerToken();
    const raw = await runHistory(() =>
      apiGet<BookingHistoryDto>(
        withQuery("/api/bookings/history/class", {
          className: parsedInput.className,
        }),
        undefined,
        token,
      ),
    );
    return mapBookingHistory(raw);
  });
