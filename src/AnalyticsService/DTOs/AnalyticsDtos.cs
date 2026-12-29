using System.ComponentModel.DataAnnotations;

namespace AnalyticsService.DTOs;

public sealed class AnalyticsIngestRequest
{
    [MaxLength(20)]
    public string? Kind { get; set; }

    [Required, MaxLength(240)]
    public string Path { get; set; } = "/";

    [MaxLength(120)]
    public string? Query { get; set; }

    [MaxLength(36)]
    public string? BookId { get; set; }

    [MaxLength(120)]
    public string? ReferrerHost { get; set; }

    [MaxLength(64)]
    public string? VisitorKey { get; set; }

    [MaxLength(20)]
    public string? Source { get; set; }
}

public sealed class AnalyticsCountDto
{
    public string Key { get; set; } = string.Empty;
    public int Count { get; set; }
}

public sealed class AnalyticsDayDto
{
    public string Day { get; set; } = string.Empty;
    public int PageViews { get; set; }
    public int Visitors { get; set; }
}

public sealed class AnalyticsSummaryDto
{
    public int Days { get; set; }
    public int PageViews { get; set; }
    public int UniqueVisitors { get; set; }
    public int Searches { get; set; }
    public int BookViews { get; set; }
    public IReadOnlyList<AnalyticsCountDto> TopPaths { get; set; } = [];
    public IReadOnlyList<AnalyticsCountDto> TopBooks { get; set; } = [];
    public IReadOnlyList<AnalyticsCountDto> TopQueries { get; set; } = [];
    public IReadOnlyList<AnalyticsCountDto> TopReferrers { get; set; } = [];
    public IReadOnlyList<AnalyticsDayDto> Daily { get; set; } = [];
}

public sealed class AnalyticsUsageDto
{
    public int Days { get; set; }
    public int PageViews { get; set; }
    public int UniqueVisitors { get; set; }
    public int Searches { get; set; }
    public int BookViews { get; set; }
    public double SearchRate { get; set; }
    public double BookViewRate { get; set; }
    public IReadOnlyList<AnalyticsDayDto> Daily { get; set; } = [];
}

public sealed class AnalyticsCatalogDto
{
    public int Days { get; set; }
    public IReadOnlyList<AnalyticsCountDto> TopBooks { get; set; } = [];
    public IReadOnlyList<AnalyticsCountDto> TopQueries { get; set; } = [];
    public IReadOnlyList<AnalyticsCountDto> TopPaths { get; set; } = [];
}

public sealed class AnalyticsServiceHealthDto
{
    public string Name { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public bool Healthy { get; set; }
    public bool Degraded { get; set; }
    public string Status { get; set; } = "Unreachable";
    public int? LatencyMs { get; set; }
    public int? HttpTotal { get; set; }
    public int? Http5xx { get; set; }
    public double? HttpAvgDurationMs { get; set; }
    public long? WorkingSetBytes { get; set; }
    public int? UptimeSeconds { get; set; }
}

public sealed class AnalyticsApplicationDto
{
    public string GeneratedAt { get; set; } = string.Empty;
    public int Days { get; set; }
    public int HealthyCount { get; set; }
    public int DegradedCount { get; set; }
    public int UnhealthyCount { get; set; }
    public int HttpTotal { get; set; }
    public int Http5xx { get; set; }
    public IReadOnlyList<AnalyticsServiceHealthDto> Services { get; set; } = [];
    public AnalyticsSummaryDto Web { get; set; } = new();
}

public sealed class PurgeResultDto
{
    public int Deleted { get; set; }
    public int KeepDays { get; set; }
}
