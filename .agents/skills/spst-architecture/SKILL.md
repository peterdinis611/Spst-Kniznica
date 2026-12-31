---
name: spst-architecture
description: Explains SPST Knižnica service boundaries, auth, data stores, and invariants. Use when changing a microservice, the Next.js BFF, YARP gateway routes, Entra or DevAuth, InternalApi keys, SQLite or Postgres providers, Kafka or RabbitMQ flows, bookings, catalog APIs, or when deciding which service owns a change.
---

# SPST architecture

Read `docs/architecture.md` for the current map, flows, and invariants. Use `README.md` for ports and start commands. This skill records the decisions that those docs assume.

## Shape

Browser talks to Next.js on `:3000`. Next BFF proxies allowed paths to GatewayService `:5200`. Gateway uses YARP (`src/GatewayService/reverse-proxy.json`) to the owning service. Each service owns its database. Book and Booking do not share a schema.

Local Development uses one SQLite file per service, next to that service, for example `src/BookService/books.db`. Production overlays set `Database:Provider=PostgreSql` and a database per service (`spst_book`, `spst_booking`, ...).

## Trust boundaries

- Browser auth is the sealed HttpOnly cookie `spst_sid` / `__Host-spst_sid`. The BFF ignores a browser `Authorization` header.
- BFF never proxies `api/internal`.
- Service-to-service calls use `X-Internal-Api-Key`. Development may use the shared key. Production uses per-service incoming keys.
- Staff mutations are gated on the gateway and the service.
- Development with `Entra:Enabled=false` uses `DevelopmentAuthHandler`. `SPST_DEV_ADMIN=1` elevates the local principal to Admin and Librarian. That handler must fail closed outside Development.
- Production auth is Microsoft Entra ID via MSAL. Local roles from RoleService union with Entra claims.

## Change ownership

| Change | Owner |
| --- | --- |
| Books, copies, import, ISBN, inventory, labels | BookService |
| Authors | AuthorService |
| Categories | CategoryService |
| Loans, waitlist, fines, reader history, calendar | BookingService |
| Overdue, reservation expiry, due reminders | WorkersService |
| Desk and catalog UI, BFF allowlist, session cookie | `web/` |
| Route exposure and staff gates at the edge | GatewayService |
| HTML mail templates | `web/emails/`, then `npm run emails:build` into `src/EmailService/Templates/` |

Loan return, checkout, and reminders must succeed even when email or SMTP fails.

## Runtime modes

- `./scripts/start-test.sh` forces SQLite, Development, DevAuth, cache off.
- `./scripts/start-all.sh` follows `.env`.
- `./scripts/start-all.sh --production` is the production host path: Postgres, Redis required, Next start.
- Azure production uses the same host path on one Ubuntu VM. Follow `deploy/azure/README.md`.
- `./scripts/start-docker-app.sh` runs the compose `app` profile.

Catalog reads on the frontend use Next cache tags such as `catalog`, `books`, `book-{id}`. A successful catalog mutation revalidates those tags.

## Before editing

1. Name the owning service or `web/` surface.
2. Check whether the path is public, staff, or internal.
3. Keep DB-per-service and the BFF internal-path block intact.
4. If the change touches auth, the BFF, CSP, catalog HTML or URLs, also follow `spst-security`.
5. If the change needs verification, follow `spst-testing`.
6. If the change is local runtime, also follow `spst-local-stack`.
