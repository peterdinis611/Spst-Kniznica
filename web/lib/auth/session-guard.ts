import type { NextRequest } from "next/server";
import { resolveGatewayBase } from "@/lib/auth/gateway-base";
import {
  DEV_SESSION_PLACEHOLDER,
  SESSION_COOKIE,
} from "@/lib/auth/session-constants";
import { unsealAccessToken } from "@/lib/auth/session-seal";

export type SessionIdentity = {
  authenticated: boolean;
  isStaff: boolean;
  isAdmin: boolean;
};

type CacheEntry = { at: number; identity: SessionIdentity };

const identityCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 20_000;

async function cacheKey(sealed: string): Promise<string> {
  // SHA-256 of the sealed cookie — a 32-bit hash can collide and leak another
  // session's isStaff/isAdmin for the cache TTL.
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(sealed),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function readSealedSessionCookie(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const match = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find(
      (part) =>
        part.startsWith(`${SESSION_COOKIE}=`) &&
        part.length > SESSION_COOKIE.length + 1,
    );
  if (!match) return null;
  try {
    return decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)).trim() || null;
  } catch {
    return null;
  }
}

export async function resolveSessionIdentityFromSealed(
  sealed: string | null | undefined,
): Promise<SessionIdentity | null> {
  const value = sealed?.trim();
  if (!value) return null;

  const key = await cacheKey(value);
  const cached = identityCache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.identity;
  }

  const token = await unsealAccessToken(value);
  if (!token) return null;

  if (token === DEV_SESSION_PLACEHOLDER) {
    if (process.env.NODE_ENV === "production") return null;
    const identity: SessionIdentity = {
      authenticated: true,
      isStaff: true,
      isAdmin: true,
    };
    identityCache.set(key, { at: Date.now(), identity });
    return identity;
  }

  try {
    const gateway = resolveGatewayBase();
    const res = await fetch(`${gateway}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return null;
    const me = (await res.json()) as {
      isAuthenticated?: boolean;
      isStaff?: boolean;
      isAdmin?: boolean;
    };
    if (!me.isAuthenticated) return null;
    const identity: SessionIdentity = {
      authenticated: true,
      isStaff: Boolean(me.isStaff),
      isAdmin: Boolean(me.isAdmin),
    };
    identityCache.set(key, { at: Date.now(), identity });
    return identity;
  } catch {
    return null;
  }
}

export async function resolveSessionIdentity(
  request: NextRequest,
): Promise<SessionIdentity | null> {
  const sealed = request.cookies.get(SESSION_COOKIE)?.value?.trim();
  return resolveSessionIdentityFromSealed(sealed);
}

export async function resolveSessionIdentityFromRequest(
  request: Request,
): Promise<SessionIdentity | null> {
  return resolveSessionIdentityFromSealed(
    readSealedSessionCookie(request.headers.get("cookie")),
  );
}
