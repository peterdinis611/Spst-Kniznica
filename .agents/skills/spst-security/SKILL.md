---
name: spst-security
description: "Keeps SPST Knižnica trust boundaries intact: BFF allowlist, session cookie, CSRF, InternalApi keys, CSP, HtmlSafety, cover hosts, and safe redirects. Use when changing BFF routes, auth, cookies, CSP, catalog fields, cover URLs, JSON-LD, email HTML, ops tickets, redirects, or any path that could expose api/internal."
---

# SPST security

Read `docs/architecture.md` for the trust map. This skill records the guards that those docs assume. Follow `spst-architecture` for service ownership.

## BFF

Source of truth: `web/lib/api/bff-allowlist.ts` and `web/app/api/bff/[...path]/route.ts`.

- Browser traffic may leave the BFF only for the allowlisted prefixes. `api/internal` stays blocked.
- Staff prefixes and catalog mutations fail closed without a sealed session cookie. `api/bookings` stays open for readers; BookingService still enforces the role.
- `POST api/books/summaries` stays public.
- Mutations require same-origin and same-site. Browser `Authorization` is ignored. The BFF sets `Authorization` only from the unsealed cookie.
- Bodies are capped: 2 MiB, or 20 MiB for `api/books/import`.

Adding a gateway path for the browser means updating the allowlist and the allowlist tests.

## Session and internal keys

- Cookie names: `spst_sid`, or `__Host-spst_sid` when `NODE_ENV` is `production`. HttpOnly, sealed. Source: `web/lib/auth/session-constants.ts`.
- Production auth is Entra via MSAL. Development with `Entra:Enabled=false` uses `DevelopmentAuthHandler`. That handler fails closed outside Development. `SPST_DEV_ADMIN=1` elevates the local principal.
- Service-to-service and Next ops ingest use `X-Internal-Api-Key`. The key stays on the server. Production prefers the per-service IncomingKey. Development may fall back to SharedKey. Resolver: `web/lib/auth/internal-api-key.ts`.

## HTML, URLs, CSP

- Catalog fields go through `HtmlSafety.IsPlainText`. Cover URLs go through `HtmlSafety.IsSafeCoverUrl` / `NormalizeCoverUrl`.
- Frontend sinks use `isSafeHttpUrl`, `isAllowedCoverUrl`, `safeNextPath`. JSON-LD uses `serializeJsonLd`.
- Cover hosts must stay aligned across `web/lib/catalog/covers.ts`, `HtmlSafety`, and CSP `img-src`.
- CSP lives in `web/lib/security/csp.ts` and is applied from `web/proxy.ts`. Keep `script-src-attr 'none'`. Keep `script-src 'unsafe-inline'` until Cache Components can carry nonces. Email template tokens stay HTML-encoded.

## Before editing

1. Name the sink: BFF path, cookie, HTML field, URL, redirect, or CSP directive.
2. Keep the existing guard. Extend the allowlist or host list in the source file that owns it.
3. Update the matching tests under `web/__tests__/lib/api`, `web/__tests__/lib/security`, `web/__tests__/app/api/bff-route.test.ts`, or `src/tests/SpstKniznica.Common.Tests/Text/HtmlSafetyTests.cs`.
4. If the change is local runtime, also follow `spst-local-stack`.
