# SPST Knižnica

School library stack: Next.js BFF on `:3000`, YARP gateway on `:5200`, .NET services. Docs index: `docs/README.md`. Map: `docs/architecture.md`. UI: `docs/design.md`. Ports and start flags: `README.md`. Next.js notes for `web/`: `web/AGENTS.md`.

Project skills live in `.agents/skills/`. Reach for them by task:

- Service ownership, BFF, auth, data stores: `spst-architecture`
- Local start, stop, ports, disk: `spst-local-stack`
- Public pages, catalog, desk, admin, email look: `spst-design`
- Allowlist, cookies, CSP, HtmlSafety, redirects: `spst-security`
- Which test command to run: `spst-testing`

Keep the BFF block on `api/internal`. A local start uses the repo scripts in `spst-local-stack`. Production deploy: VPS in `deploy/README.md`, Azure VM in `deploy/azure/README.md`.
