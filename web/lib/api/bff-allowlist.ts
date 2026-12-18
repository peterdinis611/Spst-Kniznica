/** Only these gateway prefixes may be proxied from the browser BFF. */
export const BFF_ALLOWED_PREFIXES = [
  "health",
  "api/auth",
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
  "api/gateway",
  "api/relations",
] as const;

/**
 * Prefixes meant for staff tooling only. The BFF requires a session cookie for these
 * (not a browser-supplied Bearer); the API remains the source of truth for roles.
 * `api/bookings` is intentionally excluded — readers use it for their own loans.
 */
export const BFF_STAFF_ONLY_PREFIXES = [
  "api/admin",
  "api/cache",
  "api/messaging",
  "api/roles",
  "api/logs",
  "api/orders",
  "api/emails",
  "api/gateway",
] as const;

/** Paths that must never leave the BFF even under an allowed prefix. */
const BFF_DENIED_SUFFIXES = [
  "/internal/",
  "api/internal",
] as const;

export function isBffAllowedPath(path: string): boolean {
  const normalized = path.replace(/^\/+/, "").toLowerCase();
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
  return BFF_ALLOWED_PREFIXES.some(
    (prefix) =>
      normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}

export function isBffStaffOnlyPath(path: string): boolean {
  const normalized = path.replace(/^\/+/, "").toLowerCase();
  return BFF_STAFF_ONLY_PREFIXES.some(
    (prefix) =>
      normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}
