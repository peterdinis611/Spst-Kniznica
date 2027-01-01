using System.Text.RegularExpressions;

namespace SpstKniznica.Caching;

/// <summary>
/// Shared key/pattern rules for catalog caches and the CacheService admin API.
/// </summary>
public static partial class CacheKeyRules
{
    public const int MaxKeyLength = 256;
    public const int MaxPatternLength = 128;
    public const int MaxPrefixLength = 64;
    public const int MaxPayloadChars = 256 * 1024;
    public const int MinTtlSeconds = 1;
    public const int MaxTtlSeconds = 7 * 24 * 60 * 60;
    public const string FillLockPrefix = "lock:fill:";

    public static string NormalizeKey(string? key)
    {
        var value = (key ?? string.Empty).Trim();
        if (value.Length == 0)
        {
            throw new ArgumentException("Cache key is required.", nameof(key));
        }

        if (value.Length > MaxKeyLength)
        {
            throw new ArgumentException($"Cache key must be at most {MaxKeyLength} characters.", nameof(key));
        }

        if (value.StartsWith(FillLockPrefix, StringComparison.Ordinal))
        {
            throw new ArgumentException("Internal fill-lock keys cannot be written or deleted through the admin API.", nameof(key));
        }

        if (!KeyRegex().IsMatch(value))
        {
            throw new ArgumentException("Cache key may contain letters, digits, colon, underscore, dash, dot, and slash.", nameof(key));
        }

        return value;
    }

    public static string? NormalizePattern(string? pattern)
    {
        if (string.IsNullOrWhiteSpace(pattern) || pattern.Trim() == "*")
        {
            return null;
        }

        var value = pattern.Trim();
        if (value.Length > MaxPatternLength)
        {
            throw new ArgumentException($"Cache pattern must be at most {MaxPatternLength} characters.", nameof(pattern));
        }

        if (!PatternRegex().IsMatch(value))
        {
            throw new ArgumentException("Cache pattern may contain letters, digits, colon, underscore, dash, dot, slash, star, and question mark.", nameof(pattern));
        }

        return value;
    }

    public static string NormalizePrefix(string? prefix)
    {
        var value = (prefix ?? string.Empty).Trim();
        if (value.Length < 3)
        {
            throw new ArgumentException("Cache prefix must be at least 3 characters.", nameof(prefix));
        }

        if (value.Length > MaxPrefixLength)
        {
            throw new ArgumentException($"Cache prefix must be at most {MaxPrefixLength} characters.", nameof(prefix));
        }

        if (value.Contains('*', StringComparison.Ordinal) || value.Contains('?', StringComparison.Ordinal))
        {
            throw new ArgumentException("Cache prefix cannot contain wildcards.", nameof(prefix));
        }

        if (!KeyRegex().IsMatch(value))
        {
            throw new ArgumentException("Cache prefix may contain letters, digits, colon, underscore, dash, dot, and slash.", nameof(prefix));
        }

        return value;
    }

    public static TimeSpan? NormalizeTtl(int? ttlSeconds, int defaultTtlSeconds)
    {
        if (ttlSeconds is null)
        {
            return TimeSpan.FromSeconds(Math.Clamp(defaultTtlSeconds, MinTtlSeconds, MaxTtlSeconds));
        }

        if (ttlSeconds < MinTtlSeconds || ttlSeconds > MaxTtlSeconds)
        {
            throw new ArgumentOutOfRangeException(
                nameof(ttlSeconds),
                $"TTL must be between {MinTtlSeconds} and {MaxTtlSeconds} seconds.");
        }

        return TimeSpan.FromSeconds(ttlSeconds.Value);
    }

    public static bool IsFillLock(string key) =>
        key.StartsWith(FillLockPrefix, StringComparison.Ordinal);

    [GeneratedRegex("^[A-Za-z0-9:_\\-./]+$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 250)]
    private static partial Regex KeyRegex();

    [GeneratedRegex("^[A-Za-z0-9:_\\-./?*]+$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 250)]
    private static partial Regex PatternRegex();
}
