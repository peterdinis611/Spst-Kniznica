using Microsoft.EntityFrameworkCore;

namespace AdminService.Data;

public static class AdminSchema
{
    public static Task EnsureAsync(AdminDbContext db, CancellationToken cancellationToken = default)
        => EnsureCoreAsync(db, cancellationToken);

    private static async Task EnsureCoreAsync(AdminDbContext db, CancellationToken cancellationToken)
    {
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_AuditLogs_SourceService" ON "AuditLogs" ("SourceService");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE TABLE IF NOT EXISTS "AlertNotifyStates" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_AlertNotifyStates" PRIMARY KEY,
                "Fingerprint" TEXT NOT NULL,
                "SnapshotJson" TEXT NOT NULL,
                "LastSentAt" TEXT NULL,
                "LastReason" TEXT NULL,
                "LastRecipient" TEXT NULL,
                "LastError" TEXT NULL,
                "LastStatus" TEXT NOT NULL
            );
            """,
            cancellationToken);
    }
}
