using Microsoft.EntityFrameworkCore;

namespace AdminService.Data;

public static class AdminSchema
{
    public static Task EnsureAsync(AdminDbContext db, CancellationToken cancellationToken = default)
        => db.Database.ExecuteSqlRawAsync(
            """CREATE INDEX IF NOT EXISTS "IX_AuditLogs_SourceService" ON "AuditLogs" ("SourceService");""",
            cancellationToken);
}
