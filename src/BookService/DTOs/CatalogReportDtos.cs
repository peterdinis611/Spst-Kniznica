namespace BookService.DTOs;

public sealed class DuplicateTitleGroupDto
{
    public string Title { get; init; } = string.Empty;
    public string Author { get; init; } = string.Empty;
    public int Count { get; init; }
    public IReadOnlyList<DuplicateTitleBookDto> Books { get; init; } = [];
}

public sealed class DuplicateTitleBookDto
{
    public Guid Id { get; init; }
    public string? Isbn { get; init; }
    public int TotalCopies { get; init; }
    public bool IsTextbook { get; init; }
}

public sealed class TextbookFundItemDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Author { get; init; } = string.Empty;
    public string? Isbn { get; init; }
    public int TotalCopies { get; init; }
    public int AvailableCopies { get; init; }
    public string? ShelfLocation { get; init; }
}

public sealed class CatalogOpsReportDto
{
    public int DuplicateGroupCount { get; init; }
    public int TextbookCount { get; init; }
    public int TextbookCopies { get; init; }
    public IReadOnlyList<DuplicateTitleGroupDto> Duplicates { get; init; } = [];
    public IReadOnlyList<TextbookFundItemDto> Textbooks { get; init; } = [];
}
