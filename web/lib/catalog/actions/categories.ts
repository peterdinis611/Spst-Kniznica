"use server";

import { z } from "zod";
import { actionClient } from "@/lib/shared";
import type {
  SearchCategoriesCursorResult,
  SearchCategoriesResult,
} from "../cached-queries";
import {
  getCachedCategoriesCursor,
  getCachedCategoriesPage,
  getCachedCategory,
} from "../cached-queries";

const searchCategoriesSchema = z.object({
  search: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
});

const searchCategoriesCursorSchema = z.object({
  search: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
  cursor: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
  limit: z.number().int().min(1).max(100).default(40),
});

const getCategorySchema = z.object({
  id: z.string().trim().min(1),
});

export type { SearchCategoriesCursorResult, SearchCategoriesResult };

export const searchCategoriesAction = actionClient
  .inputSchema(searchCategoriesSchema)
  .action(async ({ parsedInput }): Promise<SearchCategoriesResult> => {
    return getCachedCategoriesPage(parsedInput);
  });

export const searchCategoriesCursorAction = actionClient
  .inputSchema(searchCategoriesCursorSchema)
  .action(async ({ parsedInput }): Promise<SearchCategoriesCursorResult> => {
    return getCachedCategoriesCursor(parsedInput);
  });

export const getCategoryAction = actionClient
  .inputSchema(getCategorySchema)
  .action(async ({ parsedInput }) => {
    return { category: await getCachedCategory(parsedInput.id) };
  });
