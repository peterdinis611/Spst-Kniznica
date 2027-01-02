# Bezpečnosť a trust boundaries

Zdroj pravdy v kóde. Mapa systému: [`architecture.md`](./architecture.md).

```text
Prehliadač ──► Next (HttpOnly cookie) ──► BFF allowlist ──► Gateway (JWT / Dev handler)
Služba ──► Služba: X-Internal-Api-Key
Staff mutácie: Entra role / Staff policy na gateway aj službe
```

## BFF

Zdroj: `web/lib/api/bff-allowlist.ts`, `web/app/api/bff/[...path]/route.ts`.

- Prehliadač smie cez BFF len na allowlisted prefixy. `api/internal` je vždy blokované.
- Staff prefixy (`api/admin`, `api/cache`, `api/messaging`, `api/roles`, `api/logs`, `api/analytics`, `api/orders`, `api/emails`, `api/gateway`), staff book tooling (`lookup`, `copies`, `export`, `inventory`, `reports`, `labels`, `import`), `api/relations/summary` a stav exemplára (`api/books/{id}/copies`) fail-closed bez sealed session cookie.
- Katalógové mutácie (`POST`/`PUT`/`PATCH`/`DELETE` na `api/books`, `api/authors`, `api/categories`) sú na BFF staff-only. Výnimka: `POST api/books/summaries` ostáva verejné.
- `api/bookings` ostáva otvorené pre čitateľa; rolu vynucuje BookingService.
- Mutácie vyžadujú same-origin a same-site. Browser `Authorization` sa ignoruje. BFF nastaví `Authorization` len z unsealed cookie.
- Telo: 2 MiB, import kníh 20 MiB.
- Nová gateway cesta pre prehliadač = allowlist + testy (`web/__tests__/lib/api`, `bff-route.test.ts`, `web/e2e/bff.spec.ts`).

Next ops ingest (`/api/ops/client-errors`, tikety, analytika) volá interné API na serveri, nie cez BFF proxy `api/internal`.

## Session a interné kľúče

- Cookie: `spst_sid`, v production `__Host-spst_sid`. HttpOnly, sealed. `web/lib/auth/session-constants.ts`.
- Production: Entra cez MSAL.
- Development `Entra:Enabled=false`: `DevelopmentAuthHandler`. Mimo Development sa neregistruje. `SPST_DEV_ADMIN=1` zdvihne lokálneho principála na Admin + Librarian.
- Service-to-service a Next ops: `X-Internal-Api-Key`. Kľúč ostáva na serveri. Production: per-service `InternalApi__IncomingKey_*`. Development môže SharedKey. Resolver FE: `web/lib/auth/internal-api-key.ts`.

Metrics `/metrics?format=prom`: v Production `X-Metrics-Key` alebo InternalApi kľúč (`Metrics:RequireKey`).

## HTML, URL, CSP

- Katalógové polia: `HtmlSafety.IsPlainText`. Cover URL: `HtmlSafety.IsSafeCoverUrl` / `NormalizeCoverUrl` (https + pinned hosty).
- FE sinky: `isSafeHttpUrl`, `isAllowedCoverUrl`, `safeNextPath`. JSON-LD: `serializeJsonLd`.
- Cover hosty musia sedieť v `web/lib/catalog/covers.ts`, `HtmlSafety` a CSP `img-src`.
- CSP: `web/lib/security/csp.ts`, aplikácia z `web/proxy.ts`. Držať `script-src-attr 'none'`. `script-src 'unsafe-inline'` ostáva, kým Cache Components unesú nonce. Ďalšie uvoľnenie len po security review.
- E-mailové tokeny: HTML encode v C#. `BodyHtml` z klienta v Production vypnuté.
- Tikety a client-error: plain text, HTML entity a značky sa odstránia, cesta musí byť relatívna.

## Produkčný gate

`./scripts/check-deploy-ready.py` pred Production štartom: https SITE_URL, Entra, Turnstile, Postgres, Redis/Kafka/Rabbit heslá, SMTP TLS, zálohovací kľúč, vypnuté `SPST_DEV_ADMIN` a `DemoData__Enabled`, loopback `ASPNETCORE_URLS`.

Verejne ide len Caddy → Next `:3000`. Gateway a služby ostanú na `127.0.0.1`.

## Pri zmene

1. Pomenuj sink: BFF cesta, cookie, HTML pole, URL, redirect, CSP direktíva.
2. Rozšír existujúci guard v súbore, ktorý ho vlastní.
3. Doplň zodpovedajúce testy.
4. Lokálny runtime: [`local.md`](./local.md).
