import { NextResponse } from "next/server";
import { resolveAnalyticsInternalApiKey } from "@/lib/auth/internal-api-key";
import { isSameOriginRequest, isSameSiteFetch } from "@/lib/auth/session";
import type { FrontendAnalyticsPayload } from "@/lib/ops/frontend-analytics";
import { sanitizeFrontendAnalyticsPayload } from "@/lib/ops/frontend-analytics";
import { visitorKeyFromRequest } from "@/lib/ops/visitor-key";
import { readCappedJson } from "@/lib/http/read-capped-body";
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

function analyticsServiceBase(): string {
  return (
    process.env.Services__AnalyticsService?.trim() ||
    process.env.ANALYTICS_SERVICE_URL?.trim() ||
    "http://127.0.0.1:5215"
  ).replace(/\/$/, "");
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request) || !isSameSiteFetch(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (!allow(clientIpFromRequest(request))) {
    return new NextResponse(null, { status: 204 });
  }

  let raw: unknown;
  try {
    raw = await readCappedJson(request, MAX_BODY_BYTES);
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  if (raw === null) {
    return new NextResponse(null, { status: 204 });
  }

  const payload = sanitizeFrontendAnalyticsPayload(
    (raw ?? {}) as FrontendAnalyticsPayload,
  );
  if (!payload) {
    return new NextResponse(null, { status: 204 });
  }

  const internalKey = resolveAnalyticsInternalApiKey();
  if (internalKey) {
    try {
      await fetch(`${analyticsServiceBase()}/api/internal/analytics`, {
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
      // AnalyticsService may be down; browsing continues.
    }
  }

  return new NextResponse(null, { status: 204 });
}
