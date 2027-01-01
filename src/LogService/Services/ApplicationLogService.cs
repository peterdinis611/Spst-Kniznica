using LogService.Data;
using LogService.DTOs;
using LogService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;
using SpstKniznica.Common.Export;
using SpstKniznica.Common.Hosting;
using SpstKniznica.Common.Pagination;

namespace LogService.Services;

public sealed class ApplicationLogService(LogDbContext db, ILogger<ApplicationLogService> logger)
{
    public async Task<int> IngestBatchAsync(
        IngestLogBatchRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.Entries.Count == 0)
        {
            return 0;
        }

        var take = Math.Min(request.Entries.Count, 200);
        for (var i = 0; i < take; i++)
        {
            var entry = request.Entries[i];
            db.Logs.Add(new ApplicationLog
            {
                Id = entry.Id is { } id && id != Guid.Empty ? id : Guid.NewGuid(),
                OccurredAt = entry.OccurredAt ?? DateTimeOffset.UtcNow,
                Level = TruncateRequired(entry.Level, 32),
                Message = TruncateRequired(entry.Message, 4000),
                SourceService = Truncate(entry.SourceService, 80),
                Category = Truncate(entry.Category, 256),
                TraceId = Truncate(entry.TraceId, 128),
                Exception = Truncate(entry.Exception, 8000),
                PropertiesJson = Truncate(entry.PropertiesJson, 4000),
            });
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogDebug("Ingested {Count} application log entries", take);
        return take;
    }

    public async Task<PagedResult<ApplicationLogDto>> SearchAsync(
        ApplicationLogQuery query,
        CancellationToken cancellationToken = default)
    {
        query.Normalize();
        var q = Filter(query);
        var total = await q.CountAsync(cancellationToken);
        var sortKey = query.SortBy.Trim().ToLowerInvariant();
        var dateSort = sortKey is "" or "occurredat" or "id";

        if (!dateSort || db.Database.CanOrderByDateTimeOffset())
        {
            var rows = await ApplySqlSort(q, sortKey, query.IsDescending)
                .Skip((query.Page - 1) * query.PageSize)
                .Take(query.PageSize)
                .ToListAsync(cancellationToken);

            return new PagedResult<ApplicationLogDto>
            {
                Items = rows.Select(Map).ToList(),
                Page = query.Page,
                PageSize = query.PageSize,
                TotalCount = total,
            };
        }

        var keys = await q
            .Select(x => new
            {
                x.Id,
                x.OccurredAt,
                x.Level,
                x.Message,
                x.SourceService,
                x.Category,
            })
            .ToListAsync(cancellationToken);
        var pageIds = SortKeys(
                keys.Select(x => new LogSortKey(
                    x.Id,
                    x.OccurredAt,
                    x.Level,
                    x.Message,
                    x.SourceService,
                    x.Category)).ToList(),
                query.SortBy,
                query.IsDescending)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(x => x.Id)
            .ToList();

        return new PagedResult<ApplicationLogDto>
        {
            Items = await LoadMappedAsync(pageIds, cancellationToken),
            Page = query.Page,
            PageSize = query.PageSize,
            TotalCount = total,
        };
    }

    public async Task<bool> DeleteByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        if (id == Guid.Empty)
        {
            return false;
        }

        var deleted = await db.Logs.Where(x => x.Id == id).ExecuteDeleteAsync(cancellationToken);
        return deleted > 0;
    }

    public async Task<int> DeleteByIdsAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken = default)
    {
        var distinct = ids.Where(id => id != Guid.Empty).Distinct().Take(200).ToArray();
        if (distinct.Length == 0)
        {
            return 0;
        }

        return await db.Logs.Where(x => distinct.Contains(x.Id)).ExecuteDeleteAsync(cancellationToken);
    }

    public Task<int> PurgeOlderThanAsync(int keepDays, CancellationToken cancellationToken = default)
    {
        var cutoff = DateTimeOffset.UtcNow.AddDays(-Math.Clamp(keepDays, 7, 3650));
        return OlderThanDelete.ByTimestampAsync(
            db,
            db.Logs,
            (q, cut) => q.Where(x => x.OccurredAt < cut),
            x => x.OccurredAt,
            cutoff,
            cancellationToken);
    }

    public async Task<ApplicationLogStatsDto> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var since = DateTimeOffset.UtcNow.AddHours(-24);
        int lastDay;
        int errors;
        if (db.Database.CanOrderByDateTimeOffset())
        {
            lastDay = await db.Logs.CountAsync(x => x.OccurredAt >= since, cancellationToken);
            errors = await db.Logs.CountAsync(
                x => x.OccurredAt >= since && (x.Level == "Error" || x.Level == "Fatal"),
                cancellationToken);
        }
        else
        {
            var rows = await db.Logs.AsNoTracking()
                .Select(x => new { x.OccurredAt, x.Level })
                .ToListAsync(cancellationToken);
            lastDay = rows.Count(x => x.OccurredAt >= since);
            errors = rows.Count(x =>
                x.OccurredAt >= since &&
                (string.Equals(x.Level, "Error", StringComparison.OrdinalIgnoreCase) ||
                 string.Equals(x.Level, "Fatal", StringComparison.OrdinalIgnoreCase)));
        }

        return new ApplicationLogStatsDto
        {
            Total = await db.Logs.CountAsync(cancellationToken),
            Last24Hours = lastDay,
            ErrorsLast24Hours = errors,
        };
    }

    public async Task<ApplicationLogDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var item = await db.Logs.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        return item is null ? null : Map(item);
    }

    public async Task<IReadOnlyList<ApplicationLogDto>> GetByIdsAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken = default)
    {
        var distinct = ids.Where(id => id != Guid.Empty).Distinct().Take(100).ToArray();
        if (distinct.Length == 0)
        {
            return [];
        }

        var rows = await db.Logs.AsNoTracking()
            .Where(x => distinct.Contains(x.Id))
            .ToListAsync(cancellationToken);
        var byId = rows.ToDictionary(x => x.Id, Map);
        return distinct.Where(byId.ContainsKey).Select(id => byId[id]).ToList();
    }

    public async Task<IReadOnlyList<ApplicationLogDto>> ListForExportAsync(
        ApplicationLogQuery query,
        int take,
        CancellationToken cancellationToken = default)
    {
        query.Normalize();
        take = Math.Clamp(take, 1, ExportLimits.MaxTake);
        var q = Filter(query);

        if (db.Database.CanOrderByDateTimeOffset())
        {
            var rows = await q
                .OrderByDescending(x => x.OccurredAt)
                .Take(take)
                .ToListAsync(cancellationToken);
            return rows.Select(Map).ToList();
        }

        var keys = await q
            .Select(x => new { x.Id, x.OccurredAt })
            .ToListAsync(cancellationToken);
        var pageIds = keys
            .OrderByDescending(x => x.OccurredAt)
            .Take(take)
            .Select(x => x.Id)
            .ToList();
        return await LoadMappedAsync(pageIds, cancellationToken);
    }

    private IQueryable<ApplicationLog> Filter(ApplicationLogQuery query)
    {
        var q = db.Logs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Level))
        {
            var level = query.Level.Trim();
            q = q.Where(x => x.Level == level);
        }

        if (!string.IsNullOrWhiteSpace(query.SourceService))
        {
            var source = query.SourceService.Trim();
            q = q.Where(x => x.SourceService == source);
        }

        if (!string.IsNullOrWhiteSpace(query.TraceId))
        {
            var trace = query.TraceId.Trim();
            q = q.Where(x => x.TraceId == trace);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var search = query.Search;
            q = q.Where(x =>
                EF.Functions.Like(x.Message, $"%{search}%") ||
                (x.Category != null && EF.Functions.Like(x.Category, $"%{search}%")) ||
                (x.SourceService != null && EF.Functions.Like(x.SourceService, $"%{search}%")) ||
                (x.Exception != null && EF.Functions.Like(x.Exception, $"%{search}%")));
        }

        return q;
    }

    private async Task<List<ApplicationLogDto>> LoadMappedAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var rows = await db.Logs.AsNoTracking()
            .Where(x => ids.Contains(x.Id))
            .ToListAsync(cancellationToken);
        var byId = rows.ToDictionary(x => x.Id);
        return ids
            .Select(id => byId.TryGetValue(id, out var row) ? Map(row) : null)
            .Where(x => x is not null)
            .Cast<ApplicationLogDto>()
            .ToList();
    }

    private static IQueryable<ApplicationLog> ApplySqlSort(
        IQueryable<ApplicationLog> query,
        string sortBy,
        bool desc)
        => sortBy switch
        {
            "level" => desc ? query.OrderByDescending(x => x.Level) : query.OrderBy(x => x.Level),
            "message" => desc ? query.OrderByDescending(x => x.Message) : query.OrderBy(x => x.Message),
            "sourceservice" => desc
                ? query.OrderByDescending(x => x.SourceService)
                : query.OrderBy(x => x.SourceService),
            "category" => desc
                ? query.OrderByDescending(x => x.Category)
                : query.OrderBy(x => x.Category),
            _ => desc
                ? query.OrderByDescending(x => x.OccurredAt)
                : query.OrderBy(x => x.OccurredAt),
        };

    private readonly record struct LogSortKey(
        Guid Id,
        DateTimeOffset OccurredAt,
        string Level,
        string Message,
        string? SourceService,
        string? Category);

    private static List<LogSortKey> SortKeys(IReadOnlyList<LogSortKey> items, string sortBy, bool desc)
    {
        Func<LogSortKey, IComparable> key = sortBy.Trim().ToLowerInvariant() switch
        {
            "level" => x => x.Level,
            "message" => x => x.Message,
            "sourceservice" => x => x.SourceService ?? string.Empty,
            "category" => x => x.Category ?? string.Empty,
            _ => x => x.OccurredAt.UtcTicks,
        };

        return desc
            ? items.OrderByDescending(key).ToList()
            : items.OrderBy(key).ToList();
    }

    private static ApplicationLogDto Map(ApplicationLog x) => new()
    {
        Id = x.Id,
        OccurredAt = x.OccurredAt,
        Level = x.Level,
        Message = x.Message,
        SourceService = x.SourceService,
        Category = x.Category,
        TraceId = x.TraceId,
        Exception = x.Exception,
        PropertiesJson = x.PropertiesJson,
    };

    private static string TruncateRequired(string? value, int max)
    {
        if (string.IsNullOrEmpty(value)) return string.Empty;
        return value.Length <= max ? value : value[..max];
    }

    private static string? Truncate(string? value, int max)
    {
        if (string.IsNullOrEmpty(value)) return value;
        return value.Length <= max ? value : value[..max];
    }
}
