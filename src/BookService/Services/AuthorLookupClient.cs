using System.Net;
using System.Net.Http.Json;
using BookService.Interfaces;
using SpstKniznica.Caching;

namespace BookService.Services;

public sealed class AuthorLookupClient(
    HttpClient httpClient,
    IAppCache cache,
    ILogger<AuthorLookupClient> logger) : IAuthorLookup
{
    private const int ChunkSize = 100;

    public async Task<AuthorLookupResult?> GetByIdAsync(Guid authorId, CancellationToken cancellationToken = default)
    {
        var cacheKey = CacheKeys.Author(authorId);
        var cached = await cache.GetAsync<AuthorCacheDto>(cacheKey, cancellationToken);
        if (cached is not null)
        {
            return new AuthorLookupResult(cached.Id, cached.Name, cached.IsActive);
        }

        try
        {
            using var response = await httpClient.GetAsync($"api/authors/{authorId}", cancellationToken);
            if (response.StatusCode == HttpStatusCode.NotFound)
            {
                return null;
            }

            response.EnsureSuccessStatusCode();
            var dto = await response.Content.ReadFromJsonAsync<AuthorCacheDto>(cancellationToken);
            if (dto is null)
            {
                return null;
            }

            await cache.SetAsync(cacheKey, dto, TimeSpan.FromMinutes(10), cancellationToken);
            return new AuthorLookupResult(dto.Id, dto.Name, dto.IsActive);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            logger.LogError(ex, "Failed to resolve author {AuthorId} from AuthorService", authorId);
            throw;
        }
    }

    public async Task<IReadOnlyDictionary<Guid, AuthorLookupResult>> GetByIdsAsync(
        IReadOnlyCollection<Guid> authorIds,
        CancellationToken cancellationToken = default)
    {
        var distinct = authorIds.Where(id => id != Guid.Empty).Distinct().ToArray();
        var result = new Dictionary<Guid, AuthorLookupResult>();
        if (distinct.Length == 0)
        {
            return result;
        }

        var keys = distinct.Select(CacheKeys.Author).ToArray();
        var cached = await cache.GetManyAsync<AuthorCacheDto>(keys, cancellationToken);
        var missing = new List<Guid>();
        foreach (var id in distinct)
        {
            if (cached.TryGetValue(CacheKeys.Author(id), out var dto))
            {
                result[id] = new AuthorLookupResult(dto.Id, dto.Name, dto.IsActive);
                continue;
            }

            missing.Add(id);
        }

        for (var offset = 0; offset < missing.Count; offset += ChunkSize)
        {
            var chunk = missing.Skip(offset).Take(ChunkSize).ToArray();
            try
            {
                var query = string.Join("&", chunk.Select(id => $"ids={id:D}"));
                using var response = await httpClient.GetAsync($"api/authors?{query}", cancellationToken);
                response.EnsureSuccessStatusCode();
                var page = await response.Content.ReadFromJsonAsync<AuthorPageDto>(cancellationToken);
                var toCache = new Dictionary<string, AuthorCacheDto>(StringComparer.Ordinal);
                foreach (var dto in page?.Items ?? [])
                {
                    result[dto.Id] = new AuthorLookupResult(dto.Id, dto.Name, dto.IsActive);
                    toCache[CacheKeys.Author(dto.Id)] = dto;
                }

                if (toCache.Count > 0)
                {
                    await cache.SetManyAsync(toCache, TimeSpan.FromMinutes(10), cancellationToken);
                }
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
            {
                logger.LogError(ex, "Failed to resolve {Count} authors from AuthorService", chunk.Length);
                throw;
            }
        }

        return result;
    }

    private sealed class AuthorPageDto
    {
        public List<AuthorCacheDto> Items { get; set; } = [];
    }

    private sealed class AuthorCacheDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Biography { get; set; }
        public string? Nationality { get; set; }
        public int? BirthYear { get; set; }
        public bool IsActive { get; set; }
        public DateTimeOffset CreatedAt { get; set; }
        public DateTimeOffset UpdatedAt { get; set; }
    }
}
