using System.Data;
using Microsoft.EntityFrameworkCore;

namespace SpstKniznica.Common.Data;

/// <summary>
/// Idempotent schema probes. Prefer these over try/catch ALTER TABLE — EF logs
/// failed duplicate-column statements as errors even when the exception is swallowed.
/// </summary>
public static class SqliteSchema
{
    public static async Task EnsureColumnAsync(
        DbContext db,
        string table,
        string column,
        string sqliteAlterSql,
        string? postgresAlterSql = null,
        CancellationToken cancellationToken = default)
    {
        if (await ColumnExistsAsync(db, table, column, cancellationToken))
        {
            return;
        }

        var sql = SqliteGuidNormalize.IsNpgsql(db)
            ? postgresAlterSql ?? sqliteAlterSql
            : sqliteAlterSql;
        await db.Database.ExecuteSqlRawAsync(sql, cancellationToken);
    }

    public static async Task<bool> ColumnExistsAsync(
        DbContext db,
        string table,
        string column,
        CancellationToken cancellationToken = default)
    {
        var connection = db.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await db.Database.OpenConnectionAsync(cancellationToken);
        }

        try
        {
            await using var cmd = connection.CreateCommand();
            if (SqliteGuidNormalize.IsNpgsql(db))
            {
                cmd.CommandText =
                    """
                    SELECT 1
                    FROM information_schema.columns
                    WHERE table_schema = 'public'
                      AND table_name = @table
                      AND column_name = @column
                    LIMIT 1
                    """;
                AddParam(cmd, "@table", table);
                AddParam(cmd, "@column", column);
            }
            else
            {
                cmd.CommandText = $"""PRAGMA table_info("{table}")""";
            }

            await using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
            if (SqliteGuidNormalize.IsNpgsql(db))
            {
                return await reader.ReadAsync(cancellationToken);
            }

            while (await reader.ReadAsync(cancellationToken))
            {
                if (string.Equals(reader.GetString(1), column, StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }
            }

            return false;
        }
        finally
        {
            if (shouldClose)
            {
                await db.Database.CloseConnectionAsync();
            }
        }
    }

    private static void AddParam(System.Data.Common.DbCommand cmd, string name, string value)
    {
        var p = cmd.CreateParameter();
        p.ParameterName = name;
        p.Value = value;
        cmd.Parameters.Add(p);
    }
}
