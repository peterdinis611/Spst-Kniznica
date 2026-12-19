using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;

namespace LogService.Data;

public static class LogSchema
{
    public static async Task EnsureAsync(LogDbContext db, CancellationToken cancellationToken = default)
    {
        await db.Database.EnsureCreatedAsync(cancellationToken);

        // EnsureCreated is a no-op when the SQLite file already exists (e.g. empty
        // migrations history), so create the table explicitly for both providers.
        if (SqliteGuidNormalize.IsNpgsql(db))
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE IF NOT EXISTS "Logs" (
                    "Id" uuid NOT NULL,
                    "OccurredAt" timestamp with time zone NOT NULL,
                    "Level" character varying(32) NOT NULL,
                    "Message" character varying(4000) NOT NULL,
                    "SourceService" character varying(80) NULL,
                    "Category" character varying(256) NULL,
                    "TraceId" character varying(128) NULL,
                    "Exception" character varying(8000) NULL,
                    "PropertiesJson" character varying(4000) NULL,
                    CONSTRAINT "PK_Logs" PRIMARY KEY ("Id")
                );
                """,
                cancellationToken);
        }
        else
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE IF NOT EXISTS "Logs" (
                    "Id" TEXT NOT NULL CONSTRAINT "PK_Logs" PRIMARY KEY,
                    "OccurredAt" TEXT NOT NULL,
                    "Level" TEXT NOT NULL,
                    "Message" TEXT NOT NULL,
                    "SourceService" TEXT NULL,
                    "Category" TEXT NULL,
                    "TraceId" TEXT NULL,
                    "Exception" TEXT NULL,
                    "PropertiesJson" TEXT NULL
                );
                """,
                cancellationToken);
        }

        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_Logs_OccurredAt" ON "Logs" ("OccurredAt");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_Logs_Level" ON "Logs" ("Level");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_Logs_SourceService" ON "Logs" ("SourceService");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_Logs_TraceId" ON "Logs" ("TraceId");""",
            cancellationToken);
    }
}
