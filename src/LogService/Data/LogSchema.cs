using Microsoft.EntityFrameworkCore;

namespace LogService.Data;

public static class LogSchema
{
    public static async Task EnsureAsync(LogDbContext db, CancellationToken cancellationToken = default)
    {
        await db.Database.EnsureCreatedAsync(cancellationToken);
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
