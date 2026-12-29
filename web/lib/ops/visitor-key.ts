import { createHash } from "node:crypto";
import { resolveAnalyticsInternalApiKey } from "@/lib/auth/internal-api-key";
import { clientIpFromRequest } from "@/lib/security/client-ip";

/** Daily anonymous key. Raw IP and user-agent are never stored. */
export function visitorKeyFromRequest(request: Request): string {
  const day = new Date().toISOString().slice(0, 10);
  const ip = clientIpFromRequest(request);
  const ua = (request.headers.get("user-agent") ?? "").slice(0, 180);
  const secret = resolveAnalyticsInternalApiKey() ?? "spst-analytics";
  return createHash("sha256")
    .update(`${day}|${ip}|${ua}|${secret}`)
    .digest("hex")
    .slice(0, 32);
}
