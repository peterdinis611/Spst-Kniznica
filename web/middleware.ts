import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session-constants";
import { buildAppCsp, resolveApiOrigin } from "@/lib/security/csp";

const PROTECTED_PREFIXES = ["/admin", "/bookings"];

function applyCsp(response: NextResponse) {
  const csp = buildAppCsp({
    isDev: process.env.NODE_ENV === "development",
    isProd: process.env.NODE_ENV === "production",
    apiOrigin: resolveApiOrigin(),
  });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Reporting-Endpoints", 'csp-endpoint("/api/csp-report")');
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const needsAuth = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (needsAuth) {
    const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
    if (!hasSession) {
      const unauthorized = new URL("/401", request.url);
      unauthorized.searchParams.set("next", pathname);
      return applyCsp(NextResponse.redirect(unauthorized));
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
