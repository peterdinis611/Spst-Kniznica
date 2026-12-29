using AnalyticsService.Data;
using AnalyticsService.DTOs;
using AnalyticsService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;
using SpstKniznica.Common.Errors;
using SpstKniznica.Common.Text;

namespace AnalyticsService.Services;

public sealed class WebAnalyticsService(AnalyticsDbContext db)
{
    private static readonly HashSet<string> Kinds = new(StringComparer.OrdinalIgnoreCase)
    {
        "page_view", "search", "book_view",
    };

    public async Task IngestAsync(
        AnalyticsIngestRequest request,
        CancellationToken cancellationToken)
    {
        var path = SanitizePath(request.Path);
        if (path is null)
        {
            throw AppValidationException.ForField("path", "Neplatná cesta.");
        }

        var kind = NormalizeKind(request.Kind, path, request.Query, request.BookId);
        var bookId = SanitizeBookId(request.BookId) ?? BookIdFromPath(path);

        db.Events.Add(new AnalyticsEvent
        {
            Id = Guid.NewGuid(),
            Kind = kind,
            Path = path,
            Query = Sanitize(request.Query, 120),
            BookId = bookId,
            ReferrerHost = SanitizeHost(request.ReferrerHost),
            VisitorKey = Sanitize(request.VisitorKey, 64),
            Source = string.Equals(request.Source, "admin", StringComparison.OrdinalIgnoreCase)
                ? "admin"
                : "web",
            OccurredAt = DateTimeOffset.UtcNow,
        });
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task<AnalyticsSummaryDto> SummarizeAsync(
        int days,
        CancellationToken cancellationToken)
    {
        var window = Math.Clamp(days, 1, 90);
        var since = DateTimeOffset.UtcNow.AddDays(-window);
        var rows = await LoadSinceAsync(since, cancellationToken);
        var web = rows.Where(x => x.Source != "admin").ToList();

        return new AnalyticsSummaryDto
        {
            Days = window,
            PageViews = web.Count(x => x.Kind == "page_view" || x.Kind == "book_view" || x.Kind == "search"),
            UniqueVisitors = web
                .Select(x => x.VisitorKey)
                .Where(x => !string.IsNullOrWhiteSpace(x))
                .Distinct(StringComparer.Ordinal)
                .Count(),
            Searches = web.Count(x => x.Kind == "search" || !string.IsNullOrWhiteSpace(x.Query)),
            BookViews = web.Count(x => x.Kind == "book_view" || !string.IsNullOrWhiteSpace(x.BookId)),
            TopPaths = Top(web.Select(x => x.Path), 12),
            TopBooks = Top(web.Select(x => x.BookId), 12),
            TopQueries = Top(web.Select(x => x.Query), 12),
            TopReferrers = Top(web.Select(x => x.ReferrerHost), 8),
            Daily = Daily(web, window),
        };
    }

    public async Task<AnalyticsUsageDto> UsageAsync(int days, CancellationToken cancellationToken)
    {
        var summary = await SummarizeAsync(days, cancellationToken);
        var views = Math.Max(summary.PageViews, 1);
        return new AnalyticsUsageDto
        {
            Days = summary.Days,
            PageViews = summary.PageViews,
            UniqueVisitors = summary.UniqueVisitors,
            Searches = summary.Searches,
            BookViews = summary.BookViews,
            SearchRate = Math.Round(summary.Searches / (double)views, 3),
            BookViewRate = Math.Round(summary.BookViews / (double)views, 3),
            Daily = summary.Daily,
        };
    }

    public async Task<AnalyticsCatalogDto> CatalogAsync(int days, CancellationToken cancellationToken)
    {
        var summary = await SummarizeAsync(days, cancellationToken);
        return new AnalyticsCatalogDto
        {
            Days = summary.Days,
            TopBooks = summary.TopBooks,
            TopQueries = summary.TopQueries,
            TopPaths = summary.TopPaths,
        };
    }

    public Task<int> PurgeOlderThanAsync(int keepDays, CancellationToken cancellationToken)
    {
        var cutoff = DateTimeOffset.UtcNow.AddDays(-Math.Max(7, keepDays));
        return OlderThanDelete.ByTimestampAsync(
            db,
            db.Events,
            (set, limit) => set.Where(x => x.OccurredAt < limit),
            row => row.OccurredAt,
            cutoff,
            cancellationToken);
    }

    private async Task<List<AnalyticsEvent>> LoadSinceAsync(
        DateTimeOffset since,
        CancellationToken cancellationToken)
    {
        if (db.Database.CanOrderByDateTimeOffset())
        {
            return await db.Events.AsNoTracking()
                .Where(x => x.OccurredAt >= since)
                .ToListAsync(cancellationToken);
        }

        var all = await db.Events.AsNoTracking().ToListAsync(cancellationToken);
        return all.Where(x => x.OccurredAt >= since).ToList();
    }

    private static IReadOnlyList<AnalyticsCountDto> Top(
        IEnumerable<string?> values,
        int take)
        => values
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .GroupBy(x => x!, StringComparer.OrdinalIgnoreCase)
            .Select(g => new AnalyticsCountDto { Key = g.Key, Count = g.Count() })
            .OrderByDescending(x => x.Count)
            .ThenBy(x => x.Key, StringComparer.OrdinalIgnoreCase)
            .Take(take)
            .ToList();

    private static IReadOnlyList<AnalyticsDayDto> Daily(
        IReadOnlyList<AnalyticsEvent> rows,
        int days)
    {
        var start = DateTime.UtcNow.Date.AddDays(1 - days);
        var byDay = rows
            .GroupBy(x => x.OccurredAt.UtcDateTime.Date)
            .ToDictionary(g => g.Key, g => g.ToList());

        var series = new List<AnalyticsDayDto>(days);
        for (var i = 0; i < days; i++)
        {
            var day = start.AddDays(i);
            byDay.TryGetValue(day, out var items);
            items ??= [];
            series.Add(new AnalyticsDayDto
            {
                Day = day.ToString("yyyy-MM-dd"),
                PageViews = items.Count,
                Visitors = items
                    .Select(x => x.VisitorKey)
                    .Where(x => !string.IsNullOrWhiteSpace(x))
                    .Distinct(StringComparer.Ordinal)
                    .Count(),
            });
        }

        return series;
    }

    private static string NormalizeKind(string? kind, string path, string? query, string? bookId)
    {
        var value = string.IsNullOrWhiteSpace(kind) ? "" : kind.Trim().ToLowerInvariant();
        if (Kinds.Contains(value))
        {
            return value;
        }

        if (!string.IsNullOrWhiteSpace(query)) return "search";
        if (!string.IsNullOrWhiteSpace(bookId) || BookIdFromPath(path) is not null) return "book_view";
        return "page_view";
    }

    public static string? SanitizePath(string? value)
    {
        var path = Sanitize(value, 240);
        if (string.IsNullOrWhiteSpace(path) || !path.StartsWith('/')) return null;
        if (path.StartsWith("/admin", StringComparison.OrdinalIgnoreCase)) return null;
        if (path.StartsWith("/api", StringComparison.OrdinalIgnoreCase)) return null;
        var q = path.IndexOf('?', StringComparison.Ordinal);
        return q >= 0 ? path[..q] : path;
    }

    public static string? SanitizeBookId(string? value)
    {
        var id = Sanitize(value, 36);
        return Guid.TryParse(id, out var guid) ? guid.ToString() : null;
    }

    public static string? BookIdFromPath(string path)
    {
        const string prefix = "/books/";
        if (!path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) return null;
        var rest = path[prefix.Length..];
        var slash = rest.IndexOf('/', StringComparison.Ordinal);
        var id = slash >= 0 ? rest[..slash] : rest;
        return SanitizeBookId(id);
    }

    private static string? SanitizeHost(string? value)
    {
        var host = Sanitize(value, 120)?.ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(host)) return null;
        if (host.Contains('/') || host.Contains(' ')) return null;
        return host;
    }

    public static string? Sanitize(string? value, int max)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        if (!HtmlSafety.IsPlainText(trimmed))
        {
            trimmed = trimmed
                .Replace("<", string.Empty, StringComparison.Ordinal)
                .Replace(">", string.Empty, StringComparison.Ordinal);
        }

        return trimmed.Length <= max ? trimmed : trimmed[..max];
    }
}
