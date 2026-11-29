using System.Net.Http.Json;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace SpstKniznica.Common.Auth;

public sealed class HttpLocalRoleLookup(
    HttpClient http,
    IMemoryCache cache,
    IOptions<RoleLookupOptions> options,
    ILogger<HttpLocalRoleLookup> logger) : ILocalRoleLookup
{
    public async Task<IReadOnlyList<string>> GetRolesAsync(
        string objectId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(objectId))
        {
            return [];
        }

        var oid = objectId.Trim();
        var cacheKey = $"local-roles:{oid}";
        if (cache.TryGetValue(cacheKey, out IReadOnlyList<string>? cached) && cached is not null)
        {
            return cached;
        }

        try
        {
            using var response = await http.GetAsync(
                $"api/internal/roles/{Uri.EscapeDataString(oid)}",
                cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning(
                    "Role lookup for {ObjectId} returned {Status}",
                    oid,
                    (int)response.StatusCode);
                return CacheEmpty(cacheKey);
            }

            var roles = await response.Content.ReadFromJsonAsync<string[]>(cancellationToken: cancellationToken)
                        ?? [];
            var normalized = roles
                .Where(static r => !string.IsNullOrWhiteSpace(r))
                .Select(static r => r.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(static r => r, StringComparer.OrdinalIgnoreCase)
                .ToArray();

            cache.Set(
                cacheKey,
                (IReadOnlyList<string>)normalized,
                TimeSpan.FromSeconds(Math.Clamp(options.Value.CacheSeconds, 5, 600)));

            return normalized;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or OperationCanceledException)
        {
            if (cancellationToken.IsCancellationRequested)
            {
                throw;
            }

            logger.LogWarning(ex, "Role lookup failed for {ObjectId}", oid);
            return CacheEmpty(cacheKey);
        }
    }

    private IReadOnlyList<string> CacheEmpty(string cacheKey)
    {
        IReadOnlyList<string> empty = [];
        // Short negative cache so a down RoleService does not stampede.
        cache.Set(cacheKey, empty, TimeSpan.FromSeconds(5));
        return empty;
    }
}
