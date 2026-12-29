using AuthorService.DTOs;
using AuthorService.Exceptions;
using AuthorService.Interfaces;
using AuthorService.Models;
using FluentValidation;
using SpstKniznica.Caching;
using SpstKniznica.Common.Messaging;
using SpstKniznica.Common.Pagination;
using SpstKniznica.Common.Text;

namespace AuthorService.Services;

public class AuthorAppService(
    IUnitOfWork unitOfWork,
    IAppCache cache,
    IIntegrationEventPublisher eventPublisher,
    IRelationBookCountLookup relationBookCount,
    IValidator<CreateAuthorRequest> createValidator,
    IValidator<UpdateAuthorRequest> updateValidator,
    ILogger<AuthorAppService> logger) : IAuthorService
{
    public Task<PagedResult<AuthorDto>> SearchAsync(
        AuthorQueryFilter filter,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(filter);
        return cache.GetOrSetAsync(
            AuthorListCacheKey.Page(filter),
            async ct =>
            {
                logger.LogDebug(
                    "Searching authors. Page={Page}, PageSize={PageSize}, Search={Search}, IsActive={IsActive}",
                    filter.Page,
                    filter.PageSize,
                    filter.Search,
                    filter.IsActive);

                var result = await unitOfWork.Authors.FindAsync(filter, ct);
                return result.Map(Map);
            },
            AuthorListCacheKey.Ttl,
            cancellationToken);
    }

    public Task<CursorPage<AuthorDto>> SearchByCursorAsync(
        AuthorCursorFilter filter,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(filter);
        return cache.GetOrSetAsync(
            AuthorListCacheKey.Cursor(filter),
            async ct =>
            {
                logger.LogDebug(
                    "Cursor-searching authors. Limit={Limit}, Cursor={Cursor}, Search={Search}",
                    filter.Limit,
                    filter.Cursor,
                    filter.Search);

                var result = await unitOfWork.Authors.FindByCursorAsync(filter, ct);
                return result.Map(Map);
            },
            AuthorListCacheKey.Ttl,
            cancellationToken);
    }

    public async Task<AuthorDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var dto = await cache.GetOrSetAsync(
            CacheKeys.Author(id),
            async ct =>
            {
                var author = await GetRequiredAsync(id, tracked: false, ct);
                return Map(author);
            },
            TimeSpan.FromMinutes(10),
            cancellationToken);

        // Fresh count — do not mutate the cached AuthorDto instance.
        var bookCount = await relationBookCount.GetAuthorBookCountAsync(id, cancellationToken);
        return CloneWithBookCount(dto, bookCount ?? dto.BookCount);
    }

    public async Task<IReadOnlyList<AuthorDto>> GetByIdsAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken = default)
    {
        var distinct = ids.Where(id => id != Guid.Empty).Distinct().Take(100).ToArray();
        if (distinct.Length == 0)
        {
            return [];
        }

        var keys = distinct.Select(CacheKeys.Author).ToArray();
        var cached = await cache.GetManyAsync<AuthorDto>(keys, cancellationToken);
        var missing = distinct.Where(id => !cached.ContainsKey(CacheKeys.Author(id))).ToArray();
        var loaded = missing.Length == 0
            ? []
            : await unitOfWork.Authors.GetByIdsAsync(missing, cancellationToken);

        var toCache = new Dictionary<string, AuthorDto>(StringComparer.Ordinal);
        var byId = new Dictionary<Guid, AuthorDto>();
        foreach (var id in distinct)
        {
            if (cached.TryGetValue(CacheKeys.Author(id), out var hit))
            {
                byId[id] = hit;
            }
        }

        foreach (var author in loaded)
        {
            var dto = Map(author);
            byId[author.Id] = dto;
            toCache[CacheKeys.Author(author.Id)] = dto;
        }

        if (toCache.Count > 0)
        {
            await cache.SetManyAsync(toCache, TimeSpan.FromMinutes(10), cancellationToken);
        }

        return distinct.Where(byId.ContainsKey).Select(id => byId[id]).ToList();
    }

    public async Task<AuthorDto> CreateAsync(
        CreateAuthorRequest request,
        CancellationToken cancellationToken = default)
    {
        EnsureValid(await createValidator.ValidateAsync(request, cancellationToken));

        var name = StringNormalize.Required(request.Name);
        await EnsureUniqueNameAsync(name, null, cancellationToken);

        var now = DateTimeOffset.UtcNow;
        var author = new Author
        {
            Id = Guid.NewGuid(),
            Name = name,
            Biography = StringNormalize.Optional(request.Biography),
            Nationality = StringNormalize.Optional(request.Nationality),
            BirthYear = request.BirthYear,
            WikidataId = StringNormalize.Optional(request.WikidataId),
            ViafId = StringNormalize.Optional(request.ViafId),
            ProfileUrl = StringNormalize.Optional(request.ProfileUrl),
            IsActive = request.IsActive,
            CreatedAt = now,
            UpdatedAt = now
        };

        await unitOfWork.Authors.AddAsync(author, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        await eventPublisher.PublishAsync(
            new AuthorCreatedEvent(author.Id, author.Name, author.Nationality, author.IsActive),
            cancellationToken);

        var dto = Map(author);
        await cache.SetAsync(CacheKeys.Author(author.Id), dto, TimeSpan.FromMinutes(10), cancellationToken);
        await cache.RemoveByPrefixAsync(CacheKeys.AuthorListPrefix, cancellationToken);

        logger.LogInformation("Created author {AuthorId} named '{Name}'", author.Id, author.Name);
        return dto;
    }

    public async Task<AuthorDto> UpdateAsync(
        Guid id,
        UpdateAuthorRequest request,
        CancellationToken cancellationToken = default)
    {
        var context = new ValidationContext<UpdateAuthorRequest>(request);
        context.RootContextData["AuthorId"] = id;
        EnsureValid(await updateValidator.ValidateAsync(context, cancellationToken));

        var author = await GetRequiredAsync(id, tracked: true, cancellationToken);
        var name = StringNormalize.Required(request.Name);
        await EnsureUniqueNameAsync(name, id, cancellationToken);

        author.Name = name;
        author.Biography = StringNormalize.Optional(request.Biography);
        author.Nationality = StringNormalize.Optional(request.Nationality);
        author.BirthYear = request.BirthYear;
        author.WikidataId = StringNormalize.Optional(request.WikidataId);
        author.ViafId = StringNormalize.Optional(request.ViafId);
        author.ProfileUrl = StringNormalize.Optional(request.ProfileUrl);
        author.IsActive = request.IsActive;
        author.UpdatedAt = DateTimeOffset.UtcNow;

        unitOfWork.Authors.Update(author);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        await eventPublisher.PublishAsync(
            new AuthorUpdatedEvent(author.Id, author.Name, author.Nationality, author.IsActive),
            cancellationToken);

        var dto = Map(author);
        await cache.SetAsync(CacheKeys.Author(author.Id), dto, TimeSpan.FromMinutes(10), cancellationToken);
        await cache.RemoveByPrefixAsync(CacheKeys.AuthorListPrefix, cancellationToken);

        logger.LogInformation("Updated author {AuthorId} named '{Name}'", author.Id, author.Name);
        return dto;
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var author = await GetRequiredAsync(id, tracked: true, cancellationToken);
        unitOfWork.Authors.Remove(author);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        await eventPublisher.PublishAsync(new AuthorDeletedEvent(id), cancellationToken);
        await cache.RemoveAsync(CacheKeys.Author(id), cancellationToken);
        await cache.RemoveByPrefixAsync(CacheKeys.AuthorListPrefix, cancellationToken);
        logger.LogInformation("Deleted author {AuthorId} named '{Name}'", id, author.Name);
    }

    private async Task<Author> GetRequiredAsync(Guid id, bool tracked, CancellationToken cancellationToken)
    {
        var author = tracked
            ? await unitOfWork.Authors.GetTrackedByIdAsync(id, cancellationToken)
            : await unitOfWork.Authors.GetByIdAsync(id, cancellationToken);

        if (author is null)
        {
            logger.LogWarning("Author {AuthorId} was not found", id);
            throw new NotFoundException($"Author '{id}' was not found.");
        }

        return author;
    }

    private async Task EnsureUniqueNameAsync(string name, Guid? excludeId, CancellationToken cancellationToken)
    {
        if (await unitOfWork.Authors.NameExistsAsync(name, excludeId, cancellationToken))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Name"] = ["An author with this name already exists."]
            });
        }
    }

    private static AuthorDto Map(Author author) => new()
    {
        Id = author.Id,
        Name = author.Name,
        Biography = author.Biography,
        Nationality = author.Nationality,
        BirthYear = author.BirthYear,
        WikidataId = author.WikidataId,
        ViafId = author.ViafId,
        ProfileUrl = author.ProfileUrl,
        IsActive = author.IsActive,
        CreatedAt = author.CreatedAt,
        UpdatedAt = author.UpdatedAt
    };

    private static AuthorDto CloneWithBookCount(AuthorDto source, int bookCount) => new()
    {
        Id = source.Id,
        Name = source.Name,
        Biography = source.Biography,
        Nationality = source.Nationality,
        BirthYear = source.BirthYear,
        WikidataId = source.WikidataId,
        ViafId = source.ViafId,
        ProfileUrl = source.ProfileUrl,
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
