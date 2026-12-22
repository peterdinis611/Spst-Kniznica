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

function isHttpsRequest(request?: Request): boolean {
  if (!request) return false;
  const forwarded = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwarded === "https") return true;
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function sessionCookieOptions(
  maxAge = SESSION_MAX_AGE_SECONDS,
  request?: Request,
) {
  const secure =
    process.env.NODE_ENV === "production" ||
    process.env.SPST_COOKIE_SECURE === "1" ||
    isHttpsRequest(request);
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
  request?: Request,
) {
  const cleared = { ...sessionCookieOptions(0, request), maxAge: 0 };
  setCookie(SESSION_COOKIE, "", cleared);
  setCookie(LEGACY_SESSION_COOKIE, "", {
    ...cleared,
    // Legacy cookie was never __Host-prefixed.
    secure: cleared.secure,
  });
}

function hostOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
}

export function isSameOriginRequest(request: Request): boolean {
  const host = request.headers.get("host");
  if (!host) return false;

  const originHost = hostOf(request.headers.get("origin"));
  if (originHost) return originHost === host;

  // Same-origin GET often omits Origin; Referer is sent unless the page uses no-referrer.
  const refererHost = hostOf(request.headers.get("referer"));
  if (refererHost) return refererHost === host;

  return false;
}

/** Prefer browser Fetch Metadata for CSRF defence-in-depth. */
export function isSameSiteFetch(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) {
    return site === "same-origin" || site === "same-site";
  }
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  // Local tooling may omit Fetch Metadata; Origin/Referer still has to match.
  return isSameOriginRequest(request);
}
