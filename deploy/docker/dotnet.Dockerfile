# syntax=docker/dockerfile:1
# Shared image for every SPST .NET microservice.
# Build from repo root:
#   docker build -f deploy/docker/dotnet.Dockerfile --build-arg SERVICE=BookService .

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG SERVICE=GatewayService
WORKDIR /src

COPY global.json ./
COPY src/ ./src/

RUN --mount=type=cache,id=spst-nuget,target=/root/.nuget/packages,sharing=locked \
    --mount=type=cache,id=spst-nuget-http,target=/root/.local/share/NuGet/http-cache,sharing=locked \
    test -n "$SERVICE" \
    && test -f "src/${SERVICE}/${SERVICE}.csproj" \
    && dotnet restore "src/${SERVICE}/${SERVICE}.csproj" --disable-parallel \
    && dotnet publish "src/${SERVICE}/${SERVICE}.csproj" \
        -c Release \
        -o /out \
        --no-restore \
        /p:UseAppHost=false \
        /p:RestoreDuringBuild=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
ARG SERVICE=GatewayService
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /app/logs \
    && chown -R "$APP_UID":"$APP_UID" /app

ENV SERVICE_DLL=${SERVICE}.dll \
    ASPNETCORE_URLS=http://0.0.0.0:8080 \
    DOTNET_EnableDiagnostics=0

COPY --from=build --chown=$APP_UID:$APP_UID /out/ ./

USER $APP_UID
EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec dotnet \"$SERVICE_DLL\""]
