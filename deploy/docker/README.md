# Docker images — SPST Knižnica

Predvolený vývoj: infra v Compose, aplikácie na hoste (`./scripts/start-all.sh`).

Voliteľný all-in-one:

```bash
./scripts/start-docker-app.sh
# docker compose --profile app up -d --build
```

| Súbor | Účel |
| --- | --- |
| `dotnet.Dockerfile` | Spoločný image; `SERVICE=BookService` (atď.) |
| `web.Dockerfile` | Next.js production `next start` na `0.0.0.0:3000` |

Build context je koreň repozitára. `.dockerignore` vynechá `bin/`, `node_modules`, `.env`.

Profile `app` publikuje porty len na `127.0.0.1`. Medzi kontajnermi platia mená služieb (`gateway`, `book`, `postgres`, `redis`, `rabbitmq`, `kafka:29092`).

Host Kafka klienti ostávajú na `127.0.0.1:9092`.
