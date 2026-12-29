using CategoryService.DTOs;
using CategoryService.Exceptions;
using CategoryService.Interfaces;
using CategoryService.Models;
using FluentValidation;
using SpstKniznica.Caching;
using SpstKniznica.Common.Messaging;
using SpstKniznica.Common.Pagination;
using SpstKniznica.Common.Text;

namespace CategoryService.Services;

public class CategoryAppService(
    IUnitOfWork unitOfWork,
    IAppCache cache,
    IIntegrationEventPublisher eventPublisher,
    IRelationBookCountLookup relationBookCount,
    IValidator<CreateCategoryRequest> createValidator,
    IValidator<UpdateCategoryRequest> updateValidator,
    ILogger<CategoryAppService> logger) : ICategoryService
{
    public Task<PagedResult<CategoryDto>> SearchAsync(
        CategoryQueryFilter filter,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(filter);
        return cache.GetOrSetAsync(
            CategoryListCacheKey.Page(filter),
            async ct =>
            {
                logger.LogDebug(
                    "Searching categories. Page={Page}, PageSize={PageSize}, Search={Search}, IsActive={IsActive}",
                    filter.Page,
                    filter.PageSize,
                    filter.Search,
                    filter.IsActive);

                var result = await unitOfWork.Categories.FindAsync(filter, ct);
                return result.Map(Map);
            },
            CategoryListCacheKey.Ttl,
            cancellationToken);
    }

    public Task<CursorPage<CategoryDto>> SearchByCursorAsync(
        CategoryCursorFilter filter,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(filter);
        return cache.GetOrSetAsync(
            CategoryListCacheKey.Cursor(filter),
            async ct =>
            {
                logger.LogDebug(
                    "Cursor-searching categories. Limit={Limit}, Cursor={Cursor}, Search={Search}",
                    filter.Limit,
                    filter.Cursor,
                    filter.Search);

                var result = await unitOfWork.Categories.FindByCursorAsync(filter, ct);
                return result.Map(Map);
            },
            CategoryListCacheKey.Ttl,
            cancellationToken);
    }

    public async Task<CategoryDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var dto = await cache.GetOrSetAsync(
            CacheKeys.Category(id),
            async ct =>
            {
                var category = await GetRequiredAsync(id, tracked: false, ct);
                return Map(category);
            },
            TimeSpan.FromMinutes(10),
            cancellationToken);

        var bookCount = await relationBookCount.GetCategoryBookCountAsync(id, cancellationToken);
        return CloneWithBookCount(dto, bookCount ?? dto.BookCount);
    }

    public async Task<IReadOnlyList<CategoryDto>> GetByIdsAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken = default)
    {
        var distinct = ids.Where(id => id != Guid.Empty).Distinct().Take(100).ToArray();
        if (distinct.Length == 0)
        {
            return [];
        }

        var keys = distinct.Select(CacheKeys.Category).ToArray();
        var cached = await cache.GetManyAsync<CategoryDto>(keys, cancellationToken);
        var missing = distinct.Where(id => !cached.ContainsKey(CacheKeys.Category(id))).ToArray();
        var loaded = missing.Length == 0
            ? []
            : await unitOfWork.Categories.GetByIdsAsync(missing, cancellationToken);

        var toCache = new Dictionary<string, CategoryDto>(StringComparer.Ordinal);
        var byId = new Dictionary<Guid, CategoryDto>();
        foreach (var id in distinct)
        {
            if (cached.TryGetValue(CacheKeys.Category(id), out var hit))
            {
                byId[id] = hit;
            }
        }

        foreach (var category in loaded)
        {
            var dto = Map(category);
            byId[category.Id] = dto;
            toCache[CacheKeys.Category(category.Id)] = dto;
        }

        if (toCache.Count > 0)
        {
            await cache.SetManyAsync(toCache, TimeSpan.FromMinutes(10), cancellationToken);
        }

        return distinct.Where(byId.ContainsKey).Select(id => byId[id]).ToList();
    }

    public async Task<CategoryDto> CreateAsync(
        CreateCategoryRequest request,
        CancellationToken cancellationToken = default)
    {
        EnsureValid(await createValidator.ValidateAsync(request, cancellationToken));

        var name = StringNormalize.Required(request.Name);
        await EnsureUniqueNameAsync(name, null, cancellationToken);

        var now = DateTimeOffset.UtcNow;
        var category = new Category
        {
            Id = Guid.NewGuid(),
            Name = name,
            Description = StringNormalize.Optional(request.Description),
            Color = StringNormalize.Optional(request.Color),
            IsActive = request.IsActive,
            CreatedAt = now,
            UpdatedAt = now
        };

        await unitOfWork.Categories.AddAsync(category, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        await eventPublisher.PublishAsync(
            new CategoryCreatedEvent(category.Id, category.Name, category.Description, category.IsActive),
            cancellationToken);

        var dto = Map(category);
        await cache.SetAsync(CacheKeys.Category(category.Id), dto, TimeSpan.FromMinutes(10), cancellationToken);
        await cache.RemoveByPrefixAsync(CacheKeys.CategoryListPrefix, cancellationToken);

        logger.LogInformation("Created category {CategoryId} named '{Name}'", category.Id, category.Name);
        return dto;
    }

    public async Task<CategoryDto> UpdateAsync(
        Guid id,
        UpdateCategoryRequest request,
        CancellationToken cancellationToken = default)
    {
        var context = new ValidationContext<UpdateCategoryRequest>(request);
        context.RootContextData["CategoryId"] = id;
        EnsureValid(await updateValidator.ValidateAsync(context, cancellationToken));

        var category = await GetRequiredAsync(id, tracked: true, cancellationToken);
        var name = StringNormalize.Required(request.Name);
        await EnsureUniqueNameAsync(name, id, cancellationToken);

        category.Name = name;
        category.Description = StringNormalize.Optional(request.Description);
        category.Color = StringNormalize.Optional(request.Color);
        category.IsActive = request.IsActive;
        category.UpdatedAt = DateTimeOffset.UtcNow;

        unitOfWork.Categories.Update(category);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        await eventPublisher.PublishAsync(
            new CategoryUpdatedEvent(category.Id, category.Name, category.Description, category.IsActive),
            cancellationToken);

        var dto = Map(category);
        await cache.SetAsync(CacheKeys.Category(category.Id), dto, TimeSpan.FromMinutes(10), cancellationToken);
        await cache.RemoveByPrefixAsync(CacheKeys.CategoryListPrefix, cancellationToken);

        logger.LogInformation("Updated category {CategoryId} named '{Name}'", category.Id, category.Name);
        return dto;
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var category = await GetRequiredAsync(id, tracked: true, cancellationToken);
        unitOfWork.Categories.Remove(category);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        await eventPublisher.PublishAsync(new CategoryDeletedEvent(id), cancellationToken);
        await cache.RemoveAsync(CacheKeys.Category(id), cancellationToken);
        await cache.RemoveByPrefixAsync(CacheKeys.CategoryListPrefix, cancellationToken);
        logger.LogInformation("Deleted category {CategoryId} named '{Name}'", id, category.Name);
    }

    private async Task<Category> GetRequiredAsync(Guid id, bool tracked, CancellationToken cancellationToken)
    {
        var category = tracked
            ? await unitOfWork.Categories.GetTrackedByIdAsync(id, cancellationToken)
            : await unitOfWork.Categories.GetByIdAsync(id, cancellationToken);

        if (category is null)
        {
            logger.LogWarning("Category {CategoryId} was not found", id);
            throw new NotFoundException($"Category '{id}' was not found.");
        }

        return category;
    }

    private async Task EnsureUniqueNameAsync(string name, Guid? excludeId, CancellationToken cancellationToken)
    {
        if (await unitOfWork.Categories.NameExistsAsync(name, excludeId, cancellationToken))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Name"] = ["A category with this name already exists."]
            });
        }
    }

    private static CategoryDto Map(Category category) => new()
    {
        Id = category.Id,
        Name = category.Name,
        Description = category.Description,
        Color = category.Color,
        IsActive = category.IsActive,
        CreatedAt = category.CreatedAt,
        UpdatedAt = category.UpdatedAt
    };

    private static CategoryDto CloneWithBookCount(CategoryDto source, int bookCount) => new()
    {
        Id = source.Id,
        Name = source.Name,
        Description = source.Description,
        Color = source.Color,
        IsActive = source.IsActive,
        BookCount = bookCount,
        CreatedAt = source.CreatedAt,
        UpdatedAt = source.UpdatedAt
    };

    private static void EnsureValid(FluentValidation.Results.ValidationResult validation)
    {
        if (!validation.IsValid)
        {
            throw new AppValidationException(validation.ToDictionary());
        }
    }
}
