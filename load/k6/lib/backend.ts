/**
 * Direct backend helpers — hit microservices on loopback, not the gateway.
 */
import { check } from "k6";
import {
  BACKEND_SERVICES,
  SERVICES,
  safeJson,
  itemsOf,
  firstId,
} from "./config.ts";
import {
  batchHealth,
  directGet,
  directPost,
  type ApiResponse,
} from "./http.ts";

export function probeAllHealth(): ApiResponse[] {
  const responses = batchHealth(
    BACKEND_SERVICES.map((s) => ({
      url: s.url,
      name: `be_health_${s.name}`,
    })),
  );
  responses.forEach((res, i) => {
    const name = BACKEND_SERVICES[i].name;
    check(res, {
      [`${name} health 200`]: (r) => r.status === 200,
    });
  });
  return responses;
}

export function booksDirect(page = 1, pageSize = 20): ApiResponse {
  const res = directGet(
    SERVICES.books,
    `/api/books?page=${page}&pageSize=${pageSize}`,
    "be_books_page",
  );
  check(res, { "be books 200": (r) => r.status === 200 });
  return res;
}

export function booksCursorDirect(limit = 20): ApiResponse {
  const res = directGet(
    SERVICES.books,
    `/api/books/cursor?limit=${limit}&sortBy=title`,
    "be_books_cursor",
  );
  check(res, { "be books cursor 200": (r) => r.status === 200 });
  return res;
}

export function bookDetailDirect(id: string): ApiResponse {
  const res = directGet(SERVICES.books, `/api/books/${id}`, "be_books_detail");
  check(res, { "be book detail 200": (r) => r.status === 200 });
  return res;
}

export function bookSummariesDirect(ids: string[]): ApiResponse {
  const res = directPost(
    SERVICES.books,
    "/api/books/summaries",
    { ids: ids.slice(0, 50) },
    "be_books_summaries",
  );
  check(res, {
    "be summaries 200": (r) => r.status === 200,
    "be summaries array": (r) => Array.isArray(safeJson(r)),
  });
  return res;
}

export function isbnLookupDirect(isbn: string): ApiResponse {
  const res = directGet(
    SERVICES.books,
    `/api/books/lookup/isbn/${encodeURIComponent(isbn)}`,
    "be_isbn_lookup",
  );
  check(res, {
    "be isbn 200/404": (r) => r.status === 200 || r.status === 404,
  });
  return res;
}

export function booksSearchDirect(
  term: string,
  page = 1,
  pageSize = 20,
): ApiResponse {
  const res = directGet(
    SERVICES.books,
    `/api/books?page=${page}&pageSize=${pageSize}&search=${encodeURIComponent(term)}`,
    "be_books_search",
  );
  check(res, { "be books search 200": (r) => r.status === 200 });
  return res;
}

export function booksCursorSearchDirect(term: string, limit = 20): ApiResponse {
  const res = directGet(
    SERVICES.books,
    `/api/books/cursor?limit=${limit}&sortBy=title&search=${encodeURIComponent(term)}`,
    "be_books_cursor_search",
  );
  check(res, { "be books cursor search 200": (r) => r.status === 200 });
  return res;
}

export function authorsSearchDirect(term: string, pageSize = 20): ApiResponse {
  const res = directGet(
    SERVICES.authors,
    `/api/authors?page=1&pageSize=${pageSize}&search=${encodeURIComponent(term)}`,
    "be_authors_search",
  );
  check(res, { "be authors search 200": (r) => r.status === 200 });
  return res;
}

export function categoriesSearchDirect(term: string, pageSize = 20): ApiResponse {
  const res = directGet(
    SERVICES.categories,
    `/api/categories?page=1&pageSize=${pageSize}&search=${encodeURIComponent(term)}`,
    "be_categories_search",
  );
  check(res, { "be categories search 200": (r) => r.status === 200 });
  return res;
}

export function authorsDirect(page = 1, pageSize = 20): ApiResponse {
  const res = directGet(
    SERVICES.authors,
    `/api/authors?page=${page}&pageSize=${pageSize}`,
    "be_authors_page",
  );
  check(res, { "be authors 200": (r) => r.status === 200 });
  return res;
}

export function authorsCursorDirect(limit = 20): ApiResponse {
  const res = directGet(
    SERVICES.authors,
    `/api/authors/cursor?limit=${limit}&sortBy=name`,
    "be_authors_cursor",
  );
  check(res, { "be authors cursor 200": (r) => r.status === 200 });
  return res;
}

export function categoriesDirect(page = 1, pageSize = 20): ApiResponse {
  const res = directGet(
    SERVICES.categories,
    `/api/categories?page=${page}&pageSize=${pageSize}`,
    "be_categories_page",
  );
  check(res, { "be categories 200": (r) => r.status === 200 });
  return res;
}

export function authConfigDirect(): ApiResponse {
  const res = directGet(SERVICES.auth, "/api/auth/config", "be_auth_config");
  check(res, { "be auth config 200": (r) => r.status === 200 });
  return res;
}

export function relationsDirect(): ApiResponse {
  const res = directGet(
    SERVICES.messaging,
    "/api/relations/summary",
    "be_relations",
  );
  check(res, {
    "be relations 200 or gated": (r) =>
      r.status === 200 || r.status === 401 || r.status === 403,
  });
  return res;
}

export function bookingsDirect(
  page = 1,
  pageSize = 10,
  sortBy = "dueDate",
  sortDir = "asc",
): ApiResponse {
  const res = directGet(
    SERVICES.bookings,
    `/api/bookings?page=${page}&pageSize=${pageSize}&sortBy=${encodeURIComponent(sortBy)}&sortDir=${encodeURIComponent(sortDir)}`,
    "be_bookings",
  );
  check(res, {
    "be bookings 200/401/403": (r) =>
      r.status === 200 || r.status === 401 || r.status === 403,
  });
  return res;
}

export function loanPolicyDirect(): ApiResponse {
  const res = directGet(SERVICES.bookings, "/api/bookings/policy", "be_policy");
  check(res, {
    "be policy 200/401": (r) =>
      r.status === 200 || r.status === 401 || r.status === 403,
  });
  return res;
}

export function auditDirect(page = 1, pageSize = 20): ApiResponse {
  const res = directGet(
    SERVICES.admin,
    `/api/admin/audit-logs?page=${page}&pageSize=${pageSize}&sortBy=occurredAt&sortDir=desc`,
    "be_audit",
  );
  check(res, {
    "be audit 200/401/403": (r) =>
      r.status === 200 || r.status === 401 || r.status === 403,
  });
  return res;
}

export function logsDirect(page = 1, pageSize = 20): ApiResponse {
  const res = directGet(
    SERVICES.logs,
    `/api/logs?page=${page}&pageSize=${pageSize}&sortBy=occurredAt&sortDir=desc`,
    "be_logs",
  );
  check(res, {
    "be logs 200/401/403": (r) =>
      r.status === 200 || r.status === 401 || r.status === 403,
  });
  return res;
}

export function emailsDirect(take = 40): ApiResponse {
  const res = directGet(
    SERVICES.emails,
    `/api/emails?take=${take}`,
    "be_emails",
  );
  check(res, {
    "be emails 200/401/403": (r) =>
      r.status === 200 || r.status === 401 || r.status === 403,
  });
  return res;
}

/** Weighted public catalog mix against the services themselves. */
export function browseBackendCatalog(): ApiResponse {
  const roll = Math.random();
  if (roll < 0.28) return booksDirect(1 + Math.floor(Math.random() * 3), 40);
  if (roll < 0.42) return booksCursorDirect(20);
  if (roll < 0.55) {
    const page = booksDirect(1, 10);
    const id = firstId(safeJson(page));
    if (id) return bookDetailDirect(id);
    return page;
  }
  if (roll < 0.68) {
    const page = booksDirect(1, 20);
    const ids = itemsOf(safeJson(page))
      .slice(0, 12)
      .map((i) => i.id || i.Id)
      .filter((x): x is string => Boolean(x));
    if (ids.length) return bookSummariesDirect(ids);
    return page;
  }
  if (roll < 0.78) return authorsDirect(1, 40);
  if (roll < 0.86) return authorsCursorDirect(20);
  if (roll < 0.93) return categoriesDirect(1, 40);
  if (roll < 0.97) return relationsDirect();
  return authConfigDirect();
}

export { firstId, itemsOf, safeJson };
