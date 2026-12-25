/**
 * Content-Security-Policy for SPST (cacheComponents-compatible).
 *
 * Nonce + strict-dynamic would force per-request HTML and kill Cache Components / PPR.
 * Next.js documents that Partial Prerendering cannot carry a per-request nonce on the
 * static shell. SRI hashes external bundles; inline Next hydration + next-themes scripts
 * still need a script exception until hashes can be emitted for those payloads.
 * Dropping `'unsafe-inline'` from the enforcing policy would blank Cache Components
 * shells; the stricter Report-Only policy stays on so violations remain visible.
 *
 * Enforce therefore keeps:
 *  - script-src-attr 'none'  → blocks onclick/onerror XSS
 *  - object-src / base-uri / frame-ancestors lockdown
 *  - SRI on bundled scripts (next.config experimental.sri)
 *  - script-src 'unsafe-inline' only for framework/theme inline scripts
 *  - img-src is pinned: CoverUrl is https + allowlisted hosts
 */

export type CspEnv = {
  isDev: boolean;
  isProd: boolean;
  apiOrigin: string;
};

export function resolveApiOrigin(
  raw = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5200",
): string {
  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:5200";
  }
}

export function buildConnectSrc({ isProd, apiOrigin }: CspEnv): string[] {
  const shared = [
    "'self'",
    apiOrigin,
    "https://login.microsoftonline.com",
    "https://*.microsoftonline.com",
    "https://graph.microsoft.com",
    "https://challenges.cloudflare.com",
  ];
  if (isProd) return shared;
  return [
    ...shared,
    "http://127.0.0.1:*",
    "http://localhost:*",
    "https://localhost:*",
  ];
}

const IMG_HOSTS = [
  "'self'",
  "data:",
  "blob:",
  "https://covers.openlibrary.org",
  "https://*.openlibrary.org",
  "https://upload.wikimedia.org",
  // Open Library cover URLs 302 to Internet Archive.
  "https://archive.org",
  "https://*.archive.org",
  "https://*.us.archive.org",
  "https://*.microsoftonline.com",
  "https://graph.microsoft.com",
  "https://challenges.cloudflare.com",
] as const;

/** Enforcing CSP that works with Cache Components / static shells. */
export function buildAppCsp(env: CspEnv): string {
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'", // Next hydration + next-themes; attribute XSS blocked separately
    "https://challenges.cloudflare.com",
    ...(env.isDev ? ["'unsafe-eval'"] : []),
  ];

  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "style-src-attr 'unsafe-inline'",
    `img-src ${IMG_HOSTS.join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${buildConnectSrc(env).join(" ")}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "frame-src 'self' https://login.microsoftonline.com https://www.openstreetmap.org https://challenges.cloudflare.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "report-uri /api/csp-report",
    "report-to csp-endpoint",
    ...(env.isProd ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/**
 * Stricter Report-Only policy (no 'unsafe-inline' scripts, pinned img hosts).
 * Violations land on /api/csp-report without breaking the app — path to nonce CSP.
 */
export function buildAppCspReportOnly(env: CspEnv): string {
  return [
    "default-src 'self'",
    "script-src 'self' https://challenges.cloudflare.com",
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "style-src-attr 'unsafe-inline'",
    `img-src ${IMG_HOSTS.join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${buildConnectSrc(env).join(" ")}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "frame-src 'self' https://login.microsoftonline.com https://www.openstreetmap.org https://challenges.cloudflare.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "report-uri /api/csp-report",
    "report-to csp-endpoint",
  ].join("; ");
}

/** @deprecated Use buildAppCsp — kept for tests that still import the old name. */
export function buildStrictCsp(_nonce: string, env: CspEnv): string {
  return buildAppCsp(env);
}

export function createCspNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}
