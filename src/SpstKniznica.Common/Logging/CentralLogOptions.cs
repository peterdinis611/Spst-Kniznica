namespace SpstKniznica.Common.Logging;

public sealed class CentralLogOptions
{
    public const string SectionName = "CentralLogging";

    /// <summary>Base URL of LogService (e.g. http://127.0.0.1:5214).</summary>
    public string BaseUrl { get; set; } = "http://127.0.0.1:5214";

    public bool Enabled { get; set; } = true;

    /// <summary>Minimum Serilog level to ship (default Warning).</summary>
    public string MinimumLevel { get; set; } = "Warning";

    public int BatchSize { get; set; } = 50;

    public int FlushIntervalSeconds { get; set; } = 2;

    public int MaxQueueSize { get; set; } = 2000;
}

public sealed class CentralLogEvent
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public DateTimeOffset OccurredAt { get; init; } = DateTimeOffset.UtcNow;
    public string Level { get; init; } = "Information";
    public string Message { get; init; } = string.Empty;
    public string? SourceService { get; init; }
    public string? Category { get; init; }
    public string? TraceId { get; init; }
    public string? Exception { get; init; }
    public string? PropertiesJson { get; init; }
}
