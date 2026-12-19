using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;

namespace SpstKniznica.Common.Data;

public static class EfProvider
{
    public static bool IsNpgsql(this DatabaseFacade database)
        => database.ProviderName?.Contains("Npgsql", StringComparison.OrdinalIgnoreCase) == true;

    /// <summary>
    /// Npgsql can ORDER BY DateTimeOffset. EF SQLite cannot translate it reliably,
    /// so those sorts stay on the client.
    /// </summary>
    public static bool CanOrderByDateTimeOffset(this DatabaseFacade database)
        => database.IsNpgsql();
}
