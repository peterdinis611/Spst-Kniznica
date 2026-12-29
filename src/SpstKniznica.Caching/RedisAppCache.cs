using System.Diagnostics;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using StackExchange.Redis;

namespace SpstKniznica.Caching;

public sealed class RedisAppCache : IAppCache, ICacheAdmin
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

    private readonly IConnectionMultiplexer _mux;
    private readonly CacheOptions _options;
    private readonly ILogger<RedisAppCache> _logger;
    private long _hits;
    private long _misses;

    public bool IsEnabled => true;

    public string Backend => "redis";

    public RedisAppCache(
        IConnectionMultiplexer mux,
        IOptions<CacheOptions> options,
        ILogger<RedisAppCache> logger)
    {
        _mux = mux;
        _options = options.Value;
        _logger = logger;
    }

    public async Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken = default)
    {
        var db = _mux.GetDatabase();
        var value = await db.StringGetAsync(Prefixed(key)).WaitAsync(cancellationToken);
        if (value.IsNullOrEmpty)
        {
            Interlocked.Increment(ref _misses);
            return default;
        }

        try
        {
            var parsed = JsonSerializer.Deserialize<T>((string)value!, JsonOptions);
            Interlocked.Increment(ref _hits);
            return parsed;
        }
        catch (Exception ex)
        {
            Interlocked.Increment(ref _misses);
            _logger.LogWarning(ex, "Failed to deserialize cache key {Key}", key);
            return default;
        }
    }

    public async Task<IReadOnlyDictionary<string, T>> GetManyAsync<T>(
        IReadOnlyCollection<string> keys,
        CancellationToken cancellationToken = default)
    {
        var distinct = keys.Where(key => !string.IsNullOrWhiteSpace(key))
            .Distinct(StringComparer.Ordinal)
            .ToArray();
        var found = new Dictionary<string, T>(distinct.Length, StringComparer.Ordinal);
        if (distinct.Length == 0)
        {
            return found;
        }

        var db = _mux.GetDatabase();
        var redisKeys = distinct.Select(key => (RedisKey)Prefixed(key)).ToArray();
        var values = await db.StringGetAsync(redisKeys).WaitAsync(cancellationToken);
        for (var i = 0; i < distinct.Length; i++)
        {
            var value = values[i];
            if (value.IsNullOrEmpty)
            {
                Interlocked.Increment(ref _misses);
                continue;
            }

            try
            {
                var parsed = JsonSerializer.Deserialize<T>((string)value!, JsonOptions);
                if (parsed is null)
                {
                    Interlocked.Increment(ref _misses);
                    continue;
                }

                Interlocked.Increment(ref _hits);
                found[distinct[i]] = parsed;
            }
            catch (Exception ex)
            {
                Interlocked.Increment(ref _misses);
                _logger.LogWarning(ex, "Failed to deserialize cache key {Key}", distinct[i]);
            }
        }

        return found;
    }

    public async Task SetAsync<T>(
        string key,
        T value,
        TimeSpan? ttl = null,
        CancellationToken cancellationToken = default)
    {
        var db = _mux.GetDatabase();
        var payload = JsonSerializer.Serialize(value, JsonOptions);
        var expiry = ttl ?? TimeSpan.FromSeconds(_options.DefaultTtlSeconds);
        await db.StringSetAsync(Prefixed(key), payload, expiry).WaitAsync(cancellationToken);
    }

    public async Task SetManyAsync<T>(
        IReadOnlyDictionary<string, T> values,
        TimeSpan? ttl = null,
        CancellationToken cancellationToken = default)
    {
        if (values.Count == 0)
        {
            return;
        }

        var db = _mux.GetDatabase();
        var expiry = ttl ?? TimeSpan.FromSeconds(_options.DefaultTtlSeconds);
        var batch = db.CreateBatch();
        var tasks = new List<Task>(values.Count);
        foreach (var pair in values)
        {
            var payload = JsonSerializer.Serialize(pair.Value, JsonOptions);
            tasks.Add(batch.StringSetAsync(Prefixed(pair.Key), payload, expiry));
        }

        batch.Execute();
        await Task.WhenAll(tasks).WaitAsync(cancellationToken);
    }

    public async Task RemoveAsync(string key, CancellationToken cancellationToken = default)
    {
        var db = _mux.GetDatabase();
        await db.KeyDeleteAsync(Prefixed(key)).WaitAsync(cancellationToken);
    }

    public async Task RemoveByPrefixAsync(string prefix, CancellationToken cancellationToken = default)
    {
        await RemoveByPrefixCountedAsync(prefix, cancellationToken);
    }

    public async Task<int> RemoveByPrefixCountedAsync(
        string prefix,
        CancellationToken cancellationToken = default)
    {
        var pattern = Prefixed(prefix) + "*";
        var removed = 0;
        var batchSize = Math.Max(1, _options.DeleteBatchSize);
        var batch = new List<RedisKey>(batchSize);
        var db = _mux.GetDatabase();

        await foreach (var key in ScanAsync(pattern, cancellationToken))
        {
            batch.Add(key);
            if (batch.Count < batchSize)
            {
                continue;
            }

            removed += (int)await db.KeyDeleteAsync(batch.ToArray()).WaitAsync(cancellationToken);
            batch.Clear();
        }

        if (batch.Count > 0)
        {
            removed += (int)await db.KeyDeleteAsync(batch.ToArray()).WaitAsync(cancellationToken);
        }

        if (removed > 0)
        {
            _logger.LogInformation("Removed {Count} cache keys matching {Prefix}", removed, prefix);
        }

        return removed;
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

                await using var lease = await TryAcquireFillLockAsync(key, ct);
                again = await GetAsync<T>(key, ct);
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

    public async Task<CacheKeyPage> ListKeysPageAsync(
        string? pattern = null,
        int take = 250,
        CancellationToken cancellationToken = default)
    {
        var limit = ClampTake(take);
        var redisPattern = string.IsNullOrWhiteSpace(pattern)
            ? Prefixed("*")
            : Prefixed(pattern);

        var keys = new List<string>(Math.Min(limit, 64));
        var truncated = false;
        await foreach (var redisKey in ScanAsync(redisPattern, cancellationToken))
        {
            var logical = StripInstance(redisKey.ToString());
            if (CacheKeyRules.IsFillLock(logical))
            {
                continue;
            }

            if (keys.Count >= limit)
            {
                truncated = true;
                break;
            }

            keys.Add(logical);
        }

        keys.Sort(StringComparer.Ordinal);
        return new CacheKeyPage(keys, truncated, limit);
    }

    public async Task<CacheEntrySnapshot?> GetEntryAsync(
        string key,
        CancellationToken cancellationToken = default)
    {
        var db = _mux.GetDatabase();
        var redisKey = Prefixed(key);
        var value = await db.StringGetAsync(redisKey).WaitAsync(cancellationToken);
        if (value.IsNullOrEmpty)
        {
            return null;
        }

        var ttl = await db.KeyTimeToLiveAsync(redisKey).WaitAsync(cancellationToken);
        JsonElement? parsed = null;
        try
        {
            parsed = JsonSerializer.Deserialize<JsonElement>((string)value!, JsonOptions);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to deserialize cache key {Key} for inspect", key);
        }

        var ttlSeconds = ttl is { } remaining && remaining > TimeSpan.Zero
            ? (int)Math.Ceiling(remaining.TotalSeconds)
            : (int?)null;

        return new CacheEntrySnapshot(
            key,
            true,
            parsed,
            ttlSeconds,
            (int)value.Length());
    }

    public async Task<CacheStats> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var pingMs = await MeasurePingAsync(cancellationToken);
        var counts = StatsPrefixes.ToDictionary(prefix => prefix, _ => 0, StringComparer.Ordinal);
        var other = 0;
        var scanned = 0;
        var truncated = false;
        var scanLimit = Math.Max(100, _options.StatsScanLimit);

        await foreach (var redisKey in ScanAsync(Prefixed("*"), cancellationToken))
        {
            cancellationToken.ThrowIfCancellationRequested();
            scanned++;
            if (scanned > scanLimit)
            {
                truncated = true;
                scanned = scanLimit;
                break;
            }

            var logical = StripInstance(redisKey.ToString());
            var matched = false;
            foreach (var prefix in StatsPrefixes)
            {
                if (!logical.StartsWith(prefix, StringComparison.Ordinal))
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

        var prefixes = counts
            .Select(pair => new CachePrefixCount(pair.Key, pair.Value))
            .Append(new CachePrefixCount("other", other))
            .Where(item => item.Count > 0)
            .OrderByDescending(item => item.Count)
            .ToList();

        var (hits, misses, memory, clients) = await ReadRedisInfoAsync(cancellationToken);
        var total = hits + misses;

        return new CacheStats(
            true,
            Backend,
            _options.InstanceName,
            _options.DefaultTtlSeconds,
            scanned,
            truncated,
            hits,
            misses,
            total == 0 ? null : Math.Round(hits / (double)total, 4),
            pingMs,
            memory,
            clients,
            prefixes);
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

    private async Task<IAsyncDisposable> TryAcquireFillLockAsync(string key, CancellationToken cancellationToken)
    {
        var db = _mux.GetDatabase();
        var lockKey = Prefixed(CacheKeyRules.FillLockPrefix + key);
        var token = Guid.NewGuid().ToString("N");
        for (var attempt = 0; attempt < 25; attempt++)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (await db.StringSetAsync(lockKey, token, TimeSpan.FromSeconds(8), When.NotExists)
                    .WaitAsync(cancellationToken))
            {
                return new RedisLockLease(db, lockKey, token);
            }

            await Task.Delay(40 + (attempt * 10), cancellationToken);
        }

        return NoopLease.Instance;
    }

    private async IAsyncEnumerable<RedisKey> ScanAsync(
        string pattern,
        [System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken cancellationToken)
    {
        var pageSize = Math.Max(10, _options.ScanPageSize);
        foreach (var endpoint in _mux.GetEndPoints())
        {
            var server = _mux.GetServer(endpoint);
            if (!server.IsConnected || server.IsReplica)
            {
                continue;
            }

            await foreach (var key in server.KeysAsync(pattern: pattern, pageSize: pageSize)
                               .WithCancellation(cancellationToken))
            {
                yield return key;
            }
        }
    }

    private async Task<double?> MeasurePingAsync(CancellationToken cancellationToken)
    {
        try
        {
            var started = Stopwatch.GetTimestamp();
            await _mux.GetDatabase().PingAsync().WaitAsync(cancellationToken);
            return Math.Round(Stopwatch.GetElapsedTime(started).TotalMilliseconds, 2);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Redis ping failed");
            return null;
        }
    }

    private async Task<(long Hits, long Misses, string? Memory, int? Clients)> ReadRedisInfoAsync(
        CancellationToken cancellationToken)
    {
        try
        {
            var endpoint = _mux.GetEndPoints().FirstOrDefault();
            if (endpoint is null)
            {
                return (0, 0, null, null);
            }

            var server = _mux.GetServer(endpoint);
            var info = await server.InfoAsync().WaitAsync(cancellationToken);
            string? Lookup(string section, string key) =>
                info.FirstOrDefault(group => group.Key.Equals(section, StringComparison.OrdinalIgnoreCase))
                    ?.FirstOrDefault(pair => pair.Key.Equals(key, StringComparison.OrdinalIgnoreCase))
                    .Value;

            _ = long.TryParse(Lookup("Stats", "keyspace_hits"), out var hits);
            _ = long.TryParse(Lookup("Stats", "keyspace_misses"), out var misses);
            _ = int.TryParse(Lookup("Clients", "connected_clients"), out var clients);
            return (hits, misses, Lookup("Memory", "used_memory_human"), clients);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Redis INFO failed");
            return (0, 0, null, null);
        }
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

    private string Prefixed(string key) => _options.InstanceName + key;

    private string StripInstance(string key) =>
        key.StartsWith(_options.InstanceName, StringComparison.Ordinal)
            ? key[_options.InstanceName.Length..]
            : key;

    private sealed class RedisLockLease(IDatabase db, RedisKey key, string token) : IAsyncDisposable
    {
        private static readonly LuaScript Release = LuaScript.Prepare(
            """
            if redis.call('get', @key) == @token then
              return redis.call('del', @key)
            end
            return 0
            """);

        public async ValueTask DisposeAsync()
        {
            try
            {
                await db.ScriptEvaluateAsync(Release, new { key, token });
            }
            catch
            {
                // Lock TTL will expire.
            }
        }
    }

    private sealed class NoopLease : IAsyncDisposable
    {
        public static readonly NoopLease Instance = new();

        public ValueTask DisposeAsync() => ValueTask.CompletedTask;
    }
}
