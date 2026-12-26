using System.ComponentModel.DataAnnotations;

namespace AdminService.DTOs;

public sealed class FrontendAnalyticsIngestRequest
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

public sealed class FrontendAnalyticsCountDto
{
    public string Key { get; set; } = string.Empty;
    public int Count { get; set; }
}

public sealed class FrontendAnalyticsDayDto
{
    public string Day { get; set; } = string.Empty;
    public int PageViews { get; set; }
    public int Visitors { get; set; }
}

public sealed class FrontendAnalyticsSummaryDto
{
    public int Days { get; set; }
    public int PageViews { get; set; }
    public int UniqueVisitors { get; set; }
    public int Searches { get; set; }
    public int BookViews { get; set; }
    public IReadOnlyList<FrontendAnalyticsCountDto> TopPaths { get; set; } = [];
    public IReadOnlyList<FrontendAnalyticsCountDto> TopBooks { get; set; } = [];
    public IReadOnlyList<FrontendAnalyticsCountDto> TopQueries { get; set; } = [];
    public IReadOnlyList<FrontendAnalyticsCountDto> TopReferrers { get; set; } = [];
    public IReadOnlyList<FrontendAnalyticsDayDto> Daily { get; set; } = [];
}
