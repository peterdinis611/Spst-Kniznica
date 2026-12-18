namespace LogService.Models;

public sealed class ApplicationLog
{
    public Guid Id { get; set; }
    public DateTimeOffset OccurredAt { get; set; }
    public string Level { get; set; } = "Information";
    public string Message { get; set; } = string.Empty;
    public string? SourceService { get; set; }
    public string? Category { get; set; }
    public string? TraceId { get; set; }
    public string? Exception { get; set; }
    public string? PropertiesJson { get; set; }
}
