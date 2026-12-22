import { NextResponse } from "next/server";
import {
  LEGACY_SESSION_COOKIE,
  SESSION_COOKIE,
} from "@/lib/auth/session-constants";
import {
  clearSessionCookies,
  isSameOriginRequest,
  isSameSiteFetch,
  sessionCookieOptions,
} from "@/lib/auth/session";
import { sealAccessToken, unsealAccessToken } from "@/lib/auth/session-seal";

export async function GET() {
  const { cookies } = await import("next/headers");
  const jar = await cookies();
  const sealed = jar.get(SESSION_COOKIE)?.value;
  const token = await unsealAccessToken(sealed);
  return NextResponse.json({ authenticated: Boolean(token) });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request) || !isSameSiteFetch(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  let body: { accessToken?: string };
  try {
    body = (await request.json()) as { accessToken?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const token = body.accessToken?.trim();
  if (!token) {
    return NextResponse.json({ error: "accessToken required" }, { status: 400 });
  }

  // Cookie size guard — sealed blob is larger than raw AT
  if (token.length > 3500) {
    return NextResponse.json(
      { error: "Token too large for session cookie" },
      { status: 413 },
    );
  }

  let sealed: string;
  try {
    sealed = await sealAccessToken(token);
  } catch {
    return NextResponse.json(
      { error: "Session sealing unavailable" },
      { status: 500 },
    );
  }

  if (sealed.length > 3900) {
    return NextResponse.json(
      { error: "Sealed session too large for cookie" },
      { status: 413 },
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, sealed, sessionCookieOptions(undefined, request));
  // Drop legacy plaintext AT cookie if present.
  response.cookies.set(LEGACY_SESSION_COOKIE, "", {
    ...sessionCookieOptions(0, request),
    maxAge: 0,
  });
  return response;
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request) || !isSameSiteFetch(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true });
  clearSessionCookies((name, value, options) => {
    response.cookies.set(name, value, options);
  }, request);
  return response;
}
