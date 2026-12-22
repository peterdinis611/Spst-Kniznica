using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;

namespace BookService.Data;

public static class BookIntegrationsSchema
{
    public static async Task EnsureAsync(BookDbContext db, CancellationToken cancellationToken = default)
    {
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_Books_Title" ON "Books" ("Title");""",
            cancellationToken);
        await EnsureInventoryTablesAsync(db, cancellationToken);
        await SqliteSchema.EnsureColumnAsync(
            db,
            "Books",
            "IsTextbook",
            """ALTER TABLE "Books" ADD COLUMN "IsTextbook" INTEGER NOT NULL DEFAULT 0;""",
            // Npgsql maps bool → INTEGER via SqliteLegacyStoreTypes (SQLite-era migrations).
            """ALTER TABLE "Books" ADD COLUMN IF NOT EXISTS "IsTextbook" INTEGER NOT NULL DEFAULT 0;""",
            cancellationToken);
        await AlignIsTextbookStoreTypeAsync(db, cancellationToken);
        // Existing catalogs that applied the earlier CoverUrl no-op still need the column.
        await SqliteSchema.EnsureColumnAsync(
            db,
            "Books",
            "CoverUrl",
            """ALTER TABLE "Books" ADD COLUMN "CoverUrl" TEXT NULL;""",
            """ALTER TABLE "Books" ADD COLUMN IF NOT EXISTS "CoverUrl" character varying(500) NULL;""",
            cancellationToken);

        // PostgreSQL schema comes from EF migrations — skip SQLite PRAGMA patches.
        if (SqliteGuidNormalize.IsNpgsql(db))
        {
            return;
        }

        // Baselines mark every migration as applied without running it, so existing
        // databases need the column here as well as in the EF migration.
        if (!await ColumnExistsAsync(db, "BookCopies", "Version", cancellationToken))
        {
            await db.Database.ExecuteSqlRawAsync(
                """ALTER TABLE "BookCopies" ADD COLUMN "Version" INTEGER NOT NULL DEFAULT 0;""",
                cancellationToken);
        }

        await SqliteGuidNormalize.LowerGuidColumnsAsync(
            db,
            [
                ("Books", "Id"),
                ("Books", "AuthorId"),
                ("Books", "CategoryId"),
                ("BookCopies", "Id"),
                ("BookCopies", "BookId"),
            ],
            cancellationToken);
    }

    private static async Task EnsureInventoryTablesAsync(
        BookDbContext db,
        CancellationToken cancellationToken)
    {
        if (SqliteGuidNormalize.IsNpgsql(db))
        {
            // Guid/DateTimeOffset are stored as TEXT on Postgres (SQLite-era EF converters).
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE IF NOT EXISTS "InventorySessions" (
                    "Id" TEXT NOT NULL,
                    "StartedAt" TEXT NOT NULL,
                    "ClosedAt" TEXT NULL,
                    "StartedBy" character varying(200) NOT NULL,
                    "Notes" character varying(500) NULL,
                    CONSTRAINT "PK_InventorySessions" PRIMARY KEY ("Id")
                );
                """,
                cancellationToken);
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE IF NOT EXISTS "InventoryScans" (
                    "Id" TEXT NOT NULL,
                    "SessionId" TEXT NOT NULL,
                    "CopyId" TEXT NULL,
                    "Code" character varying(64) NOT NULL,
                    "Result" character varying(20) NOT NULL,
                    "ScannedAt" TEXT NOT NULL,
                    CONSTRAINT "PK_InventoryScans" PRIMARY KEY ("Id"),
                    CONSTRAINT "FK_InventoryScans_InventorySessions_SessionId"
                        FOREIGN KEY ("SessionId") REFERENCES "InventorySessions" ("Id") ON DELETE CASCADE
                );
                """,
                cancellationToken);
        }
        else
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE IF NOT EXISTS "InventorySessions" (
                    "Id" TEXT NOT NULL CONSTRAINT "PK_InventorySessions" PRIMARY KEY,
                    "StartedAt" TEXT NOT NULL,
                    "ClosedAt" TEXT NULL,
                    "StartedBy" TEXT NOT NULL,
                    "Notes" TEXT NULL
                );
                """,
                cancellationToken);
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE IF NOT EXISTS "InventoryScans" (
                    "Id" TEXT NOT NULL CONSTRAINT "PK_InventoryScans" PRIMARY KEY,
                    "SessionId" TEXT NOT NULL,
                    "CopyId" TEXT NULL,
                    "Code" TEXT NOT NULL,
                    "Result" TEXT NOT NULL,
                    "ScannedAt" TEXT NOT NULL,
                    CONSTRAINT "FK_InventoryScans_InventorySessions_SessionId"
                        FOREIGN KEY ("SessionId") REFERENCES "InventorySessions" ("Id") ON DELETE CASCADE
                );
                """,
                cancellationToken);
        }

        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_InventorySessions_StartedAt" ON "InventorySessions" ("StartedAt");""",
            cancellationToken);
        await db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_InventoryScans_SessionId" ON "InventoryScans" ("SessionId");""",
            cancellationToken);
    }

    /// <summary>
    /// Earlier EnsureAsync created <c>IsTextbook</c> as boolean; EF writes 0/1 integers.
    /// </summary>
    private static async Task AlignIsTextbookStoreTypeAsync(
        BookDbContext db,
        CancellationToken cancellationToken)
    {
        if (!SqliteGuidNormalize.IsNpgsql(db))
        {
            return;
        }

        await db.Database.ExecuteSqlRawAsync(
            """
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1
                    FROM information_schema.columns
                    WHERE table_schema = 'public'
                      AND table_name = 'Books'
                      AND column_name = 'IsTextbook'
                      AND data_type = 'boolean'
                ) THEN
                    ALTER TABLE "Books" ALTER COLUMN "IsTextbook" DROP DEFAULT;
                    ALTER TABLE "Books"
                        ALTER COLUMN "IsTextbook" TYPE integer
                        USING CASE WHEN "IsTextbook" THEN 1 ELSE 0 END;
                    ALTER TABLE "Books" ALTER COLUMN "IsTextbook" SET DEFAULT 0;
                    ALTER TABLE "Books" ALTER COLUMN "IsTextbook" SET NOT NULL;
                END IF;
            END $$;
            """,
            cancellationToken);
    }

    private static async Task<bool> ColumnExistsAsync(
        BookDbContext db,
        string table,
        string column,
        CancellationToken cancellationToken)
    {
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync(cancellationToken);
        try
        {
            await using var cmd = connection.CreateCommand();
            cmd.CommandText = $"PRAGMA table_info(\"{table}\")";
            await using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                if (string.Equals(reader.GetString(1), column, StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }
            }
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }

        return false;
    }
}
