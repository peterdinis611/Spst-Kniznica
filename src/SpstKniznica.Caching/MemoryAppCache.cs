using System.Collections.Concurrent;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace SpstKniznica.Caching;

/// <summary>
/// Process-local cache used when Redis is disabled (typical Development).
/// </summary>
public sealed class MemoryAppCache : IAppCache, ICacheAdmin
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static readonly string[] StatsPrefixes =
    [
        CacheKeys.BookListPrefix,
        CacheKeys.BookPrefix,
        CacheKeys.AuthorListPrefix,
        CacheKeys.AuthorPrefix,
        CacheKeys.CategoryListPrefix,
        CacheKeys.CategoryPrefix,
        CacheKeys.RelationPrefix,
        CacheKeys.BookingPrefix,
        CacheKeyRules.FillLockPrefix
    ];

    private readonly IMemoryCache _cache;
    private readonly CacheOptions _options;
    private readonly ILogger<MemoryAppCache> _logger;
    private readonly ConcurrentDictionary<string, DateTimeOffset> _expires = new(StringComparer.Ordinal);
    private long _hits;
    private long _misses;

    public bool IsEnabled => true;

    public string Backend => "memory";

    public MemoryAppCache(
        IMemoryCache cache,
        IOptions<CacheOptions> options,
        ILogger<MemoryAppCache> logger)
    {
        _cache = cache;
        _options = options.Value;
        _logger = logger;
    }

    public Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (_cache.TryGetValue(Prefixed(key), out T? value))
        {
            Interlocked.Increment(ref _hits);
            return Task.FromResult(value);
        }

        Interlocked.Increment(ref _misses);
        _expires.TryRemove(key, out _);
        return Task.FromResult<T?>(default);
    }

    public async Task<IReadOnlyDictionary<string, T>> GetManyAsync<T>(
        IReadOnlyCollection<string> keys,
        CancellationToken cancellationToken = default)
    {
        var found = new Dictionary<string, T>(StringComparer.Ordinal);
        foreach (var key in keys.Distinct(StringComparer.Ordinal))
        {
            var value = await GetAsync<T>(key, cancellationToken);
            if (value is not null)
            {
                found[key] = value;
            }
        }

        return found;
    }

    public Task SetAsync<T>(
        string key,
        T value,
        TimeSpan? ttl = null,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var expiry = ttl ?? TimeSpan.FromSeconds(_options.DefaultTtlSeconds);
        var options = new MemoryCacheEntryOptions()
            .SetAbsoluteExpiration(expiry)
            .RegisterPostEvictionCallback(static (evictedKey, _, _, state) =>
            {
                if (state is MemoryAppCache cache && evictedKey is string fullKey)
                {
                    cache.Forget(fullKey);
                }
            }, this);

        _cache.Set(Prefixed(key), value, options);
        _expires[key] = DateTimeOffset.UtcNow.Add(expiry);
        return Task.CompletedTask;
    }

    public async Task SetManyAsync<T>(
        IReadOnlyDictionary<string, T> values,
        TimeSpan? ttl = null,
        CancellationToken cancellationToken = default)
    {
        foreach (var pair in values)
        {
            await SetAsync(pair.Key, pair.Value, ttl, cancellationToken);
        }
    }

    public Task RemoveAsync(string key, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        _cache.Remove(Prefixed(key));
        Forget(Prefixed(key));
        return Task.CompletedTask;
    }

    public async Task RemoveByPrefixAsync(string prefix, CancellationToken cancellationToken = default)
    {
        await RemoveByPrefixCountedAsync(prefix, cancellationToken);
    }

    public Task<int> RemoveByPrefixCountedAsync(
        string prefix,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        PruneExpired();
        var removed = 0;
        foreach (var key in _expires.Keys)
        {
            if (!key.StartsWith(prefix, StringComparison.Ordinal))
            {
                continue;
            }

            _cache.Remove(Prefixed(key));
            if (_expires.TryRemove(key, out _))
            {
                removed++;
            }
        }

        if (removed > 0)
        {
            _logger.LogInformation("Removed {Count} memory cache keys matching {Prefix}", removed, prefix);
        }

        return Task.FromResult(removed);
    }

    public async Task<T> GetOrSetAsync<T>(
        string key,
        Func<CancellationToken, Task<T>> factory,
        TimeSpan? ttl = null,
        CancellationToken cancellationToken = default)
    {
        var cached = await GetAsync<T>(key, cancellationToken);
        if (cached is not null)
        {
            return cached;
        }

        return await CacheSingleFlight.RunAsync(
            Prefixed(key),
            async ct =>
            {
                var again = await GetAsync<T>(key, ct);
                if (again is not null)
                {
                    return again;
                }

                var value = await factory(ct);
                if (value is not null)
                {
                    await SetAsync(key, value, ttl, ct);
                }

                return value;
            },
            cancellationToken);
    }

    public async Task<IReadOnlyList<string>> ListKeysAsync(
        string? pattern = null,
        CancellationToken cancellationToken = default)
    {
        var page = await ListKeysPageAsync(pattern, _options.MaxListKeysLimit, cancellationToken);
        return page.Keys;
    }

    public Task<CacheKeyPage> ListKeysPageAsync(
        string? pattern = null,
        int take = 250,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        PruneExpired();
        var limit = ClampTake(take);
        IEnumerable<string> keys = _expires.Keys.Where(key => !CacheKeyRules.IsFillLock(key));
        if (!string.IsNullOrWhiteSpace(pattern))
        {
            keys = keys.Where(key => Matches(key, pattern));
        }

        var ordered = keys.OrderBy(key => key, StringComparer.Ordinal).ToList();
        var truncated = ordered.Count > limit;
        return Task.FromResult(new CacheKeyPage(ordered.Take(limit).ToList(), truncated, limit));
    }

    public Task<CacheEntrySnapshot?> GetEntryAsync(
        string key,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (!_cache.TryGetValue(Prefixed(key), out object? raw) || raw is null)
        {
            _expires.TryRemove(key, out _);
            return Task.FromResult<CacheEntrySnapshot?>(null);
        }

        JsonElement? parsed = raw is JsonElement element
            ? element
            : JsonSerializer.SerializeToElement(raw, JsonOptions);
        int? ttlSeconds = null;
        if (_expires.TryGetValue(key, out var expires))
        {
            var remaining = expires - DateTimeOffset.UtcNow;
            if (remaining > TimeSpan.Zero)
            {
                ttlSeconds = (int)Math.Ceiling(remaining.TotalSeconds);
            }
        }

        var size = parsed?.GetRawText().Length;
        return Task.FromResult<CacheEntrySnapshot?>(
            new CacheEntrySnapshot(key, true, parsed, ttlSeconds, size));
    }

    public Task<CacheStats> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        PruneExpired();
        var counts = StatsPrefixes.ToDictionary(prefix => prefix, _ => 0, StringComparer.Ordinal);
        var other = 0;
        foreach (var key in _expires.Keys)
        {
            var matched = false;
            foreach (var prefix in StatsPrefixes)
            {
                if (!key.StartsWith(prefix, StringComparison.Ordinal))
                {
                    continue;
                }

                counts[prefix]++;
                matched = true;
                break;
            }

            if (!matched)
            {
                other++;
            }
        }

        var hits = Interlocked.Read(ref _hits);
        var misses = Interlocked.Read(ref _misses);
        var total = hits + misses;
        var prefixes = counts
            .Select(pair => new CachePrefixCount(pair.Key, pair.Value))
            .Append(new CachePrefixCount("other", other))
            .Where(item => item.Count > 0)
            .OrderByDescending(item => item.Count)
            .ToList();

        return Task.FromResult(new CacheStats(
            true,
            Backend,
            _options.InstanceName,
            _options.DefaultTtlSeconds,
            _expires.Count,
            false,
            hits,
            misses,
            total == 0 ? null : Math.Round(hits / (double)total, 4),
            null,
            null,
            null,
            prefixes));
    }

    public async Task<int> InvalidateScopesAsync(
        IEnumerable<string> scopes,
        CancellationToken cancellationToken = default)
    {
        var removed = 0;
        foreach (var prefix in CacheInvalidationScopes.Resolve(scopes))
        {
            removed += await RemoveByPrefixCountedAsync(prefix, cancellationToken);
        }

        return removed;
    }

    private void PruneExpired()
    {
        var now = DateTimeOffset.UtcNow;
        foreach (var pair in _expires)
        {
            if (pair.Value > now && _cache.TryGetValue(Prefixed(pair.Key), out _))
            {
                continue;
            }

            _expires.TryRemove(pair.Key, out _);
        }
    }

    private void Forget(string fullKey)
    {
        var logical = fullKey.StartsWith(_options.InstanceName, StringComparison.Ordinal)
            ? fullKey[_options.InstanceName.Length..]
            : fullKey;
        _expires.TryRemove(logical, out _);
    }

    private int ClampTake(int take)
    {
        var fallback = Math.Max(1, _options.ListKeysLimit);
        var max = Math.Max(fallback, _options.MaxListKeysLimit);
        if (take <= 0)
        {
            return fallback;
        }

        return Math.Min(take, max);
    }

    private static bool Matches(string key, string pattern)
    {
        if (pattern == "*")
        {
            return true;
        }

        if (pattern.EndsWith('*') && !pattern.Contains('?', StringComparison.Ordinal))
        {
            return key.StartsWith(pattern.TrimEnd('*'), StringComparison.Ordinal);
        }

        return string.Equals(key, pattern, StringComparison.Ordinal);
    }

    private string Prefixed(string key) => _options.InstanceName + key;
}
