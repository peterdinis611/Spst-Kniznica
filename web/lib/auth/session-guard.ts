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

function cacheKey(sealed: string): string {
  // Avoid storing raw sealed blobs as map keys forever — short hash.
  let h = 0;
  for (let i = 0; i < sealed.length; i++) {
    h = (h * 31 + sealed.charCodeAt(i)) | 0;
  }
  return `${sealed.length}:${h}`;
}

export async function resolveSessionIdentity(
  request: NextRequest,
): Promise<SessionIdentity | null> {
  const sealed = request.cookies.get(SESSION_COOKIE)?.value?.trim();
  if (!sealed) return null;

  const key = cacheKey(sealed);
  const cached = identityCache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.identity;
  }

  const token = await unsealAccessToken(sealed);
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
