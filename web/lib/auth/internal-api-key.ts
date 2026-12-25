const DEV_SHARED_KEY = "spst-dev-internal-key-change-me";

/**
 * Key AdminService accepts on `X-Internal-Api-Key`.
 * Production: per-service IncomingKey. Development: SharedKey / well-known default.
 */
export function resolveAdminInternalApiKey(): string | null {
  const incomingAdmin =
    process.env.InternalApi__IncomingKey_AdminService?.trim() ||
    process.env["InternalApi__OutboundKeys__AdminService"]?.trim() ||
    "";
  if (incomingAdmin) return incomingAdmin;

  const requirePerService =
    process.env.InternalApi__RequirePerServiceKeys === "true" ||
    process.env.InternalApi__RequirePerServiceKeys === "1";
  if (requirePerService) {
    return process.env.InternalApi__IncomingKey?.trim() || null;
  }

  const shared = process.env.InternalApi__SharedKey?.trim() || "";
  if (shared) return shared;
  if (process.env.NODE_ENV !== "production") return DEV_SHARED_KEY;
  return null;
}
