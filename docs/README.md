# Dokumentácia — SPST Knižnica

Index dokumentov v `docs/`. Rýchly štart a porty ostávajú v root [`README.md`](../README.md). Deploy: [`deploy/README.md`](../deploy/README.md) (VPS) · [`deploy/azure/README.md`](../deploy/azure/README.md).

| Dokument | Obsah |
| --- | --- |
| [`architecture.md`](./architecture.md) | Mapa systému, služby, toky, invarianty |
| [`design.md`](./design.md) | Vizuálny jazyk, tokeny, e-maily, status stránky |
| [`local.md`](./local.md) | Lokálny stack, módy, porty, logy, disk |
| [`data.md`](./data.md) | Seed, Bogus demo fond, SQLite / Postgres, expand |
| [`security.md`](./security.md) | BFF, cookie, CSRF, InternalApi, CSP, HtmlSafety |
| [`ops.md`](./ops.md) | Health, watchdog, banner, backup, retencia, alerty |
| [`api.md`](./api.md) | Verejné API, stránkovanie, search, BFF cesty |
| [`testing.md`](./testing.md) | xUnit, Vitest, Playwright, smoke, k6, CI |

Ďalšie README mimo `docs/`: [`load/README.md`](../load/README.md) (k6), [`web/e2e/README.md`](../web/e2e/README.md) (Playwright), [`web/emails/README.md`](../web/emails/README.md), [`deploy/postgres/README.md`](../deploy/postgres/README.md), [`deploy/observability/README.md`](../deploy/observability/README.md).
