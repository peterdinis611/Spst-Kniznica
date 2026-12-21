using Microsoft.EntityFrameworkCore;

namespace EmailService.Data;

public static class EmailSchema
{
    public static async Task EnsureAsync(EmailDbContext db, CancellationToken cancellationToken = default)
    {
        await SpstKniznica.Common.Data.SqliteSchema.EnsureColumnAsync(
            db,
            "email_messages",
            "AttemptCount",
            """ALTER TABLE "email_messages" ADD COLUMN "AttemptCount" INTEGER NOT NULL DEFAULT 0;""",
            """ALTER TABLE email_messages ADD COLUMN IF NOT EXISTS "AttemptCount" INTEGER NOT NULL DEFAULT 0;""",
            cancellationToken);

        var isNpgsql = db.Database.ProviderName?.Contains("Npgsql", StringComparison.OrdinalIgnoreCase) == true;
        if (isNpgsql)
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE IF NOT EXISTS email_templates (
                    "Id" uuid NOT NULL,
                    "Key" character varying(80) NOT NULL,
                    "Name" character varying(80) NOT NULL,
                    "Subject" character varying(500) NOT NULL,
                    "BodyText" text NOT NULL,
                    "BodyHtml" text NULL,
                    "UpdatedAt" timestamp with time zone NOT NULL,
                    "UpdatedBy" character varying(80) NULL,
                    CONSTRAINT "PK_email_templates" PRIMARY KEY ("Id")
                );
                """,
                cancellationToken);
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE UNIQUE INDEX IF NOT EXISTS "IX_email_templates_Key" ON email_templates ("Key");
                """,
                cancellationToken);
            return;
        }

        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE TABLE IF NOT EXISTS "email_templates" (
                "Id" TEXT NOT NULL CONSTRAINT "PK_email_templates" PRIMARY KEY,
                "Key" TEXT NOT NULL,
                "Name" TEXT NOT NULL,
                "Subject" TEXT NOT NULL,
                "BodyText" TEXT NOT NULL,
                "BodyHtml" TEXT NULL,
                "UpdatedAt" TEXT NOT NULL,
                "UpdatedBy" TEXT NULL
            );
            """,
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_email_templates_Key" ON "email_templates" ("Key");
            """,
            cancellationToken);
    }
}