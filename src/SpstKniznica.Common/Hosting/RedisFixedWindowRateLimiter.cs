using System.Globalization;
using System.Threading.RateLimiting;
using StackExchange.Redis;

namespace SpstKniznica.Common.Hosting;

/// <summary>
/// Fixed-window limiter backed by one Redis Lua script (INCR + PEXPIRE).
/// Shared across process instances. A missing TTL is repaired inside the script
/// so a crashed EXPIRE cannot lock a key forever.
/// </summary>
internal sealed class RedisFixedWindowRateLimiter : RateLimiter
{
    private readonly IDatabase _db;
    private readonly string _key;
    private readonly int _permitLimit;
    private readonly TimeSpan _window;
    private readonly long _windowMs;
    private readonly bool _failClosed;
    private int _lastCount;

    private const string AcquireScript = """
        local current = redis.call('INCR', KEYS[1])
        local ttl = redis.call('PTTL', KEYS[1])
        if ttl < 0 then
          redis.call('PEXPIRE', KEYS[1], ARGV[1])
          ttl = tonumber(ARGV[1])
        end
        return current .. ':' .. ttl
        """;

    public RedisFixedWindowRateLimiter(
        IConnectionMultiplexer multiplexer,
        string partitionKey,
        int permitLimit,
        TimeSpan window,
        bool failClosed)
    {
        _db = multiplexer.GetDatabase();
        _key = "rl:" + partitionKey;
        _permitLimit = Math.Max(1, permitLimit);
        _window = window <= TimeSpan.Zero ? TimeSpan.FromSeconds(60) : window;
        _windowMs = Math.Max(1000, (long)_window.TotalMilliseconds);
        _failClosed = failClosed;
    }

    public override TimeSpan? IdleDuration => null;

    public override RateLimiterStatistics? GetStatistics()
        => new()
        {
            CurrentAvailablePermits = Math.Max(0, _permitLimit - _lastCount),
            CurrentQueuedCount = 0,
            TotalFailedLeases = 0,
            TotalSuccessfulLeases = 0,
        };

    protected override ValueTask<RateLimitLease> AcquireAsyncCore(
        int permitCount,
        CancellationToken cancellationToken)
    {
        if (permitCount > _permitLimit)
        {
            return ValueTask.FromResult<RateLimitLease>(new RedisLease(false, _window));
        }

        try
        {
            var raw = (string?)_db.ScriptEvaluate(
                AcquireScript,
                [_key],
                [_windowMs]);
            if (string.IsNullOrEmpty(raw))
            {
                throw new InvalidOperationException("Redis rate-limit script returned no value.");
            }

            var split = raw.Split(':', 2);
            var count = long.Parse(split[0], CultureInfo.InvariantCulture);
            var ttlMs = split.Length > 1
                ? long.Parse(split[1], CultureInfo.InvariantCulture)
                : _windowMs;
            _lastCount = (int)Math.Min(count, int.MaxValue);

            if (count > _permitLimit)
            {
                var retry = ttlMs > 0 ? TimeSpan.FromMilliseconds(ttlMs) : _window;
                return ValueTask.FromResult<RateLimitLease>(new RedisLease(false, retry));
            }

            return ValueTask.FromResult<RateLimitLease>(new RedisLease(true, TimeSpan.Zero));
        }
        catch (Exception) when (!_failClosed)
        {
            return ValueTask.FromResult<RateLimitLease>(new RedisLease(true, TimeSpan.Zero));
        }
        catch (Exception)
        {
            return ValueTask.FromResult<RateLimitLease>(new RedisLease(false, _window));
        }
    }

    protected override RateLimitLease AttemptAcquireCore(int permitCount)
        => AcquireAsyncCore(permitCount, CancellationToken.None).AsTask().GetAwaiter().GetResult();

    private sealed class RedisLease(bool isAcquired, TimeSpan retryAfter) : RateLimitLease
    {
        public override bool IsAcquired { get; } = isAcquired;

        public override IEnumerable<string> MetadataNames
            => retryAfter > TimeSpan.Zero ? [MetadataName.RetryAfter.Name] : [];

        public override bool TryGetMetadata(string metadataName, out object? metadata)
        {
            if (metadataName == MetadataName.RetryAfter.Name && retryAfter > TimeSpan.Zero)
            {
                metadata = retryAfter;
                return true;
            }

            metadata = null;
            return false;
        }
    }
}
