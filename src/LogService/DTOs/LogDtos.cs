using SpstKniznica.Common.Pagination;

namespace LogService.DTOs;

public sealed class ApplicationLogDto
{
    public Guid Id { get; init; }
    public DateTimeOffset OccurredAt { get; init; }
    public string Level { get; init; } = string.Empty;
    public string Message { get; init; } = string.Empty;
    public string? SourceService { get; init; }
    public string? Category { get; init; }
    public string? TraceId { get; init; }
    public string? Exception { get; init; }
    public string? PropertiesJson { get; init; }
}

public sealed class ApplicationLogStatsDto
{
    public int Total { get; init; }
    public int Last24Hours { get; init; }
    public int ErrorsLast24Hours { get; init; }
}

public sealed class PurgeResultDto
{
    public int Deleted { get; init; }
    public int KeepDays { get; init; }
}

public sealed class DeleteLogsBatchRequest
{
    public List<Guid> Ids { get; set; } = [];
}

public sealed class DeleteLogsResultDto
{
    public int Deleted { get; init; }
    public int Requested { get; init; }
}

public sealed class ApplicationLogQuery : PagedQuery
{
    public ApplicationLogQuery()
    {
        SortBy = "occurredAt";
        SortDir = "desc";
    }

    public string? Level { get; set; }
    public string? SourceService { get; set; }
    public string? TraceId { get; set; }
}

public sealed class IngestLogEntryRequest
{
    public Guid? Id { get; set; }
    public DateTimeOffset? OccurredAt { get; set; }
    public required string Level { get; set; }
    public required string Message { get; set; }
    public string? SourceService { get; set; }
    public string? Category { get; set; }
    public string? TraceId { get; set; }
    public string? Exception { get; set; }
    public string? PropertiesJson { get; set; }
}

public sealed class IngestLogBatchRequest
{
    public List<IngestLogEntryRequest> Entries { get; set; } = [];
}
