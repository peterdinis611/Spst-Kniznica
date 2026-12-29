using AdminService.Data;
using AdminService.DTOs;
using AdminService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Data;
using SpstKniznica.Common.Export;
using SpstKniznica.Common.Hosting;
using SpstKniznica.Common.Pagination;
using SpstKniznica.Common.Text;

namespace AdminService.Services;

public sealed class AuditLogService(AdminDbContext db, ILogger<AuditLogService> logger) : IAuditSink
{
    public async Task WriteAsync(AuditEntry entry, CancellationToken cancellationToken = default)
    {
        db.AuditLogs.Add(new AuditLog
        {
            Id = entry.Id == Guid.Empty ? Guid.NewGuid() : entry.Id,
            OccurredAt = entry.OccurredAt == default ? DateTimeOffset.UtcNow : entry.OccurredAt,
            Action = TruncateRequired(entry.Action, 120),
            EntityType = TruncateRequired(entry.EntityType, 80),
            EntityId = TruncateRequired(entry.EntityId, 200),
            ActorIdHash = Truncate(entry.ActorIdHash, 128),
            ActorEmail = Truncate(StringNormalize.EmailOrNull(entry.ActorEmail), 256),
            ActorName = Truncate(entry.ActorName, 200),
            Roles = TruncateRequired(entry.Roles, 256),
            DetailsJson = Truncate(entry.DetailsJson, 4000),
            SourceService = Truncate(entry.SourceService, 80),
        });

        await db.SaveChangesAsync(cancellationToken);
        logger.LogDebug("Stored audit {Action} {EntityType}/{EntityId}", entry.Action, entry.EntityType, entry.EntityId);
    }

    public async Task IngestAsync(IngestAuditRequest request, CancellationToken cancellationToken = default)
    {
        await WriteAsync(
            new AuditEntry
            {
                Id = request.Id is { } id && id != Guid.Empty ? id : Guid.NewGuid(),
                OccurredAt = request.OccurredAt ?? DateTimeOffset.UtcNow,
                Action = request.Action,
                EntityType = request.EntityType,
                EntityId = request.EntityId,
                ActorIdHash = request.ActorIdHash,
                ActorEmail = request.ActorEmail,
                ActorName = request.ActorName,
                Roles = request.Roles ?? string.Empty,
                DetailsJson = request.DetailsJson,
                SourceService = request.SourceService,
            },
            cancellationToken);
    }

    public async Task<PagedResult<AuditLogDto>> SearchAsync(
        AuditLogQuery query,
        CancellationToken cancellationToken = default)
    {
        query.Normalize();
        var q = Filter(query);
        var total = await q.CountAsync(cancellationToken);
        var sortKey = query.SortBy.Trim().ToLowerInvariant();
        var dateSort = sortKey is "" or "occurredat" or "id";

        if (!dateSort || db.Database.CanOrderByDateTimeOffset())
        {
            var ordered = ApplySqlSort(q, sortKey, query.IsDescending);
            var pageItems = await ordered
                .Skip((query.Page - 1) * query.PageSize)
                .Take(query.PageSize)
                .ToListAsync(cancellationToken);

            return new PagedResult<AuditLogDto>
            {
                Items = pageItems.Select(Map).ToList(),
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
                x.Action,
                x.EntityType,
                x.EntityId,
                x.ActorEmail,
                x.SourceService,
            })
            .ToListAsync(cancellationToken);
        var pageIds = SortKeys(
                keys.Select(x => new AuditSortKey(
                    x.Id,
                    x.OccurredAt,
                    x.Action,
                    x.EntityType,
                    x.EntityId,
                    x.ActorEmail,
                    x.SourceService)).ToList(),
                query.SortBy,
                query.IsDescending)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(x => x.Id)
            .ToList();

        return new PagedResult<AuditLogDto>
        {
            Items = await LoadMappedAsync(pageIds, cancellationToken),
            Page = query.Page,
            PageSize = query.PageSize,
            TotalCount = total,
        };
    }

    public Task<int> PurgeOlderThanAsync(int keepDays, CancellationToken cancellationToken = default)
    {
        var cutoff = DateTimeOffset.UtcNow.AddDays(-Math.Clamp(keepDays, 7, 3650));
        return OlderThanDelete.ByTimestampAsync(
            db,
            db.AuditLogs,
            (q, cut) => q.Where(x => x.OccurredAt < cut),
            x => x.OccurredAt,
            cutoff,
            cancellationToken);
    }

    public async Task<AuditLogDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var item = await db.AuditLogs.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        return item is null ? null : Map(item);
    }

    public async Task<IReadOnlyList<AuditLogDto>> GetByIdsAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken = default)
    {
        var distinct = ids.Where(id => id != Guid.Empty).Distinct().Take(100).ToArray();
        if (distinct.Length == 0)
        {
            return [];
        }

        var rows = await db.AuditLogs.AsNoTracking()
            .Where(x => distinct.Contains(x.Id))
            .ToListAsync(cancellationToken);
        var byId = rows.ToDictionary(x => x.Id, Map);
        return distinct.Where(byId.ContainsKey).Select(id => byId[id]).ToList();
    }

    public async Task<IReadOnlyList<AuditLogDto>> ListForExportAsync(
        AuditLogQuery query,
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

    private async Task<List<AuditLogDto>> LoadMappedAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var rows = await db.AuditLogs.AsNoTracking()
            .Where(x => ids.Contains(x.Id))
            .ToListAsync(cancellationToken);
        var byId = rows.ToDictionary(x => x.Id);
        return ids
            .Select(id => byId.TryGetValue(id, out var row) ? Map(row) : null)
            .Where(x => x is not null)
            .Cast<AuditLogDto>()
            .ToList();
    }

    private readonly record struct AuditSortKey(
        Guid Id,
        DateTimeOffset OccurredAt,
        string Action,
        string EntityType,
        string EntityId,
        string? ActorEmail,
        string? SourceService);

    private static List<AuditSortKey> SortKeys(IReadOnlyList<AuditSortKey> items, string sortBy, bool desc)
    {
        Func<AuditSortKey, IComparable> key = sortBy.Trim().ToLowerInvariant() switch
        {
            "action" => x => x.Action,
            "entitytype" => x => x.EntityType,
            "entityid" => x => x.EntityId,
            "actoremail" => x => x.ActorEmail ?? string.Empty,
            "sourceservice" => x => x.SourceService ?? string.Empty,
            _ => x => x.OccurredAt.UtcTicks,
        };

        return desc
            ? items.OrderByDescending(key).ToList()
            : items.OrderBy(key).ToList();
    }

    private IQueryable<AuditLog> Filter(AuditLogQuery query)
    {
        var q = db.AuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Action))
        {
            var action = query.Action.Trim();
            q = q.Where(x => x.Action == action);
        }

        if (!string.IsNullOrWhiteSpace(query.EntityType))
        {
            var type = query.EntityType.Trim();
            q = q.Where(x => x.EntityType == type);
        }

        if (!string.IsNullOrWhiteSpace(query.ActorEmail))
        {
            var email = StringNormalize.EmailOrNull(query.ActorEmail);
            if (email is not null)
            {
                q = q.Where(x => x.ActorEmail != null && x.ActorEmail.ToLower() == email);
            }
        }

        if (!string.IsNullOrWhiteSpace(query.SourceService))
        {
            var source = query.SourceService.Trim();
            q = q.Where(x => x.SourceService == source);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var search = query.Search;
            q = q.Where(x =>
                EF.Functions.Like(x.Action, $"%{search}%") ||
                EF.Functions.Like(x.EntityType, $"%{search}%") ||
                EF.Functions.Like(x.EntityId, $"%{search}%") ||
                (x.ActorEmail != null && EF.Functions.Like(x.ActorEmail, $"%{search}%")) ||
                (x.ActorName != null && EF.Functions.Like(x.ActorName, $"%{search}%")) ||
                (x.SourceService != null && EF.Functions.Like(x.SourceService, $"%{search}%")));
        }

        return q;
    }

    private static IQueryable<AuditLog> ApplySqlSort(IQueryable<AuditLog> query, string sortBy, bool desc)
        => sortBy switch
        {
            "action" => desc ? query.OrderByDescending(x => x.Action) : query.OrderBy(x => x.Action),
            "entitytype" => desc ? query.OrderByDescending(x => x.EntityType) : query.OrderBy(x => x.EntityType),
            "entityid" => desc ? query.OrderByDescending(x => x.EntityId) : query.OrderBy(x => x.EntityId),
            "actoremail" => desc
                ? query.OrderByDescending(x => x.ActorEmail)
                : query.OrderBy(x => x.ActorEmail),
            "sourceservice" => desc
                ? query.OrderByDescending(x => x.SourceService)
                : query.OrderBy(x => x.SourceService),
            _ => desc
                ? query.OrderByDescending(x => x.OccurredAt)
                : query.OrderBy(x => x.OccurredAt),
        };

    private static AuditLogDto Map(AuditLog x) => new()
    {
        Id = x.Id,
        OccurredAt = x.OccurredAt,
        Action = x.Action,
        EntityType = x.EntityType,
        EntityId = x.EntityId,
        ActorIdHash = x.ActorIdHash,
        ActorEmail = x.ActorEmail,
        ActorName = x.ActorName,
        Roles = x.Roles,
        DetailsJson = x.DetailsJson,
        SourceService = x.SourceService,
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
