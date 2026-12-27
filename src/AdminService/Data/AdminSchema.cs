using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;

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
        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE TABLE IF NOT EXISTS "SupportTickets" (
                "Id" TEXT NOT NULL CONSTRAINT "PK_SupportTickets" PRIMARY KEY,
                "Code" TEXT NOT NULL,
                "Kind" TEXT NOT NULL,
                "Subject" TEXT NOT NULL,
                "Message" TEXT NOT NULL,
                "PagePath" TEXT NULL,
                "ReporterName" TEXT NOT NULL,
                "ReporterEmail" TEXT NOT NULL,
                "ReporterUserId" TEXT NULL,
                "Source" TEXT NOT NULL,
                "Status" TEXT NOT NULL,
                "StaffNote" TEXT NULL,
                "NotifyStatus" TEXT NOT NULL,
                "NotifyError" TEXT NULL,
                "CreatedAt" TEXT NOT NULL,
                "UpdatedAt" TEXT NULL,
                "ClosedAt" TEXT NULL
            );
            """,
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE UNIQUE INDEX IF NOT EXISTS "IX_SupportTickets_Code" ON "SupportTickets" ("Code");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_SupportTickets_Status" ON "SupportTickets" ("Status");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_SupportTickets_CreatedAt" ON "SupportTickets" ("CreatedAt");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE TABLE IF NOT EXISTS "FrontendAnalyticsEvents" (
                "Id" TEXT NOT NULL CONSTRAINT "PK_FrontendAnalyticsEvents" PRIMARY KEY,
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
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_FrontendAnalyticsEvents_OccurredAt" ON "FrontendAnalyticsEvents" ("OccurredAt");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_FrontendAnalyticsEvents_Kind" ON "FrontendAnalyticsEvents" ("Kind");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_FrontendAnalyticsEvents_Path" ON "FrontendAnalyticsEvents" ("Path");""",
            cancellationToken);

        var appearanceSql = SqliteGuidNormalize.IsNpgsql(db)
            ? """
            CREATE TABLE IF NOT EXISTS "SiteAppearances" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_SiteAppearances" PRIMARY KEY,
                "ChristmasThemeEnabled" BOOLEAN NOT NULL DEFAULT FALSE,
                "UpdatedAt" TIMESTAMPTZ NULL
            );
            """
            : """
            CREATE TABLE IF NOT EXISTS "SiteAppearances" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_SiteAppearances" PRIMARY KEY,
                "ChristmasThemeEnabled" INTEGER NOT NULL DEFAULT 0,
                "UpdatedAt" TEXT NULL
            );
            """;
        await db.Database.ExecuteSqlRawAsync(appearanceSql, cancellationToken);
    }
}
