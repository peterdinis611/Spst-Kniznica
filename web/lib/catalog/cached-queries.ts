import { cacheLife, cacheTag } from "next/cache";
import { apiGet, isApiHttpError, withQuery } from "@/lib/api";
import type { CursorPage, PagedResult } from "@/lib/shared";
import {
  authorCacheTag,
  bookCacheTag,
  CATALOG_CACHE_TAGS,
  categoryCacheTag,
} from "./cache-tags";
import type { CatalogAuthor, CatalogBook, CatalogCategory } from "./mappers";
import {
  mapAuthor,
  mapBookDetail,
  mapBookListItem,
  mapCategory,
} from "./mappers";
import type { AuthorDto, BookDetail, BookListItem, CategoryDto } from "./types";

export type SearchBooksQuery = {
  search?: string;
  categoryId?: string;
  categoryIds?: string[];
  authorId?: string;
  authorIds?: string[];
  shelfLocation?: string;
  availableOnly?: boolean;
  language?: string;
  year?: number;
  page: number;
  pageSize: number;
};

export type SearchBooksCursorQuery = Omit<SearchBooksQuery, "page" | "pageSize"> & {
  cursor?: string;
  limit: number;
};

export type SearchAuthorsQuery = {
  search?: string;
  page: number;
  pageSize: number;
};

export type SearchAuthorsCursorQuery = {
  search?: string;
  cursor?: string;
  limit: number;
};

export type SearchCategoriesQuery = {
  search?: string;
  page: number;
  pageSize: number;
};

export type SearchCategoriesCursorQuery = {
  search?: string;
  cursor?: string;
  limit: number;
};

export type SearchBooksResult = {
  items: CatalogBook[];
  page: number;
  pageSize: number;
  totalCount: number;
};

export type SearchBooksCursorResult = {
  items: CatalogBook[];
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
};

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

export type SearchCategoriesResult = {
  items: CatalogCategory[];
  page: number;
  pageSize: number;
  totalCount: number;
};

export type SearchCategoriesCursorResult = {
  items: CatalogCategory[];
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
};

function booksQuery(input: SearchBooksQuery | SearchBooksCursorQuery) {
  const categoryIds = input.categoryIds?.length ? input.categoryIds : undefined;
  const authorIds = input.authorIds?.length ? input.authorIds : undefined;
  return {
    search: input.search || undefined,
    categoryId: categoryIds ? undefined : input.categoryId,
    categoryIds,
    authorId: authorIds ? undefined : input.authorId,
    authorIds,
    shelfLocation: input.shelfLocation,
    availableOnly: input.availableOnly ? true : undefined,
    language: input.language,
    publishedYear: input.year,
    sortBy: "title",
    sortDir: "asc" as const,
  };
}

export async function getCachedBooksPage(
  input: SearchBooksQuery,
): Promise<SearchBooksResult> {
  "use cache";
  cacheLife("catalog");
  cacheTag(CATALOG_CACHE_TAGS.catalog, CATALOG_CACHE_TAGS.books);

  const result = await apiGet<PagedResult<BookListItem>>(
    withQuery("/api/books", {
      page: input.page,
      pageSize: input.pageSize,
      ...booksQuery(input),
    }),
    undefined,
    undefined,
    { skipStatusRedirect: true },
  );

  return {
    items: (result.items ?? []).map(mapBookListItem),
    page: result.page,
    pageSize: result.pageSize,
    totalCount: result.totalCount,
  };
}

export async function getCachedBooksCursor(
  input: SearchBooksCursorQuery,
): Promise<SearchBooksCursorResult> {
  "use cache";
  cacheLife("catalog");
  cacheTag(CATALOG_CACHE_TAGS.catalog, CATALOG_CACHE_TAGS.books);

  const result = await apiGet<CursorPage<BookListItem>>(
    withQuery("/api/books/cursor", {
      limit: input.limit,
      cursor: input.cursor,
      ...booksQuery(input),
    }),
    undefined,
    undefined,
    { skipStatusRedirect: true },
  );

  return {
    items: (result.items ?? []).map(mapBookListItem),
    nextCursor: result.nextCursor ?? null,
    hasMore: Boolean(result.hasMore),
    limit: result.limit ?? input.limit,
  };
}

export async function getCachedBookDetail(
  id: string,
): Promise<BookDetail | null> {
  "use cache";
  cacheLife("catalog");
  cacheTag(
    CATALOG_CACHE_TAGS.catalog,
    CATALOG_CACHE_TAGS.books,
    bookCacheTag(id),
  );

  try {
    return await apiGet<BookDetail>(`/api/books/${id}`, undefined, undefined, {
      skipStatusRedirect: true,
    });
  } catch (error) {
    if (isApiHttpError(error) && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function getCachedBook(id: string): Promise<CatalogBook | null> {
  const book = await getCachedBookDetail(id);
  return book ? mapBookDetail(book) : null;
}

export async function getCachedAuthorsPage(
  input: SearchAuthorsQuery,
): Promise<SearchAuthorsResult> {
  "use cache";
  cacheLife("catalog");
  cacheTag(CATALOG_CACHE_TAGS.catalog, CATALOG_CACHE_TAGS.authors);

  const result = await apiGet<PagedResult<AuthorDto>>(
    withQuery("/api/authors", {
      page: input.page,
      pageSize: input.pageSize,
      search: input.search || undefined,
      sortBy: "name",
      sortDir: "asc",
    }),
    undefined,
    undefined,
    { skipStatusRedirect: true },
  );

  return {
    items: (result.items ?? []).map(mapAuthor),
    page: result.page,
    pageSize: result.pageSize,
    totalCount: result.totalCount,
  };
}

export async function getCachedAuthorsCursor(
  input: SearchAuthorsCursorQuery,
): Promise<SearchAuthorsCursorResult> {
  "use cache";
  cacheLife("catalog");
  cacheTag(CATALOG_CACHE_TAGS.catalog, CATALOG_CACHE_TAGS.authors);

  const result = await apiGet<CursorPage<AuthorDto>>(
    withQuery("/api/authors/cursor", {
      limit: input.limit,
      cursor: input.cursor,
      search: input.search || undefined,
      sortBy: "name",
      sortDir: "asc",
    }),
    undefined,
    undefined,
    { skipStatusRedirect: true },
  );

  return {
    items: (result.items ?? []).map(mapAuthor),
    nextCursor: result.nextCursor ?? null,
    hasMore: Boolean(result.hasMore),
    limit: result.limit ?? input.limit,
  };
}

export async function getCachedAuthor(
  id: string,
): Promise<CatalogAuthor | null> {
  "use cache";
  cacheLife("catalog");
  cacheTag(
    CATALOG_CACHE_TAGS.catalog,
    CATALOG_CACHE_TAGS.authors,
    authorCacheTag(id),
  );

  try {
    const author = await apiGet<AuthorDto>(
      `/api/authors/${id}`,
      undefined,
      undefined,
      { skipStatusRedirect: true },
    );
    return mapAuthor(author);
  } catch (error) {
    if (isApiHttpError(error) && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function getCachedCategoriesPage(
  input: SearchCategoriesQuery,
): Promise<SearchCategoriesResult> {
  "use cache";
  cacheLife("catalog");
  cacheTag(CATALOG_CACHE_TAGS.catalog, CATALOG_CACHE_TAGS.categories);

  const result = await apiGet<PagedResult<CategoryDto>>(
    withQuery("/api/categories", {
      page: input.page,
      pageSize: input.pageSize,
      search: input.search || undefined,
      sortBy: "name",
      sortDir: "asc",
      isActive: true,
    }),
    undefined,
    undefined,
    { skipStatusRedirect: true },
  );

  return {
    items: (result.items ?? []).map((item, index) => mapCategory(item, index)),
    page: result.page,
    pageSize: result.pageSize,
    totalCount: result.totalCount,
  };
}

export async function getCachedCategoriesCursor(
  input: SearchCategoriesCursorQuery,
): Promise<SearchCategoriesCursorResult> {
  "use cache";
  cacheLife("catalog");
  cacheTag(CATALOG_CACHE_TAGS.catalog, CATALOG_CACHE_TAGS.categories);

  const result = await apiGet<CursorPage<CategoryDto>>(
    withQuery("/api/categories/cursor", {
      limit: input.limit,
      cursor: input.cursor,
      search: input.search || undefined,
      sortBy: "name",
      sortDir: "asc",
      isActive: true,
    }),
    undefined,
    undefined,
    { skipStatusRedirect: true },
  );

  return {
    items: (result.items ?? []).map((item, index) => mapCategory(item, index)),
    nextCursor: result.nextCursor ?? null,
    hasMore: Boolean(result.hasMore),
    limit: result.limit ?? input.limit,
  };
}

export async function getCachedCategory(
  id: string,
): Promise<CatalogCategory | null> {
  "use cache";
  cacheLife("catalog");
  cacheTag(
    CATALOG_CACHE_TAGS.catalog,
    CATALOG_CACHE_TAGS.categories,
    categoryCacheTag(id),
  );

  try {
    const category = await apiGet<CategoryDto>(
      `/api/categories/${id}`,
      undefined,
      undefined,
      { skipStatusRedirect: true },
    );
    return mapCategory(category);
  } catch (error) {
    if (isApiHttpError(error) && error.status === 404) {
      return null;
    }
    throw error;
  }
}
