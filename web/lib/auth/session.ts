import { cookies } from "next/headers";
import {
  LEGACY_SESSION_COOKIE,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth/session-constants";
import { unsealAccessToken } from "@/lib/auth/session-seal";

export {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  LEGACY_SESSION_COOKIE,
} from "@/lib/auth/session-constants";

export function sessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  const secure = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure,
    // Strict blocks cross-site cookie send; session is set via same-origin JS after Entra return.
    sameSite: "strict" as const,
    path: "/",
    maxAge,
  };
}

export async function readSessionAccessToken(): Promise<string | null> {
  try {
    const jar = await cookies();
    const sealed = jar.get(SESSION_COOKIE)?.value?.trim();
    return unsealAccessToken(sealed);
  } catch {
    return null;
  }
}

/** Clear legacy + current session cookies on a response-like cookie jar. */
export function clearSessionCookies(
  setCookie: (name: string, value: string, options: Record<string, unknown>) => void,
) {
  const cleared = { ...sessionCookieOptions(0), maxAge: 0 };
  setCookie(SESSION_COOKIE, "", cleared);
  setCookie(LEGACY_SESSION_COOKIE, "", {
    ...cleared,
    // Legacy cookie was never __Host-prefixed.
    secure: process.env.NODE_ENV === "production",
  });
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    // Production: require Origin on mutating session calls (CSRF).
    return process.env.NODE_ENV !== "production";
  }
  try {
    const host = request.headers.get("host");
    if (!host) return false;
    const url = new URL(origin);
    return url.host === host;
  } catch {
    return false;
  }
}

/** Prefer browser Fetch Metadata for CSRF defence-in-depth. */
export function isSameSiteFetch(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (!site) {
    return process.env.NODE_ENV !== "production";
  }
  return site === "same-origin" || site === "same-site";
}
