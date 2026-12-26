import { NextResponse } from "next/server";
import { resolveAdminInternalApiKey } from "@/lib/auth/internal-api-key";
import { resolveGatewayBase } from "@/lib/auth/gateway-base";
import {
  isSameOriginRequest,
  isSameSiteFetch,
  readSessionAccessToken,
} from "@/lib/auth/session";
import { DEV_SESSION_PLACEHOLDER } from "@/lib/auth/session-constants";
import type { SupportTicketPayload } from "@/lib/ops/support-ticket";
import { sanitizeSupportTicketPayload } from "@/lib/ops/support-ticket";
import { clientIpFromRequest } from "@/lib/security/client-ip";
import { isTurnstileEnforced, verifyTurnstileToken } from "@/lib/security/turnstile";

const MAX_BODY_BYTES = 8_192;
const WINDOW_MS = 15 * 60_000;
const MAX_PER_WINDOW = 5;
const INTERNAL_HEADER = "X-Internal-Api-Key";
const hits = new Map<string, { count: number; resetAt: number }>();

function allow(key: string): boolean {
  const now = Date.now();
  const current = hits.get(key);
  if (!current || current.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (current.count >= MAX_PER_WINDOW) return false;
  current.count += 1;
  return true;
}

function adminServiceBase(): string {
  return (
    process.env.Services__AdminService?.trim() ||
    process.env.ADMIN_SERVICE_URL?.trim() ||
    "http://127.0.0.1:5211"
  ).replace(/\/$/, "");
}

async function sessionIdentity(): Promise<{
  name?: string;
  email?: string;
  userId?: string;
} | null> {
  const token = await readSessionAccessToken();
  if (!token) return null;
  if (token === DEV_SESSION_PLACEHOLDER) {
    return { name: "Dev používateľ", email: "dev@spst.local", userId: "dev" };
  }

  try {
    const res = await fetch(`${resolveGatewayBase()}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });
    if (!res.ok) return null;
    const me = (await res.json()) as {
      id?: string;
      name?: string;
      email?: string | null;
      isAuthenticated?: boolean;
    };
    if (!me.isAuthenticated) return null;
    return {
      name: me.name,
      email: me.email ?? undefined,
      userId: me.id,
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request) || !isSameSiteFetch(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "too_large" }, { status: 413 });
  }

  if (!allow(clientIpFromRequest(request))) {
    return NextResponse.json(
      { error: "rate_limited", detail: "Príliš veľa hlásení. Skús to neskôr." },
      { status: 429 },
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const body = (raw ?? {}) as SupportTicketPayload;
  if (body.website?.trim()) {
    return NextResponse.json({ code: "T-OK", status: "open" }, { status: 201 });
  }

  if (isTurnstileEnforced()) {
    const ip = clientIpFromRequest(request);
    const ok = await verifyTurnstileToken(body.turnstileToken, ip);
    if (!ok) {
      return NextResponse.json(
        { error: "turnstile", detail: "Overenie proti robotom zlyhalo." },
        { status: 400 },
      );
    }
  }

  const identity = await sessionIdentity();
  const payload = sanitizeSupportTicketPayload({
    ...body,
    reporterName: body.reporterName?.trim() || identity?.name,
    reporterEmail: body.reporterEmail?.trim() || identity?.email,
  });
  if (!payload) {
    return NextResponse.json(
      { error: "invalid", detail: "Skontroluj meno, e-mail, predmet a popis." },
      { status: 400 },
    );
  }

  const internalKey = resolveAdminInternalApiKey();
  if (!internalKey) {
    return NextResponse.json(
      { error: "unavailable", detail: "Hlásenie sa teraz nedá uložiť." },
      { status: 503 },
    );
  }

  try {
    const response = await fetch(`${adminServiceBase()}/api/internal/admin/tickets`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [INTERNAL_HEADER]: internalKey,
      },
      body: JSON.stringify({
        ...payload,
        reporterUserId: identity?.userId,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "unavailable", detail: "Hlásenie sa nepodarilo uložiť." },
        { status: 502 },
      );
    }

    const created = (await response.json()) as { code?: string; status?: string };
    return NextResponse.json(
      { code: created.code ?? "T-OK", status: created.status ?? "open" },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "unavailable", detail: "Admin služba teraz neodpovedá." },
      { status: 503 },
    );
  }
}
