"use server";

import { z } from "zod";
import { apiGet, isApiHttpError, withQuery } from "@/lib/api";
import { actionClient } from "@/lib/shared";
import type { CursorPage, PagedResult } from "@/lib/shared";
import type { CatalogAuthor } from "../mappers";
import { mapAuthor } from "../mappers";
import type { AuthorDto } from "../types";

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

export type SearchAuthorsResult = {
  items: CatalogAuthor[];
  page: number;
  pageSize: number;
  totalCount: number;
};

export type SearchAuthorsCursorResult = {
  items: CatalogAuthor[];
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
};

export type GetAuthorResult = {
  author: CatalogAuthor | null;
};

export const searchAuthorsAction = actionClient
  .inputSchema(searchAuthorsSchema)
  .action(async ({ parsedInput }): Promise<SearchAuthorsResult> => {
    const { search, letter, page, pageSize } = parsedInput;

    const result = await apiGet<PagedResult<AuthorDto>>(
      withQuery("/api/authors", {
        page,
        pageSize,
        search: search || undefined,
        sortBy: "name",
        sortDir: "asc",
      }),
    );

    let items = (result.items ?? []).map(mapAuthor);
    if (letter) {
      items = items.filter(
        (author) => author.name.charAt(0).toUpperCase() === letter,
      );
    }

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

    const result = await apiGet<CursorPage<AuthorDto>>(
      withQuery("/api/authors/cursor", {
        limit,
        cursor,
        search: search || undefined,
        sortBy: "name",
        sortDir: "asc",
      }),
    );

    let items = (result.items ?? []).map(mapAuthor);
    if (letter) {
      items = items.filter(
        (author) => author.name.charAt(0).toUpperCase() === letter,
      );
    }

    return {
      items,
      nextCursor: result.nextCursor ?? null,
      hasMore: Boolean(result.hasMore),
      limit: result.limit ?? limit,
    };
  });

export const getAuthorAction = actionClient
  .inputSchema(getAuthorSchema)
  .action(async ({ parsedInput }): Promise<GetAuthorResult> => {
    try {
      const author = await apiGet<AuthorDto>(`/api/authors/${parsedInput.id}`);
      return { author: mapAuthor(author) };
    } catch (error) {
      if (isApiHttpError(error) && error.status === 404) {
        return { author: null };
      }
      throw error;
    }
  });
