using BookService.Models;
using SpstKniznica.Common.Pagination;

namespace BookService.DTOs;

public class BookQueryFilter : PagedQuery
{
    public BookQueryFilter()
    {
        SortBy = "title";
    }

    public string? Title { get; set; }
    public Guid? AuthorId { get; set; }

    /// <summary>
    /// Optional multi-author filter (OR). When set, takes precedence over <see cref="AuthorId"/>.
    /// Bound from repeated <c>authorIds</c> query params.
    /// </summary>
    public List<Guid>? AuthorIds { get; set; }

    public string? Author { get; set; }
    public string? Publisher { get; set; }
    public string? Isbn { get; set; }
    public string? Language { get; set; }
    public Guid? CategoryId { get; set; }

    /// <summary>
    /// Optional multi-category filter (OR). When set, takes precedence over <see cref="CategoryId"/>.
    /// Bound from repeated <c>categoryIds</c> query params.
    /// </summary>
    public List<Guid>? CategoryIds { get; set; }

    public string? CategoryName { get; set; }
    public string? ShelfLocation { get; set; }
    public int? PublishedYear { get; set; }
    public int? PublishedYearFrom { get; set; }
    public int? PublishedYearTo { get; set; }
    public BookFormat? Format { get; set; }
    public bool? AvailableOnly { get; set; }
    public string? InventoryNumber { get; set; }
    public string? Barcode { get; set; }

    /// <summary>
    /// Staff-only: match inventory numbers and barcodes. Never bound from the query string.
    /// </summary>
    [System.Text.Json.Serialization.JsonIgnore]
    [Microsoft.AspNetCore.Mvc.ModelBinding.BindNever]
    public bool IncludeCopyCodes { get; set; }
}

/// <summary>
/// Cursor (keyset) pagination over the same book filters.
/// Use <see cref="Limit"/> (aliases <see cref="PagedQuery.PageSize"/>).
/// </summary>
public class BookCursorFilter : BookQueryFilter
{
    public string? Cursor { get; set; }

    public int Limit
    {
        get => PageSize;
        set => PageSize = value;
    }
}
