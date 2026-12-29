using System.Net;
using System.Net.Http.Json;
using BookService.Interfaces;
using SpstKniznica.Caching;

namespace BookService.Services;

public sealed class CategoryLookupClient(
    HttpClient httpClient,
    IAppCache cache,
    ILogger<CategoryLookupClient> logger) : ICategoryLookup
{
    private const int ChunkSize = 100;

    public async Task<CategoryLookupResult?> GetByIdAsync(Guid categoryId, CancellationToken cancellationToken = default)
    {
        var cacheKey = CacheKeys.Category(categoryId);
        var cached = await cache.GetAsync<CategoryCacheDto>(cacheKey, cancellationToken);
        if (cached is not null)
        {
            return new CategoryLookupResult(cached.Id, cached.Name, cached.IsActive);
        }

        try
        {
            using var response = await httpClient.GetAsync($"api/categories/{categoryId}", cancellationToken);
            if (response.StatusCode == HttpStatusCode.NotFound)
            {
                return null;
            }

            response.EnsureSuccessStatusCode();
            var dto = await response.Content.ReadFromJsonAsync<CategoryCacheDto>(cancellationToken);
            if (dto is null)
            {
                return null;
            }

            // Same key/shape as CategoryService so all services share one Redis entry.
            await cache.SetAsync(cacheKey, dto, TimeSpan.FromMinutes(10), cancellationToken);
            return new CategoryLookupResult(dto.Id, dto.Name, dto.IsActive);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            logger.LogError(ex, "Failed to resolve category {CategoryId} from CategoryService", categoryId);
            throw;
        }
    }

    public async Task<IReadOnlyDictionary<Guid, CategoryLookupResult>> GetByIdsAsync(
        IReadOnlyCollection<Guid> categoryIds,
        CancellationToken cancellationToken = default)
    {
        var distinct = categoryIds.Where(id => id != Guid.Empty).Distinct().ToArray();
        var result = new Dictionary<Guid, CategoryLookupResult>();
        if (distinct.Length == 0)
        {
            return result;
        }

        var keys = distinct.Select(CacheKeys.Category).ToArray();
        var cached = await cache.GetManyAsync<CategoryCacheDto>(keys, cancellationToken);
        var missing = new List<Guid>();
        foreach (var id in distinct)
        {
            if (cached.TryGetValue(CacheKeys.Category(id), out var dto))
            {
                result[id] = new CategoryLookupResult(dto.Id, dto.Name, dto.IsActive);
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
                using var response = await httpClient.GetAsync($"api/categories?{query}", cancellationToken);
                response.EnsureSuccessStatusCode();
                var page = await response.Content.ReadFromJsonAsync<CategoryPageDto>(cancellationToken);
                var toCache = new Dictionary<string, CategoryCacheDto>(StringComparer.Ordinal);
                foreach (var dto in page?.Items ?? [])
                {
                    result[dto.Id] = new CategoryLookupResult(dto.Id, dto.Name, dto.IsActive);
                    toCache[CacheKeys.Category(dto.Id)] = dto;
                }

                if (toCache.Count > 0)
                {
                    await cache.SetManyAsync(toCache, TimeSpan.FromMinutes(10), cancellationToken);
                }
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
            {
                logger.LogError(ex, "Failed to resolve {Count} categories from CategoryService", chunk.Length);
                throw;
            }
        }

        return result;
    }

    private sealed class CategoryPageDto
    {
        public List<CategoryCacheDto> Items { get; set; } = [];
    }

    private sealed class CategoryCacheDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? Color { get; set; }
        public bool IsActive { get; set; }
        public DateTimeOffset CreatedAt { get; set; }
        public DateTimeOffset UpdatedAt { get; set; }
    }
}
