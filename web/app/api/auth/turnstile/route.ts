import { NextResponse } from "next/server";
import {
  isSameOriginRequest,
  isSameSiteFetch,
} from "@/lib/auth/session";
import {
  isTurnstileEnforced,
  verifyTurnstileToken,
} from "@/lib/security/turnstile";

function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return request.headers.get("x-real-ip");
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request) || !isSameSiteFetch(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  if (!isTurnstileEnforced()) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  let body: { token?: string };
  try {
    body = (await request.json()) as { token?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const ok = await verifyTurnstileToken(body.token, clientIp(request));
  if (!ok) {
    return NextResponse.json(
      { error: "Turnstile verification failed" },
      { status: 403 },
    );
  }

  return NextResponse.json({ ok: true });
}
