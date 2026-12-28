import { NextResponse } from "next/server";
import {
  isSameOriginRequest,
  isSameSiteFetch,
} from "@/lib/auth/session";
import { readCappedJson } from "@/lib/http/read-capped-body";
import { clientIpFromRequest } from "@/lib/security/client-ip";
import {
  isTurnstileEnforced,
  verifyTurnstileToken,
} from "@/lib/security/turnstile";
import {
  mintTurnstileTicket,
  TURNSTILE_TICKET_COOKIE,
  turnstileTicketCookieOptions,
} from "@/lib/security/turnstile-ticket";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request) || !isSameSiteFetch(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  if (!isTurnstileEnforced()) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  let body: { token?: string };
  try {
    const raw = await readCappedJson(request, 4_096);
    if (raw === null) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }
    body = (raw ?? {}) as { token?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const ip = clientIpFromRequest(request);
  const ok = await verifyTurnstileToken(
    body.token,
    ip === "unknown" ? null : ip,
  );
  if (!ok) {
    return NextResponse.json(
      { error: "Turnstile verification failed" },
      { status: 403 },
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(
    TURNSTILE_TICKET_COOKIE,
    await mintTurnstileTicket(),
    turnstileTicketCookieOptions(),
  );
  return response;
}
