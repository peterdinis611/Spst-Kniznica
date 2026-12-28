using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;

namespace AuthorService.Data;

public static class AuthorIntegrationsSchema
{
    public static async Task EnsureAsync(AuthorDbContext db, CancellationToken cancellationToken = default)
    {
        // The EF migration is a no-op on databases that already recorded it, so both
        // providers still need the columns here (SQLite PRAGMA + Postgres IF NOT EXISTS).
        await SqliteSchema.EnsureColumnAsync(
            db,
            "Authors",
            "WikidataId",
            """ALTER TABLE "Authors" ADD COLUMN "WikidataId" TEXT NULL;""",
            """ALTER TABLE "Authors" ADD COLUMN IF NOT EXISTS "WikidataId" character varying(32) NULL;""",
            cancellationToken);
        await SqliteSchema.EnsureColumnAsync(
            db,
            "Authors",
            "ViafId",
            """ALTER TABLE "Authors" ADD COLUMN "ViafId" TEXT NULL;""",
            """ALTER TABLE "Authors" ADD COLUMN IF NOT EXISTS "ViafId" character varying(64) NULL;""",
            cancellationToken);
        await SqliteSchema.EnsureColumnAsync(
            db,
            "Authors",
            "ProfileUrl",
            """ALTER TABLE "Authors" ADD COLUMN "ProfileUrl" TEXT NULL;""",
            """ALTER TABLE "Authors" ADD COLUMN IF NOT EXISTS "ProfileUrl" character varying(500) NULL;""",
            cancellationToken);

        await SqliteGuidNormalize.LowerGuidColumnsAsync(
            db,
            [("Authors", "Id")],
            cancellationToken);
    }
}
