# API (prehľad)

Katalóg a výpožičky idú cez Gateway `:5200`. Prehliadač používa Next BFF `/api/bff/...` (allowlist v [`security.md`](./security.md)). Priamy Swagger: gateway v Development.

Zdroj routing tabuliek: `src/GatewayService/reverse-proxy.json`. Mutácie katalógu sú Staff.

## Stránkovanie

Offset:

```http
GET /api/books?page=1&pageSize=40
GET /api/authors?page=1&pageSize=40
GET /api/categories?page=1&pageSize=40
```

Cursor (keyset):

```http
GET /api/books/cursor?limit=40&cursor=…
GET /api/authors/cursor?limit=40&cursor=…
GET /api/categories/cursor?limit=40&cursor=…
```

Odpoveď cursoru: `{ items, nextCursor, hasMore, limit }`.

## Search

`?search=` delí viacslovný dopyt na tokeny (AND). Diakritika ide cez `fold()`.

## Verejný katalóg (GET)

- `/api/books`, `/api/books/{id}`, cursor, summaries (`POST /api/books/summaries`)
- `/api/authors`, `/api/categories` (+ cursor, detail)
- `/api/site/appearance` — vzhľad webu
- `/api/auth/me`, konfigurácia prihlásenia
- `/health` na gateway

Priamy katalóg z prehliadača len keď `NEXT_PUBLIC_CATALOG_DIRECT=1` (lokálne). Za Caddy → Next musí ostať `0`.

## Čitateľ (session)

- `/api/bookings` — vlastné výpožičky, waitlist, favorites, história, kalendár, pokuty, GDPR export/erase
- `/api/bookings/policy` — GET verejné

## Personál

- Pult: checkout / return / renew / cancel, desk daily
- Knihy staff: import, export, inventory, lookup, labels, reports, copies
- `/api/admin`, cache, messaging, emails, roles, logs, analytics, orders, gateway health tools

Interné cesty (`/api/internal/...`) sú len pre služby a Next server s `X-Internal-Api-Key`. BFF ich neproxyuje.

## Ďalšie toky

Inventúra, reporty, waitlist, due reminders, e-mail dispatch: [`architecture.md`](./architecture.md#key-flows).
