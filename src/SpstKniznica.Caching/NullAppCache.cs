namespace SpstKniznica.Caching;

public sealed class NullAppCache : IAppCache, ICacheAdmin
{
    public bool IsEnabled => false;

    public string Backend => "disabled";

    public Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken = default)
        => Task.FromResult<T?>(default);

    public Task<IReadOnlyDictionary<string, T>> GetManyAsync<T>(
        IReadOnlyCollection<string> keys,
        CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyDictionary<string, T>>(
            new Dictionary<string, T>(StringComparer.Ordinal));

    public Task SetAsync<T>(
        string key,
        T value,
        TimeSpan? ttl = null,
        CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task SetManyAsync<T>(
        IReadOnlyDictionary<string, T> values,
        TimeSpan? ttl = null,
        CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task RemoveAsync(string key, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task RemoveByPrefixAsync(string prefix, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task<T> GetOrSetAsync<T>(
        string key,
        Func<CancellationToken, Task<T>> factory,
        TimeSpan? ttl = null,
        CancellationToken cancellationToken = default)
        => factory(cancellationToken);

    public Task<IReadOnlyList<string>> ListKeysAsync(string? pattern = null, CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<string>>([]);

    public Task<CacheKeyPage> ListKeysPageAsync(
        string? pattern = null,
        int take = 250,
        CancellationToken cancellationToken = default)
        => Task.FromResult(new CacheKeyPage([], false, take <= 0 ? 250 : take));

    public Task<CacheEntrySnapshot?> GetEntryAsync(
        string key,
        CancellationToken cancellationToken = default)
        => Task.FromResult<CacheEntrySnapshot?>(null);

    public Task<CacheStats> GetStatsAsync(CancellationToken cancellationToken = default)
        => Task.FromResult(new CacheStats(
            false,
            Backend,
            "spst:",
            0,
            0,
            false,
            0,
            0,
            null,
            null,
            null,
            null,
            []));

    public Task<int> RemoveByPrefixCountedAsync(
        string prefix,
        CancellationToken cancellationToken = default)
        => Task.FromResult(0);

    public Task<int> InvalidateScopesAsync(
        IEnumerable<string> scopes,
        CancellationToken cancellationToken = default)
        => Task.FromResult(0);
}
