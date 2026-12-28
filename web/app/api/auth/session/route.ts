import { NextResponse } from "next/server";
import {
  DEV_SESSION_PLACEHOLDER,
  LEGACY_SESSION_COOKIE,
  SESSION_COOKIE,
} from "@/lib/auth/session-constants";
import {
  clearSessionCookies,
  isSameOriginRequest,
  isSameSiteFetch,
  sessionCookieOptions,
} from "@/lib/auth/session";
import { resolveGatewayBase } from "@/lib/auth/gateway-base";
import { resolveSessionIdentityFromSealed } from "@/lib/auth/session-guard";
import { readCappedJson } from "@/lib/http/read-capped-body";
import { sealAccessToken, unsealAccessToken } from "@/lib/auth/session-seal";
import { isTurnstileEnforced } from "@/lib/security/turnstile";
import {
  readCookie,
  TURNSTILE_TICKET_COOKIE,
  turnstileTicketCookieOptions,
  verifyTurnstileTicket,
} from "@/lib/security/turnstile-ticket";

async function tokenAcceptedByGateway(token: string): Promise<boolean> {
  if (token === DEV_SESSION_PLACEHOLDER) {
    return process.env.NODE_ENV !== "production";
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
    if (!res.ok) return false;
    const me = (await res.json()) as { isAuthenticated?: boolean };
    return Boolean(me.isAuthenticated);
  } catch {
    return false;
  }
}

const SESSION_CACHE_HEADERS = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
} as const;

export async function GET(request: Request) {
  const sealed = readCookie(request, SESSION_COOKIE);
  const identity = await resolveSessionIdentityFromSealed(sealed);
  return NextResponse.json(
    { authenticated: Boolean(identity?.authenticated) },
    { headers: SESSION_CACHE_HEADERS },
  );
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request) || !isSameSiteFetch(request)) {
    return NextResponse.json(
      { error: "Invalid origin" },
      { status: 403, headers: SESSION_CACHE_HEADERS },
    );
  }

  let body: { accessToken?: string };
  try {
    const raw = await readCappedJson(request, 8_192);
    if (raw === null) {
      return NextResponse.json(
        { error: "Payload too large" },
        { status: 413, headers: SESSION_CACHE_HEADERS },
      );
    }
    body = (raw ?? {}) as { accessToken?: string };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON" },
      { status: 400, headers: SESSION_CACHE_HEADERS },
    );
  }

  const token = body.accessToken?.trim();
  if (!token) {
    return NextResponse.json(
      { error: "accessToken required" },
      { status: 400, headers: SESSION_CACHE_HEADERS },
    );
  }

  // Cookie size guard — sealed blob is larger than raw AT
  if (token.length > 3500) {
    return NextResponse.json(
      { error: "Token too large for session cookie" },
      { status: 413, headers: SESSION_CACHE_HEADERS },
    );
  }

  const existing = await unsealAccessToken(readCookie(request, SESSION_COOKIE));
  if (isTurnstileEnforced() && !existing) {
    const ticketOk = await verifyTurnstileTicket(
      readCookie(request, TURNSTILE_TICKET_COOKIE),
    );
    if (!ticketOk) {
      return NextResponse.json(
        { error: "Turnstile verification required" },
        { status: 403, headers: SESSION_CACHE_HEADERS },
      );
    }
  }

  if (!(await tokenAcceptedByGateway(token))) {
    return NextResponse.json(
      { error: "Invalid access token" },
      { status: 401, headers: SESSION_CACHE_HEADERS },
    );
  }

  let sealed: string;
  try {
    sealed = await sealAccessToken(token);
  } catch {
    return NextResponse.json(
      { error: "Session sealing unavailable" },
      { status: 500, headers: SESSION_CACHE_HEADERS },
    );
  }

  if (sealed.length > 3900) {
    return NextResponse.json(
      { error: "Sealed session too large for cookie" },
      { status: 413, headers: SESSION_CACHE_HEADERS },
    );
  }

  const response = NextResponse.json({ ok: true }, { headers: SESSION_CACHE_HEADERS });
  response.cookies.set(SESSION_COOKIE, sealed, sessionCookieOptions(undefined, request));
  // Drop legacy plaintext AT cookie if present.
  response.cookies.set(LEGACY_SESSION_COOKIE, "", {
    ...sessionCookieOptions(0, request),
    maxAge: 0,
  });
  response.cookies.set(TURNSTILE_TICKET_COOKIE, "", {
    ...turnstileTicketCookieOptions(),
    maxAge: 0,
  });
  return response;
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request) || !isSameSiteFetch(request)) {
    return NextResponse.json(
      { error: "Invalid origin" },
      { status: 403, headers: SESSION_CACHE_HEADERS },
    );
  }

  const response = NextResponse.json({ ok: true }, { headers: SESSION_CACHE_HEADERS });
  clearSessionCookies((name, value, options) => {
    response.cookies.set(name, value, options);
  }, request);
  return response;
}
