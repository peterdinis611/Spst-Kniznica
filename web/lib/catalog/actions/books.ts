"use server";

import { z } from "zod";
import { actionClient } from "@/lib/shared";
import type {
  SearchBooksCursorResult,
  SearchBooksResult,
} from "../cached-queries";
import {
  getCachedBook,
  getCachedBooksCursor,
  getCachedBooksPage,
} from "../cached-queries";
import type { CatalogBook } from "../mappers";

const optionalId = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const optionalLanguage = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const optionalYear = z
  .number()
  .int()
  .min(1000)
  .max(2100)
  .optional();

const idListSchema = z
  .array(z.string().trim().min(1))
  .max(40)
  .optional()
  .transform((value) => (value?.length ? value : undefined));

const searchBooksSchema = z.object({
  search: optionalId,
  categoryId: optionalId,
  categoryIds: idListSchema,
  authorId: optionalId,
  authorIds: idListSchema,
  shelfLocation: optionalId,
  availableOnly: z.boolean().optional(),
  language: optionalLanguage,
  year: optionalYear,
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
});

const searchBooksCursorSchema = z.object({
  search: optionalId,
  categoryId: optionalId,
  categoryIds: idListSchema,
  authorId: optionalId,
  authorIds: idListSchema,
  shelfLocation: optionalId,
  availableOnly: z.boolean().optional(),
  language: optionalLanguage,
  year: optionalYear,
  cursor: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
  limit: z.number().int().min(1).max(100).default(40),
});

const getBookSchema = z.object({
  id: z.string().trim().min(1),
});

export type { SearchBooksCursorResult, SearchBooksResult };

export const searchBooksAction = actionClient
  .inputSchema(searchBooksSchema)
  .action(async ({ parsedInput }): Promise<SearchBooksResult> => {
    return getCachedBooksPage(parsedInput);
  });

export const searchBooksCursorAction = actionClient
  .inputSchema(searchBooksCursorSchema)
  .action(async ({ parsedInput }): Promise<SearchBooksCursorResult> => {
    return getCachedBooksCursor(parsedInput);
  });

export type GetBookResult = {
  book: CatalogBook | null;
};

export const getBookAction = actionClient
  .inputSchema(getBookSchema)
  .action(async ({ parsedInput }): Promise<GetBookResult> => {
    return { book: await getCachedBook(parsedInput.id) };
  });
