# Testovanie

Vyber najmenšiu sadu, ktorá pokrýva zmenu. E2E detaily: [`web/e2e/README.md`](../web/e2e/README.md). Záťaž: [`load/README.md`](../load/README.md).

## Sady

| Zmena | Príkaz | Stack |
| --- | --- | --- |
| .NET služba alebo Common | `cd src && dotnet test SpstKniznica.sln` | nie |
| Jedna služba | `cd src && dotnet test tests/<Service>.Tests/<Service>.Tests.csproj` | nie |
| Next helpery, BFF, UI unity | `cd web && npm test` | nie |
| Typy / lint | `cd web && npm run typecheck` · `npm run lint` | nie |
| Verejné stránky, BFF, status copy | `cd web && npm run test:e2e` | nie; Playwright spustí `npm run dev` |
| Gateway a katalóg API | `./scripts/ci-api-smoke.py` | áno, `:5200` |
| Prehliadač + gateway | `cd web && PLAYWRIGHT_NO_WEB_SERVER=1 PLAYWRIGHT_REQUIRE_GATEWAY=1 npm run test:e2e` | áno |
| Next smoke | `cd web && npm run build && ../scripts/ci-next-smoke.py` | Next |
| E-mail HTML | `cd web && npm run emails:build` → aktuálne `src/EmailService/Templates/` | nie |
| Banner / watchdog | `./scripts/load-test.sh stack-smoke` a `ops-status` | áno, `:3000` + `:5200` |

Frontend unity: `web/__tests__/`. Playwright: `web/e2e/`. Backend: `src/tests/`.

## Čo sady reálne pokrývajú

- `npm run test:e2e` je Next-only, kým nie je `PLAYWRIGHT_REQUIRE_GATEWAY=1`. Gateway špecky inak skipnú.
- Playwright mimo CI znovu použije existujúci `:3000`. Nespúšťaj druhý Next, ak už beží.
- `ci-api-smoke.py` a gateway Playwright potrebujú bežiaci stack. Ak `:5200` a `:3000` odpovedajú, použi ich. Inak `./scripts/start-all.sh --detach`.
- Chromium raz: `npx playwright install chromium`.
- k6 nie je náhrada za sady vyššie.

## CI (`.github/workflows/ci.yml`)

| Job | Gate |
| --- | --- |
| hardening | Production overlays + secrets |
| backend | restore / build / test |
| frontend | typecheck, lint, vitest, production build + next start smoke |
| e2e | Playwright Next-only |
| stack-smoke | Author + Category + Book + Booking + Auth + Gateway + Redis + Postgres |
| gateway-api-smoke / load-smoke | `workflow_dispatch` |

Lokálne smoke: `./scripts/ci-gateway-smoke.py`, `./scripts/ci-api-smoke.py`.

## Kam dať nový test

1. BFF allowlist, cookie, CSRF, CSP: `web/__tests__/lib/api`, `web/__tests__/lib/security`, `bff-route.test.ts`, `web/e2e/bff.spec.ts`.
2. Správanie služby: `src/tests/<Service>.Tests`. Zdieľané guardy (`HtmlSafety`): `src/tests/SpstKniznica.Common.Tests`.
3. Po zmene katalógu alebo BFF spusti sadu z tabuľky. UI zmena potrebuje aj prehliadač.

Hotovo znamená, že vybraná sada prešla, alebo je nahlásený príkaz a prvá padnutá assertion.
