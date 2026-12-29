/** Only these gateway prefixes may be proxied from the browser BFF. */
export const BFF_ALLOWED_PREFIXES = [
  "health",
  "api/auth",
  "api/site",
  "api/books",
  "api/authors",
  "api/categories",
  "api/bookings",
  "api/admin",
  "api/orders",
  "api/cache",
  "api/messaging",
  "api/emails",
  "api/roles",
  "api/logs",
  "api/analytics",
  "api/gateway",
  "api/relations",
] as const;

/**
 * Prefixes meant for staff tooling only. The BFF requires a staff session cookie
 * for these (not a browser-supplied Bearer); the API remains the source of truth
 * for roles. `api/bookings` is intentionally excluded — readers use it for their own loans.
 */
export const BFF_STAFF_ONLY_PREFIXES = [
  "api/admin",
  "api/cache",
  "api/messaging",
  "api/roles",
  "api/logs",
  "api/analytics",
  "api/orders",
  "api/emails",
  "api/gateway",
] as const;

/**
 * Staff book tooling lives under the public catalog prefix `api/books`.
 * Gateway + BookService still enforce Staff; the BFF fails closed without a session.
 */
export const BFF_STAFF_ONLY_BOOK_PREFIXES = [
  "api/books/lookup",
  "api/books/copies",
  "api/books/export",
  "api/books/inventory",
  "api/books/reports",
  "api/books/labels",
  "api/books/import",
] as const;

const BOOK_COPY_STATUS_PATH =
  /^api\/books\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/copies(?:\/|$)/;

/** Paths that must never leave the BFF even under an allowed prefix. */
const BFF_DENIED_SUFFIXES = [
  "/internal/",
  "api/internal",
] as const;

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function normalizeBffPath(path: string): string {
  return path.replace(/^\/+/, "").toLowerCase();
}

function matchesPrefix(normalized: string, prefix: string): boolean {
  return normalized === prefix || normalized.startsWith(`${prefix}/`);
}

export function isBffAllowedPath(path: string): boolean {
  const normalized = normalizeBffPath(path);
  if (!normalized) return false;
  if (normalized.includes("..")) return false;
  if (
    BFF_DENIED_SUFFIXES.some(
      (denied) =>
        normalized === denied ||
        normalized.startsWith(`${denied}/`) ||
        normalized.includes(denied),
    )
  ) {
    return false;
  }
  return BFF_ALLOWED_PREFIXES.some((prefix) => matchesPrefix(normalized, prefix));
}

export function isBffStaffOnlyPath(path: string): boolean {
  const normalized = normalizeBffPath(path);
  if (BFF_STAFF_ONLY_PREFIXES.some((prefix) => matchesPrefix(normalized, prefix))) {
    return true;
  }
  if (
    BFF_STAFF_ONLY_BOOK_PREFIXES.some((prefix) =>
      matchesPrefix(normalized, prefix),
    )
  ) {
    return true;
  }
  if (matchesPrefix(normalized, "api/relations/summary")) {
    return true;
  }
  return BOOK_COPY_STATUS_PATH.test(normalized);
}

/**
 * Staff-only at the BFF: dedicated prefixes plus catalog writes.
 * `POST api/books/summaries` stays public — the catalog batch snapshot is anonymous.
 */
export function isBffStaffOnlyRequest(path: string, method = "GET"): boolean {
  if (isBffStaffOnlyPath(path)) return true;

  const verb = method.toUpperCase();
  if (!MUTATION_METHODS.has(verb)) return false;

  const normalized = normalizeBffPath(path);
  if (normalized === "api/books/summaries") return false;

  return (
    matchesPrefix(normalized, "api/books") ||
    matchesPrefix(normalized, "api/authors") ||
    matchesPrefix(normalized, "api/categories")
  );
}
