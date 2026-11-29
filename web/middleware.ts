import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session-constants";
import {
  buildStrictCsp,
  createCspNonce,
  resolveApiOrigin,
} from "@/lib/security/csp";

const PROTECTED_PREFIXES = ["/admin", "/bookings"];

function applyCsp(response: NextResponse, nonce: string) {
  const isDev = process.env.NODE_ENV === "development";
  const isProd = process.env.NODE_ENV === "production";
  const csp = buildStrictCsp(nonce, {
    isDev,
    isProd,
    apiOrigin: resolveApiOrigin(),
  });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Reporting-Endpoints", 'csp-endpoint("/api/csp-report")');
  // Expose nonce to Server Components / client bootstrap.
  response.headers.set("x-nonce", nonce);
  return response;
}

export function middleware(request: NextRequest) {
  const nonce = createCspNonce();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set(
    "Content-Security-Policy",
    buildStrictCsp(nonce, {
      isDev: process.env.NODE_ENV === "development",
      isProd: process.env.NODE_ENV === "production",
      apiOrigin: resolveApiOrigin(),
    }),
  );

  const { pathname } = request.nextUrl;
  const needsAuth = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (needsAuth) {
    const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
    if (!hasSession) {
      const unauthorized = new URL("/401", request.url);
      unauthorized.searchParams.set("next", pathname);
      const redirect = NextResponse.redirect(unauthorized);
      return applyCsp(redirect, nonce);
    }
  }

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  return applyCsp(response, nonce);
}

export const config = {
  matcher: [
    /*
     * All document/API navigations except static assets.
     * Skip Next prefetches so static shells are not forced through nonce CSP.
     */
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
