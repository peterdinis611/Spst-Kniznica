namespace BookService.DTOs;

public sealed class CopyLabelDto
{
    public Guid CopyId { get; init; }
    public Guid BookId { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Author { get; init; } = string.Empty;
    public string InventoryNumber { get; init; } = string.Empty;
    public string? Barcode { get; init; }
    public string? ShelfLocation { get; init; }
}

public sealed class InventorySummaryDto
{
    public int Sessions { get; init; }
    public int OpenSessions { get; init; }
    public int LastMissing { get; init; }
    public int DamagedOrLost { get; init; }
    public IReadOnlyList<InventorySessionDto> Recent { get; init; } = [];
}
