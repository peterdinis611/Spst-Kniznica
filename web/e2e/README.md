# Playwright E2E

Smoke and flow tests against the Next.js app. They do not require Entra login.

## What is covered

- `/`, `/books`, `/authors`, `/categories`, `/bookings` — public chrome (or offline Slovak copy)
- Catalog URL filters (`?year=` / `?lang=`), search, book / author / category detail
- `/login`, `/library`, `/library/calendar` — sign-in gate or signed-in chrome
- `/desk` — staff proxy gate (`/401` when anonymous)
- `/400`, `/401`, `/403`, `/404`, `/409`, `/410`, `/413`, `/429`, `/500`, `/502`, `/503`, `/504` — Slovak status copy
- Next BFF allowlist, staff cookie gate, forged `Authorization` ignored, book existence lookup proxy
- Ops routes: client-error CSRF gate, ticket CSRF gate, geocode liveness
- `/usage-rules` — pravidlá používania, zákaz botov a scrapingu
- `/privacy`, `/cookies`, `/accessibility`, `/contact`, `/en` — právne a kontaktné stránky
- Cookie dialóg prevezme fokus; pätička má textovú adresu bez mapy; načítané knihy majú `aria-posinset`
- `/report-issue` — formulár na nahlásenie chyby
- HTTP smoke for legal/help pages, reader gates and public BFF catalog hops
- Admin shell and `/admin#/tools/lookup` (form when a staff session exists)
- Optional gateway API (`/health`, catalog pages/details/cursors, auth config/me/roles, booking policy, unpublished `/api/internal`, staff lookup/export)
- Mobile Chrome runs the public page suite on a Pixel 7 viewport

## Gaps (documented)

CI runs **Next-only** Playwright (starts `npm run dev`) for the browser suite. Catalog API smoke against Book/Author/Category/Booking/Auth/Gateway runs in the **stack-smoke** job. Gateway Playwright specs **skip** unless `PLAYWRIGHT_REQUIRE_GATEWAY=1`. Lookup against Open Library runs only when the staff tool or DevAuth API is reachable.

Full-stack checks locally:

```bash
./scripts/start-all.sh --detach
./scripts/ci-api-smoke.py
cd web && PLAYWRIGHT_NO_WEB_SERVER=1 PLAYWRIGHT_REQUIRE_GATEWAY=1 npm run test:e2e
```

## Run locally

```bash
cd web
npm install
npx playwright install chromium   # once per machine
npm run test:e2e
```

UI mode:

```bash
npm run test:e2e:ui
```
