import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { resolveSessionIdentity } from "@/lib/auth/session-guard";
import {
  AI_CRAWLER_FORBIDDEN_BODY,
  isBlockedAiCrawler,
} from "@/lib/security/ai-crawlers";
import {
  buildAppCsp,
  buildAppCspReportOnly,
  resolveApiOrigin,
} from "@/lib/security/csp";

const AUTHENTICATED_PREFIXES = ["/bookings"];
const STAFF_PREFIXES = ["/admin", "/desk"];

function applyCsp(response: NextResponse) {
  const env = {
    isDev: process.env.NODE_ENV === "development",
    isProd: process.env.NODE_ENV === "production",
    apiOrigin: resolveApiOrigin(),
  };
  response.headers.set("Content-Security-Policy", buildAppCsp(env));
  response.headers.set(
    "Content-Security-Policy-Report-Only",
    buildAppCspReportOnly(env),
  );
  response.headers.set("Reporting-Endpoints", 'csp-endpoint("/api/csp-report")');
  return response;
}

function unauthorizedRedirect(request: NextRequest, pathname: string) {
  const unauthorized = new URL("/401", request.url);
  unauthorized.searchParams.set("next", pathname);
  return applyCsp(NextResponse.redirect(unauthorized));
}

function forbiddenRedirect(request: NextRequest) {
  return applyCsp(NextResponse.redirect(new URL("/403", request.url)));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isBlockedAiCrawler(request.headers.get("user-agent"))) {
    const blocked = new NextResponse(AI_CRAWLER_FORBIDDEN_BODY, {
      status: 403,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow, noai, noimageai",
        "TDM-Reservation": "1",
      },
    });
    return applyCsp(blocked);
  }

  const needsAuth = AUTHENTICATED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const needsStaff = STAFF_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (needsAuth || needsStaff) {
    const identity = await resolveSessionIdentity(request);
    if (!identity?.authenticated) {
      return unauthorizedRedirect(request, pathname);
    }
    if (needsStaff && !identity.isStaff) {
      return forbiddenRedirect(request);
    }
  }

  return applyCsp(NextResponse.next());
}

export const config = {
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
