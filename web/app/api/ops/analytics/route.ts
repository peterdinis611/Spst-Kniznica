import { NextResponse } from "next/server";
import { resolveAdminInternalApiKey } from "@/lib/auth/internal-api-key";
import { isSameOriginRequest, isSameSiteFetch } from "@/lib/auth/session";
import type { FrontendAnalyticsPayload } from "@/lib/ops/frontend-analytics";
import { sanitizeFrontendAnalyticsPayload } from "@/lib/ops/frontend-analytics";
import { visitorKeyFromRequest } from "@/lib/ops/visitor-key";
import { clientIpFromRequest } from "@/lib/security/client-ip";

const MAX_BODY_BYTES = 2_048;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 40;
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

export async function POST(request: Request) {
  if (!isSameOriginRequest(request) || !isSameSiteFetch(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    return new NextResponse(null, { status: 204 });
  }

  if (!allow(clientIpFromRequest(request))) {
    return new NextResponse(null, { status: 204 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const payload = sanitizeFrontendAnalyticsPayload(
    (raw ?? {}) as FrontendAnalyticsPayload,
  );
  if (!payload) {
    return new NextResponse(null, { status: 204 });
  }

  const internalKey = resolveAdminInternalApiKey();
  if (internalKey) {
    try {
      await fetch(`${adminServiceBase()}/api/internal/admin/analytics`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [INTERNAL_HEADER]: internalKey,
        },
        body: JSON.stringify({
          ...payload,
          visitorKey: visitorKeyFromRequest(request),
        }),
        cache: "no-store",
      });
    } catch {
      // AdminService may be down; browsing continues.
    }
  }

  return new NextResponse(null, { status: 204 });
}
