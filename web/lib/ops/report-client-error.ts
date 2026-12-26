import type { ClientErrorPayload } from "@/lib/ops/client-error";
import {
  clientErrorFingerprint,
  sanitizeClientErrorPayload,
} from "@/lib/ops/client-error";

const reported = new Set<string>();

/** Fire-and-forget browser report; never throws into the UI. */
export function reportClientError(input: ClientErrorPayload): void {
  if (typeof window === "undefined") return;

  const payload = sanitizeClientErrorPayload(input);
  if (!payload) return;

  const key = clientErrorFingerprint(payload);
  if (reported.has(key)) return;
  reported.add(key);

  void fetch("/api/ops/client-errors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    reported.delete(key);
  });
}
