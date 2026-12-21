using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;

namespace BookingService.Data;

/// <summary>
/// Idempotent SQLite schema patches when a full EF migration has not been applied yet.
/// No-op on PostgreSQL (EF migrations own the schema).
/// </summary>
public static class LibraryOpsSchema
{
    public static async Task EnsureAsync(BookingDbContext db, CancellationToken cancellationToken = default)
    {
        // Outbox lives in the EF model but has no migration yet — ensure on every provider.
        await EnsureOutboxAsync(db, cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_Bookings_Status_DueDate" ON "Bookings" ("Status", "DueDate");""",
            cancellationToken);

        await SqliteSchema.EnsureColumnAsync(
            db,
            "Bookings",
            "RenewalCount",
            """ALTER TABLE "Bookings" ADD COLUMN "RenewalCount" INTEGER NOT NULL DEFAULT 0;""",
            """ALTER TABLE "Bookings" ADD COLUMN IF NOT EXISTS "RenewalCount" INTEGER NOT NULL DEFAULT 0;""",
            cancellationToken);
        await SqliteSchema.EnsureColumnAsync(
            db,
            "Bookings",
            "LastReminderAt",
            """ALTER TABLE "Bookings" ADD COLUMN "LastReminderAt" TEXT NULL;""",
            """ALTER TABLE "Bookings" ADD COLUMN IF NOT EXISTS "LastReminderAt" TEXT NULL;""",
            cancellationToken);
        await EnsureFinesAndNotificationsAsync(db, cancellationToken);

        if (SqliteGuidNormalize.IsNpgsql(db))
        {
            // Waitlist/Favorites/indexes come from EF migrations on PostgreSQL.
            return;
        }

        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE TABLE IF NOT EXISTS "Waitlist" (
                "Id" TEXT NOT NULL CONSTRAINT "PK_Waitlist" PRIMARY KEY,
                "BookId" TEXT NOT NULL,
                "BorrowerName" TEXT NOT NULL,
                "BorrowerEmail" TEXT NOT NULL,
                "CreatedAt" TEXT NOT NULL,
                "Notes" TEXT NULL
            );
            """,
            cancellationToken);

        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_Waitlist_BookId_BorrowerEmail"
            ON "Waitlist" ("BookId", "BorrowerEmail");
            """,
            cancellationToken);

        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE INDEX IF NOT EXISTS "IX_Waitlist_BookId" ON "Waitlist" ("BookId");
            """,
            cancellationToken);

        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE INDEX IF NOT EXISTS "IX_Waitlist_BorrowerEmail" ON "Waitlist" ("BorrowerEmail");
            """,
            cancellationToken);

        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE TABLE IF NOT EXISTS "Favorites" (
                "Id" TEXT NOT NULL CONSTRAINT "PK_Favorites" PRIMARY KEY,
                "OwnerEmail" TEXT NOT NULL,
                "BookId" TEXT NOT NULL,
                "ListName" TEXT NOT NULL,
                "CreatedAt" TEXT NOT NULL
            );
            """,
            cancellationToken);

        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_Favorites_OwnerEmail_BookId_ListName"
            ON "Favorites" ("OwnerEmail", "BookId", "ListName");
            """,
            cancellationToken);

        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE INDEX IF NOT EXISTS "IX_Favorites_OwnerEmail" ON "Favorites" ("OwnerEmail");
            """,
            cancellationToken);

        // One open reservation/loan per copy. Skip if legacy duplicates still exist.
        try
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE UNIQUE INDEX IF NOT EXISTS "IX_Bookings_BookCopyId_Active"
                ON "Bookings" ("BookCopyId")
                WHERE "BookCopyId" IS NOT NULL
                  AND "Status" IN ('Reserved', 'Active', 'Overdue');
                """,
                cancellationToken);
        }
        catch
        {
            // Duplicate active rows for the same copy — resolve manually, then restart.
        }

        await SqliteGuidNormalize.LowerGuidColumnsAsync(
            db,
            [
                ("Bookings", "Id"),
                ("Bookings", "BookId"),
                ("Bookings", "BookCopyId"),
                ("Waitlist", "Id"),
                ("Waitlist", "BookId"),
                ("Favorites", "Id"),
                ("Favorites", "BookId"),
            ],
            cancellationToken);
    }

    private static async Task EnsureFinesAndNotificationsAsync(
        BookingDbContext db,
        CancellationToken cancellationToken)
    {
        await SqliteSchema.EnsureColumnAsync(
            db, "Bookings", "FineAmount",
            """ALTER TABLE "Bookings" ADD COLUMN "FineAmount" TEXT NOT NULL DEFAULT '0';""",
            """ALTER TABLE "Bookings" ADD COLUMN IF NOT EXISTS "FineAmount" NUMERIC(10,2) NOT NULL DEFAULT 0;""",
            cancellationToken);
        await SqliteSchema.EnsureColumnAsync(
            db, "Bookings", "FinePaidAt",
            """ALTER TABLE "Bookings" ADD COLUMN "FinePaidAt" TEXT NULL;""",
            """ALTER TABLE "Bookings" ADD COLUMN IF NOT EXISTS "FinePaidAt" TEXT NULL;""",
            cancellationToken);
        await SqliteSchema.EnsureColumnAsync(
            db, "Bookings", "FineWaivedAt",
            """ALTER TABLE "Bookings" ADD COLUMN "FineWaivedAt" TEXT NULL;""",
            """ALTER TABLE "Bookings" ADD COLUMN IF NOT EXISTS "FineWaivedAt" TEXT NULL;""",
            cancellationToken);
        await SqliteSchema.EnsureColumnAsync(
            db, "Bookings", "FineNote",
            """ALTER TABLE "Bookings" ADD COLUMN "FineNote" TEXT NULL;""",
            """ALTER TABLE "Bookings" ADD COLUMN IF NOT EXISTS "FineNote" TEXT NULL;""",
            cancellationToken);

        await SqliteSchema.EnsureColumnAsync(
            db, "LoanPolicyStore", "FinePerDay",
            """ALTER TABLE "LoanPolicyStore" ADD COLUMN "FinePerDay" TEXT NOT NULL DEFAULT '0.20';""",
            """ALTER TABLE "LoanPolicyStore" ADD COLUMN IF NOT EXISTS "FinePerDay" NUMERIC(10,2) NOT NULL DEFAULT 0.20;""",
            cancellationToken);
        await SqliteSchema.EnsureColumnAsync(
            db, "LoanPolicyStore", "MaxFine",
            """ALTER TABLE "LoanPolicyStore" ADD COLUMN "MaxFine" TEXT NOT NULL DEFAULT '10.00';""",
            """ALTER TABLE "LoanPolicyStore" ADD COLUMN IF NOT EXISTS "MaxFine" NUMERIC(10,2) NOT NULL DEFAULT 10.00;""",
            cancellationToken);
        await SqliteSchema.EnsureColumnAsync(
            db, "LoanPolicyStore", "BlockLoansWhenFinesUnpaid",
            """ALTER TABLE "LoanPolicyStore" ADD COLUMN "BlockLoansWhenFinesUnpaid" INTEGER NOT NULL DEFAULT 1;""",
            """ALTER TABLE "LoanPolicyStore" ADD COLUMN IF NOT EXISTS "BlockLoansWhenFinesUnpaid" INTEGER NOT NULL DEFAULT 1;""",
            cancellationToken);
        await SqliteSchema.EnsureColumnAsync(
            db, "LoanPolicyStore", "PickupDays",
            """ALTER TABLE "LoanPolicyStore" ADD COLUMN "PickupDays" INTEGER NOT NULL DEFAULT 3;""",
            """ALTER TABLE "LoanPolicyStore" ADD COLUMN IF NOT EXISTS "PickupDays" INTEGER NOT NULL DEFAULT 3;""",
            cancellationToken);
        await SqliteSchema.EnsureColumnAsync(
            db, "LoanPolicyStore", "OpeningHours",
            """ALTER TABLE "LoanPolicyStore" ADD COLUMN "OpeningHours" TEXT NOT NULL DEFAULT 'Po–Pi 8:00–15:30';""",
            """ALTER TABLE "LoanPolicyStore" ADD COLUMN IF NOT EXISTS "OpeningHours" character varying(200) NOT NULL DEFAULT 'Po–Pi 8:00–15:30';""",
            cancellationToken);

        if (SqliteGuidNormalize.IsNpgsql(db))
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE IF NOT EXISTS "ReaderNotifications" (
                    "Id" uuid NOT NULL,
                    "ReaderEmail" character varying(256) NOT NULL,
                    "Kind" character varying(40) NOT NULL,
                    "Title" character varying(200) NOT NULL,
                    "Body" character varying(1000) NOT NULL,
                    "BookingId" uuid NULL,
                    "BookId" uuid NULL,
                    "CreatedAt" timestamp with time zone NOT NULL,
                    "ReadAt" timestamp with time zone NULL,
                    CONSTRAINT "PK_ReaderNotifications" PRIMARY KEY ("Id")
                );
                """,
                cancellationToken);
        }
        else
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE IF NOT EXISTS "ReaderNotifications" (
                    "Id" TEXT NOT NULL CONSTRAINT "PK_ReaderNotifications" PRIMARY KEY,
                    "ReaderEmail" TEXT NOT NULL,
                    "Kind" TEXT NOT NULL,
                    "Title" TEXT NOT NULL,
                    "Body" TEXT NOT NULL,
                    "BookingId" TEXT NULL,
                    "BookId" TEXT NULL,
                    "CreatedAt" TEXT NOT NULL,
                    "ReadAt" TEXT NULL
                );
                """,
                cancellationToken);
        }

        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_ReaderNotifications_ReaderEmail" ON "ReaderNotifications" ("ReaderEmail");""",
            cancellationToken);
    }

    private static async Task EnsureOutboxAsync(
        BookingDbContext db,
        CancellationToken cancellationToken)
    {
        // TEXT works on both SQLite and PostgreSQL; timestamps stored as text/ISO for SQLite compat.
        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE TABLE IF NOT EXISTS "OutboxMessages" (
                "Id" TEXT NOT NULL CONSTRAINT "PK_OutboxMessages" PRIMARY KEY,
                "EventType" TEXT NOT NULL,
                "Payload" TEXT NOT NULL,
                "CreatedAt" TEXT NOT NULL,
                "ProcessedAt" TEXT NULL,
                "AttemptCount" INTEGER NOT NULL DEFAULT 0,
                "LastError" TEXT NULL
            );
            """,
            cancellationToken);

        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE INDEX IF NOT EXISTS "IX_OutboxMessages_ProcessedAt"
            ON "OutboxMessages" ("ProcessedAt");
            """,
            cancellationToken);

        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE INDEX IF NOT EXISTS "IX_OutboxMessages_CreatedAt"
            ON "OutboxMessages" ("CreatedAt");
            """,
            cancellationToken);
    }

}
