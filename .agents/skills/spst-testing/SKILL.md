---
name: spst-testing
description: "Chooses and runs the right SPST Knižnica test suite: xUnit, Vitest, Next-only Playwright, gateway smoke, and email template checks. Use when adding or changing tests, verifying a backend or frontend change, running CI-equivalent checks, or deciding whether the local stack must be up."
---

# SPST testing

Pick the smallest suite that covers the change. Read `web/e2e/README.md` before a full-stack browser run. Generic runners live in `vitest` and `playwright-best-practices`.

## Suites

| Change | Command | Needs the stack |
| --- | --- | --- |
| .NET service or Common | `cd src && dotnet test SpstKniznica.sln` | no |
| One service | `cd src && dotnet test tests/<Service>.Tests/<Service>.Tests.csproj` | no |
| Next helpers, BFF, UI units | `cd web && npm test` | no |
| Frontend types or lint | `cd web && npm run typecheck` and `npm run lint` | no |
| Public pages, BFF, status copy | `cd web && npm run test:e2e` | no; Playwright starts `npm run dev` |
| Gateway and catalog APIs | `./scripts/ci-api-smoke.py` | yes, gateway on `:5200` |
| Full browser + gateway | `cd web && PLAYWRIGHT_NO_WEB_SERVER=1 PLAYWRIGHT_REQUIRE_GATEWAY=1 npm run test:e2e` | yes |
| Email HTML | `cd web && npm run emails:build` then confirm `src/EmailService/Templates/` is current | no |

Frontend unit tests live in `web/__tests__/`. Playwright specs live in `web/e2e/`. Backend tests live in `src/tests/`.

## What each suite actually covers

- `npm run test:e2e` is Next-only unless `PLAYWRIGHT_REQUIRE_GATEWAY=1`. Gateway specs skip otherwise.
- Playwright reuses an existing `:3000` server outside CI. Do not start a second Next server if one is already up.
- `ci-api-smoke.py` and gateway Playwright need a running stack. If `:5200` and `:3000` already answer, reuse that stack. Otherwise start with `./scripts/start-all.sh --detach` as in `web/e2e/README.md`. Follow `spst-local-stack` for start, stop, and port rules.
- If Chromium is missing, `npx playwright install chromium` is the local one-time step from `web/e2e/README.md`.
- k6 in `load/` is a load check, not a substitute for the suites above. Po zmene `/api/ops/stack-status`, health alebo watchdog: `./scripts/load-test.sh stack-smoke` a `./scripts/load-test.sh ops-status` (stack na `:3000` + `:5200`).

## Before adding a test

1. Put BFF allowlist, cookie, CSRF, and CSP cases next to the existing tests in `web/__tests__/lib/api`, `web/__tests__/lib/security`, `web/__tests__/app/api/bff-route.test.ts`, and `web/e2e/bff.spec.ts`.
2. Put service behavior in `src/tests/<Service>.Tests`. Shared guards such as `HtmlSafety` belong in `src/tests/SpstKniznica.Common.Tests`.
3. After a catalog or BFF change, run the suite from the table. A UI change also needs the browser check in `spst-design`.
4. Done means the chosen suite passed, or the failure is reported with the command and the first failing assertion.
