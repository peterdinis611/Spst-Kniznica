"use server";

import { z } from "zod";
import { apiGet, apiPatch, withQuery } from "@/lib/api";
import { readSessionAccessToken } from "@/lib/auth/session";
import { expireCatalogAfterMutation } from "@/lib/catalog/revalidate-catalog";
import { actionClient } from "@/lib/shared";
import type {
  BookCopyLookup,
  BookCopyLookupDto,
} from "../copy-lookup";
import {
  mapBookCopyLookup,
  copyStatusCode,
} from "../copy-lookup";
import { copyStatusLabel } from "../mappers";
import type { BookCopyStatus, BookDetail } from "../types";

export type { BookCopyLookup };

const lookupSchema = z.object({
  accessToken: z.string().trim().optional(),
  code: z
    .string()
    .trim()
    .min(1, "Zadaj inventárne číslo alebo čiarový kód."),
});

export const lookupBookCopyAction = actionClient
  .inputSchema(lookupSchema)
  .action(async ({ parsedInput }): Promise<BookCopyLookup> => {
    const token =
      await readSessionAccessToken();

    let raw: BookCopyLookupDto;
    try {
      raw = await apiGet<BookCopyLookupDto>(
        withQuery("/api/books/copies/lookup", { code: parsedInput.code }),
        undefined,
        token,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Výtlačok sa nenašiel.";
      if (/404|not found|nenaš/i.test(message)) {
        throw new Error("Výtlačok s týmto kódom neexistuje.");
      }
      throw new Error(message);
    }

    return mapBookCopyLookup(raw);
  });

const staffCopiesSchema = z.object({
  accessToken: z.string().trim().optional(),
  bookId: z.string().uuid("Neplatné ID knihy."),
});

export type StaffBookCopy = {
  copyId: string;
  inventoryNumber: string;
  barcode: string | null;
  status: ReturnType<typeof copyStatusCode>;
  statusLabel: string;
};

export type StaffBookCopies = {
  bookId: string;
  title: string;
  author: string;
  copies: StaffBookCopy[];
};

export const getStaffBookCopiesAction = actionClient
  .inputSchema(staffCopiesSchema)
  .action(async ({ parsedInput }): Promise<StaffBookCopies> => {
    const token = await readSessionAccessToken();
    const book = await apiGet<BookDetail>(
      `/api/books/${parsedInput.bookId}`,
      undefined,
      token,
    );
    const copies = (book.copies ?? []).map((copy) => {
      const status = copyStatusCode(copy.status);
      return {
        copyId: copy.id,
        inventoryNumber: copy.inventoryNumber,
        barcode: copy.barcode ?? null,
        status,
        statusLabel: copyStatusLabel(status),
      };
    });
    if (copies.length === 0) {
      throw new Error("K tejto knihe nie sú evidované výtlačky.");
    }
    if (copies.some((copy) => !copy.inventoryNumber.trim())) {
      throw new Error("Inventárne čísla sú dostupné len personálu.");
    }
    return {
      bookId: book.id,
      title: book.title,
      author: book.author,
      copies,
    };
  });

const updateCopyStatusSchema = z.object({
  accessToken: z.string().trim().optional(),
  bookId: z.string().uuid("Neplatné ID knihy."),
  copyId: z.string().uuid("Neplatné ID výtlačku."),
  status: z.union([
    z.literal(0),
    z.literal(3),
    z.literal(4),
    z.literal(5),
    z.literal(6),
  ]),
});

type UpdateBookCopyStatusResultDto = {
  copy: {
    id: string;
    inventoryNumber: string;
    barcode?: string | null;
    status: BookCopyStatus;
    shelfLocation?: string | null;
  };
  totalCopies: number;
  availableCopies: number;
};

export type BookCopyStatusUpdate = {
  copyId: string;
  status: number;
  statusLabel: string;
  totalCopies: number;
  availableCopies: number;
};

export const updateBookCopyStatusAction = actionClient
  .inputSchema(updateCopyStatusSchema)
  .action(async ({ parsedInput }): Promise<BookCopyStatusUpdate> => {
    const token =
      await readSessionAccessToken();

    const raw = await apiPatch<UpdateBookCopyStatusResultDto>(
      `/api/books/${parsedInput.bookId}/copies/${parsedInput.copyId}`,
      { status: parsedInput.status },
      undefined,
      token,
    );
    expireCatalogAfterMutation(
      `/api/books/${parsedInput.bookId}/copies/${parsedInput.copyId}`,
      "PATCH",
    );

    const status = copyStatusCode(raw.copy.status);

    return {
      copyId: raw.copy.id,
      status,
      statusLabel: copyStatusLabel(status),
      totalCopies: raw.totalCopies,
      availableCopies: raw.availableCopies,
    };
  });