namespace BookService.DTOs;

public sealed class StartInventoryRequest
{
    public string? Notes { get; set; }
}

public sealed class InventoryScanRequest
{
    public string Code { get; set; } = string.Empty;
}

public sealed class InventorySessionDto
{
    public Guid Id { get; init; }
    public DateTimeOffset StartedAt { get; init; }
    public DateTimeOffset? ClosedAt { get; init; }
    public string StartedBy { get; init; } = string.Empty;
    public string? Notes { get; init; }
    public int ScanCount { get; init; }
    public int MatchedCount { get; init; }
    public int UnknownCount { get; init; }
}

public sealed class InventoryScanDto
{
    public Guid Id { get; init; }
    public Guid? CopyId { get; init; }
    public string Code { get; init; } = string.Empty;
    public string Result { get; init; } = string.Empty;
    public DateTimeOffset ScannedAt { get; init; }
}

public sealed class InventoryCopyIssueDto
{
    public Guid CopyId { get; init; }
    public Guid BookId { get; init; }
    public string InventoryNumber { get; init; } = string.Empty;
    public string? Barcode { get; init; }
    public string Status { get; init; } = string.Empty;
    public string? ShelfLocation { get; init; }
}

public sealed class InventoryReportDto
{
    public InventorySessionDto Session { get; init; } = new();
    public int ExpectedCount { get; init; }
    public int MatchedCount { get; init; }
    public IReadOnlyList<InventoryCopyIssueDto> Missing { get; init; } = [];
    public IReadOnlyList<InventoryCopyIssueDto> DamagedOrLost { get; init; } = [];
    public IReadOnlyList<InventoryScanDto> UnknownScans { get; init; } = [];
}
