using LogService.Data;
using LogService.DTOs;
using LogService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Export;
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
        var items = await Filter(query).ToListAsync(cancellationToken);
        var sorted = Sort(items, query.SortBy, query.IsDescending);
        var total = sorted.Count;
        var pageItems = sorted
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(Map)
            .ToList();

        return new PagedResult<ApplicationLogDto>
        {
            Items = pageItems,
            Page = query.Page,
            PageSize = query.PageSize,
            TotalCount = total,
        };
    }

    public async Task<ApplicationLogDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var item = await db.Logs.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        return item is null ? null : Map(item);
    }

    public async Task<IReadOnlyList<ApplicationLogDto>> ListForExportAsync(
        ApplicationLogQuery query,
        int take,
        CancellationToken cancellationToken = default)
    {
        query.Normalize();
        take = Math.Clamp(take, 1, ExportLimits.MaxTake);
        var items = await Filter(query).ToListAsync(cancellationToken);
        return items
            .OrderByDescending(x => x.OccurredAt)
            .Take(take)
            .Select(Map)
            .ToList();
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

    private static List<ApplicationLog> Sort(IReadOnlyList<ApplicationLog> items, string sortBy, bool desc)
    {
        Func<ApplicationLog, IComparable> key = sortBy.Trim().ToLowerInvariant() switch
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
