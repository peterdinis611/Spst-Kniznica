using Microsoft.EntityFrameworkCore;

namespace SpstKniznica.Common.Data;

public static class OlderThanDelete
{
    public static async Task<int> ByTimestampAsync<TEntity>(
        DbContext db,
        DbSet<TEntity> set,
        Func<IQueryable<TEntity>, DateTimeOffset, IQueryable<TEntity>> npgsqlFilter,
        Func<TEntity, DateTimeOffset> timestamp,
        DateTimeOffset cutoff,
        CancellationToken cancellationToken = default)
        where TEntity : class
    {
        if (db.Database.CanOrderByDateTimeOffset())
        {
            return await npgsqlFilter(set, cutoff).ExecuteDeleteAsync(cancellationToken);
        }

        var rows = await set.ToListAsync(cancellationToken);
        var stale = rows.Where(row => timestamp(row) < cutoff).ToList();
        if (stale.Count == 0)
        {
            return 0;
        }

        set.RemoveRange(stale);
        await db.SaveChangesAsync(cancellationToken);
        return stale.Count;
    }
}
