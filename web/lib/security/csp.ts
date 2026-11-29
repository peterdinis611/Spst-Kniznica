/**
 * Strict Content-Security-Policy builders (nonce + no script-src unsafe-inline).
 *
 * Tradeoff: per-request nonce requires dynamic rendering (see root layout
 * `connection()`). That is intentional for XSS defense-in-depth.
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

/** Enforcing CSP — blocks inline/injected scripts without the request nonce. */
export function buildStrictCsp(nonce: string, env: CspEnv): string {
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    "https://challenges.cloudflare.com",
    ...(env.isDev ? ["'unsafe-eval'"] : []),
  ];

  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    // Block attribute XSS (onclick / onerror) even if a markup sink slips through.
    "script-src-attr 'none'",
    // styled-components / next-themes need inline style elements.
    "style-src 'self' 'unsafe-inline'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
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

export function createCspNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}
