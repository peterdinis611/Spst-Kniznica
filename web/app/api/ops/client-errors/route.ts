import { NextResponse } from "next/server";
import { isSameOriginRequest, isSameSiteFetch } from "@/lib/auth/session";
import {
  sanitizeClientErrorPayload,
  type ClientErrorPayload,
} from "@/lib/ops/client-error";

const MAX_BODY_BYTES = 4_096;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;
const hits = new Map<string, { count: number; resetAt: number }>();

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const last = forwarded?.split(",").map((part) => part.trim()).filter(Boolean).at(-1);
  return last || request.headers.get("x-real-ip") || "local";
}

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

  if (!allow(clientKey(request))) {
    return new NextResponse(null, { status: 204 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const payload = sanitizeClientErrorPayload((raw ?? {}) as ClientErrorPayload);
  if (!payload) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  try {
    await fetch(`${adminServiceBase()}/api/admin/client-errors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch {
    // AdminService may be down; the UI already showed the error.
  }

  return new NextResponse(null, { status: 204 });
}
