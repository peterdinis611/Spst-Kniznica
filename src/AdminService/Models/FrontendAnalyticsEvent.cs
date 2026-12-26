namespace AdminService.Models;

public sealed class FrontendAnalyticsEvent
{
    public Guid Id { get; set; }
    public string Kind { get; set; } = "page_view";
    public string Path { get; set; } = "/";
    public string? Query { get; set; }
    public string? BookId { get; set; }
    public string? ReferrerHost { get; set; }
    public string? VisitorKey { get; set; }
    public string Source { get; set; } = "web";
    public DateTimeOffset OccurredAt { get; set; }
}
