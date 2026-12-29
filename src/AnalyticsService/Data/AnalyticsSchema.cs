using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;

namespace AnalyticsService.Data;

public static class AnalyticsSchema
{
    public static async Task EnsureAsync(AnalyticsDbContext db, CancellationToken cancellationToken = default)
    {
        await db.Database.EnsureCreatedAsync(cancellationToken);

        if (SqliteGuidNormalize.IsNpgsql(db))
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE IF NOT EXISTS "Events" (
                    "Id" uuid NOT NULL,
                    "Kind" character varying(20) NOT NULL,
                    "Path" character varying(240) NOT NULL,
                    "Query" character varying(120) NULL,
                    "BookId" character varying(36) NULL,
                    "ReferrerHost" character varying(120) NULL,
                    "VisitorKey" character varying(64) NULL,
                    "Source" character varying(20) NOT NULL,
                    "OccurredAt" timestamp with time zone NOT NULL,
                    CONSTRAINT "PK_Events" PRIMARY KEY ("Id")
                );
                """,
                cancellationToken);
        }
        else
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE IF NOT EXISTS "Events" (
                    "Id" TEXT NOT NULL CONSTRAINT "PK_Events" PRIMARY KEY,
                    "Kind" TEXT NOT NULL,
                    "Path" TEXT NOT NULL,
                    "Query" TEXT NULL,
                    "BookId" TEXT NULL,
                    "ReferrerHost" TEXT NULL,
                    "VisitorKey" TEXT NULL,
                    "Source" TEXT NOT NULL,
                    "OccurredAt" TEXT NOT NULL
                );
                """,
                cancellationToken);
        }

        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_Events_OccurredAt" ON "Events" ("OccurredAt");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_Events_Kind" ON "Events" ("Kind");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_Events_Path" ON "Events" ("Path");""",
            cancellationToken);
    }
}
