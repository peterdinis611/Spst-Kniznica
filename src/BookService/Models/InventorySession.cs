namespace BookService.Models;

public sealed class InventorySession
{
    public Guid Id { get; set; }
    public DateTimeOffset StartedAt { get; set; }
    public DateTimeOffset? ClosedAt { get; set; }
    public string StartedBy { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public ICollection<InventoryScan> Scans { get; set; } = [];
}

public sealed class InventoryScan
{
    public Guid Id { get; set; }
    public Guid SessionId { get; set; }
    public InventorySession Session { get; set; } = null!;
    public Guid? CopyId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Result { get; set; } = "matched";
    public DateTimeOffset ScannedAt { get; set; }
}
