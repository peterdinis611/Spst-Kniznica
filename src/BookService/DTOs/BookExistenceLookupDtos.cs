using SpstKniznica.Common.Integrations;

namespace BookService.DTOs;

public sealed class CatalogBookHit
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Author { get; init; } = string.Empty;
    public string? Isbn { get; init; }
    public int? PublishedYear { get; init; }
    public int TotalCopies { get; init; }
    public int AvailableCopies { get; init; }
}

public sealed class OnlineSearchLink
{
    public required string Label { get; init; }
    public required string Url { get; init; }
}

public sealed class BookExistenceLookupResult
{
    public required string Query { get; init; }
    public string? Isbn { get; init; }
    public bool CatalogExists { get; init; }
    public int CatalogTotal { get; init; }
    public IReadOnlyList<CatalogBookHit> CatalogMatches { get; init; } = [];
    public bool OnlineExists { get; init; }
    public bool OnlineUnavailable { get; init; }
    public IReadOnlyList<OnlineBookHit> OnlineMatches { get; init; } = [];
    public IReadOnlyList<OnlineSearchLink> OnlineLinks { get; init; } = [];
}
