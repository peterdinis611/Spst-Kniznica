/**
 * Public Next ops endpoints (banner / user-facing status).
 */
import { check } from "k6";
import { safeJson } from "./config.ts";
import { webGet, type ApiResponse } from "./http.ts";

const LEVELS = new Set(["online", "degraded", "offline"]);

export type PublicStackStatus = {
  level?: string;
  userMessage?: string;
  label?: string;
  checkedAt?: string;
};

export function parseStackStatus(res: ApiResponse): PublicStackStatus | null {
  const body = safeJson(res);
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  return body as PublicStackStatus;
}

/** Same route as `ServerStatusBanner` (~8 s poll in the browser). */
export function getStackStatus(): ApiResponse {
  const res = webGet("/api/ops/stack-status", "web_stack_status");
  check(res, {
    "stack-status 200": (r) => r.status === 200,
    "stack-status level": (r) => {
      const parsed = parseStackStatus(r);
      return Boolean(parsed?.level && LEVELS.has(parsed.level));
    },
    "stack-status message when not online": (r) => {
      const parsed = parseStackStatus(r);
      if (!parsed?.level || parsed.level === "online") return true;
      return Boolean(parsed.userMessage && parsed.label);
    },
  });
  return res;
}