namespace SpstKniznica.Caching;

/// <summary>
/// Admin/diagnostics surface used by CacheService. Catalog services keep using <see cref="IAppCache"/>.
/// </summary>
public interface ICacheAdmin
{
    string Backend { get; }

    Task<CacheKeyPage> ListKeysPageAsync(
        string? pattern = null,
        int take = 250,
        CancellationToken cancellationToken = default);

    Task<CacheEntrySnapshot?> GetEntryAsync(
        string key,
        CancellationToken cancellationToken = default);

    Task<CacheStats> GetStatsAsync(CancellationToken cancellationToken = default);

    Task<int> RemoveByPrefixCountedAsync(
        string prefix,
        CancellationToken cancellationToken = default);

    Task<int> InvalidateScopesAsync(
        IEnumerable<string> scopes,
        CancellationToken cancellationToken = default);
}
