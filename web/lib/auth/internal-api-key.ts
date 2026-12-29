const DEV_SHARED_KEY = "spst-dev-internal-key-change-me";

/**
 * Server-only key for Next → AdminService internal calls.
 * Production uses the Admin IncomingKey; Development falls back to SharedKey.
 */
export function resolveAdminInternalApiKey(): string | null {
  return resolveServiceInternalApiKey("AdminService");
}

/**
 * Server-only key for Next → AnalyticsService internal ingest.
 * Production uses the Analytics IncomingKey; Development falls back to SharedKey.
 */
export function resolveAnalyticsInternalApiKey(): string | null {
  return resolveServiceInternalApiKey("AnalyticsService");
}

function resolveServiceInternalApiKey(service: string): string | null {
  const perService =
    process.env[`InternalApi__IncomingKey_${service}`]?.trim() ||
    process.env[`InternalApi__OutboundKeys__${service}`]?.trim() ||
    "";
  if (perService) return perService;

  const shared = process.env.InternalApi__SharedKey?.trim() || "";
  if (shared) return shared;

  if (process.env.NODE_ENV !== "production") {
    return DEV_SHARED_KEY;
  }

  return null;
}
