using System.Text.Json;

namespace SpstKniznica.Caching;

public sealed record CacheKeyPage(
    IReadOnlyList<string> Keys,
    bool Truncated,
    int Take);

public sealed record CacheEntrySnapshot(
    string Key,
    bool Found,
    JsonElement? Value,
    int? TtlSeconds,
    int? SizeBytes);

public sealed record CachePrefixCount(string Prefix, int Count);

public sealed record CacheStats(
    bool Enabled,
    string Backend,
    string InstanceName,
    int DefaultTtlSeconds,
    int KeyCount,
    bool KeyCountTruncated,
    long Hits,
    long Misses,
    double? HitRate,
    double? PingMs,
    string? UsedMemory,
    int? ConnectedClients,
    IReadOnlyList<CachePrefixCount> Prefixes);

public static class CacheInvalidationScopes
{
    public static readonly IReadOnlyDictionary<string, string[]> Prefixes =
        new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
        {
            ["books"] = [CacheKeys.BookPrefix, CacheKeys.BookListPrefix],
            ["authors"] = [CacheKeys.AuthorPrefix, CacheKeys.AuthorListPrefix],
            ["categories"] = [CacheKeys.CategoryPrefix, CacheKeys.CategoryListPrefix],
            ["relations"] = [CacheKeys.RelationPrefix],
            ["bookings"] = [CacheKeys.BookingPrefix]
        };

    public static IReadOnlyList<string> Resolve(IEnumerable<string>? scopes)
    {
        var selected = (scopes ?? [])
            .Select(scope => scope.Trim())
            .Where(scope => scope.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (selected.Count == 0)
        {
            throw new ArgumentException("At least one invalidation scope is required.");
        }

        var prefixes = new List<string>();
        foreach (var scope in selected)
        {
            if (scope.Equals("catalog", StringComparison.OrdinalIgnoreCase))
            {
                prefixes.AddRange(Prefixes["books"]);
                prefixes.AddRange(Prefixes["authors"]);
                prefixes.AddRange(Prefixes["categories"]);
                prefixes.AddRange(Prefixes["relations"]);
                continue;
            }

            if (!Prefixes.TryGetValue(scope, out var mapped))
            {
                throw new ArgumentException(
                    $"Unknown cache scope '{scope}'. Use books, authors, categories, relations, bookings, or catalog.");
            }

            prefixes.AddRange(mapped);
        }

        return prefixes.Distinct(StringComparer.Ordinal).ToList();
    }
}
