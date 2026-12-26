"use server";

import { z } from "zod";
import { actionClient } from "@/lib/shared";
import type {
  SearchAuthorsCursorResult,
  SearchAuthorsResult,
} from "../cached-queries";
import {
  getCachedAuthor,
  getCachedAuthorsCursor,
  getCachedAuthorsPage,
} from "../cached-queries";
import type { CatalogAuthor } from "../mappers";

const searchAuthorsSchema = z.object({
  search: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
  letter: z
    .string()
    .trim()
    .max(1)
    .optional()
    .transform((value) => (value ? value.toUpperCase() : undefined)),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
});

const searchAuthorsCursorSchema = z.object({
  search: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
  letter: z
    .string()
    .trim()
    .max(1)
    .optional()
    .transform((value) => (value ? value.toUpperCase() : undefined)),
  cursor: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
  limit: z.number().int().min(1).max(100).default(40),
});

const getAuthorSchema = z.object({
  id: z.string().trim().min(1),
});

export type { SearchAuthorsCursorResult, SearchAuthorsResult };

export type GetAuthorResult = {
  author: CatalogAuthor | null;
};

function filterAuthorsByLetter<T extends { name: string }>(
  items: T[],
  letter?: string,
): T[] {
  if (!letter) return items;
  return items.filter(
    (author) => author.name.charAt(0).toUpperCase() === letter,
  );
}

export const searchAuthorsAction = actionClient
  .inputSchema(searchAuthorsSchema)
  .action(async ({ parsedInput }): Promise<SearchAuthorsResult> => {
    const { search, letter, page, pageSize } = parsedInput;
    const result = await getCachedAuthorsPage({ search, page, pageSize });
    const items = filterAuthorsByLetter(result.items, letter);

    return {
      items,
      page: result.page,
      pageSize: result.pageSize,
      totalCount: letter ? items.length : result.totalCount,
    };
  });

export const searchAuthorsCursorAction = actionClient
  .inputSchema(searchAuthorsCursorSchema)
  .action(async ({ parsedInput }): Promise<SearchAuthorsCursorResult> => {
    const { search, letter, cursor, limit } = parsedInput;
    const result = await getCachedAuthorsCursor({ search, cursor, limit });

    return {
      items: filterAuthorsByLetter(result.items, letter),
      nextCursor: result.nextCursor,
      hasMore: result.hasMore,
      limit: result.limit,
    };
  });

export const getAuthorAction = actionClient
  .inputSchema(getAuthorSchema)
  .action(async ({ parsedInput }): Promise<GetAuthorResult> => {
    return { author: await getCachedAuthor(parsedInput.id) };
  });
