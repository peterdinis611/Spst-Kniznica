using BookService.DTOs;
using BookService.Interfaces;
using SpstKniznica.Common.Errors;
using SpstKniznica.Common.Integrations;
using SpstKniznica.Common.Text;

namespace BookService.Services;

/// <summary>
/// Staff lookup: does this title/ISBN exist in the school fond, and can it be found online?
/// </summary>
public sealed class BookExistenceLookupService(
    IBooksService books,
    IsbnCatalogLookup isbnLookup,
    OpenLibraryClient openLibrary)
{
    public const int MaxQueryLength = 120;

    public async Task<BookExistenceLookupResult> LookupAsync(
        string? query,
        CancellationToken cancellationToken = default)
    {
        var trimmed = query?.Trim() ?? string.Empty;
        if (trimmed.Length is < 2 or > MaxQueryLength)
        {
            throw AppValidationException.ForField(
                "q",
                $"Zadaj 2–{MaxQueryLength} znakov (ISBN, názov alebo autor).");
        }

        if (!HtmlSafety.IsPlainText(trimmed))
        {
            throw AppValidationException.ForField("q", "Dopyt obsahuje nepovolené znaky.");
        }

        var isbn = OpenLibraryCovers.NormalizeIsbn(trimmed);
        var catalogFilter = new BookQueryFilter
        {
            Page = 1,
            PageSize = 8,
            SortBy = "title",
        };

        if (isbn is not null)
        {
            catalogFilter.Isbn = isbn;
        }
        else
        {
            catalogFilter.Search = trimmed;
        }

        var catalog = await books.SearchAsync(catalogFilter, cancellationToken);
        var catalogMatches = catalog.Items.Select(b => new CatalogBookHit
        {
            Id = b.Id,
            Title = b.Title,
            Author = b.Author,
            Isbn = b.Isbn,
            PublishedYear = b.PublishedYear,
            TotalCopies = b.TotalCopies,
            AvailableCopies = b.AvailableCopies,
        }).ToList();

        var onlineMatches = new List<OnlineBookHit>();
        var onlineUnavailable = false;

        try
        {
            if (isbn is not null)
            {
                var exact = await isbnLookup.LookupAsync(isbn, cancellationToken);
                if (exact is not null)
                {
                    onlineMatches.Add(FromIsbnLookup(exact));
                }
            }

            if (onlineMatches.Count == 0)
            {
                var search = await openLibrary.SearchAsync(trimmed, 8, cancellationToken);
                onlineMatches.AddRange(search);
            }
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch
        {
            onlineUnavailable = true;
        }

        return new BookExistenceLookupResult
        {
            Query = trimmed,
            Isbn = isbn,
            CatalogExists = catalog.TotalCount > 0,
            CatalogTotal = catalog.TotalCount,
            CatalogMatches = catalogMatches,
            OnlineExists = onlineMatches.Count > 0,
            OnlineUnavailable = onlineUnavailable && onlineMatches.Count == 0,
            OnlineMatches = onlineMatches,
            OnlineLinks = BuildOnlineLinks(trimmed, isbn),
        };
    }

    private static OnlineBookHit FromIsbnLookup(IsbnLookupResult result) => new()
    {
        Isbn = result.Isbn,
        Title = result.Title,
        Authors = result.Authors,
        Publisher = result.Publisher,
        PublishedYear = result.PublishedYear,
        CoverUrl = HtmlSafety.NormalizeCoverUrl(result.CoverUrl),
        Source = result.Source,
        SourceUrl = SafeSourceUrl(result.SourceUrl, result.Isbn),
    };

    private static string? SafeSourceUrl(string? sourceUrl, string isbn)
    {
        if (HtmlSafety.IsSafeHttpUrl(sourceUrl) && !string.IsNullOrWhiteSpace(sourceUrl))
        {
            return sourceUrl;
        }

        return $"https://openlibrary.org/isbn/{isbn}";
    }

    internal static IReadOnlyList<OnlineSearchLink> BuildOnlineLinks(string query, string? isbn)
    {
        var encoded = Uri.EscapeDataString(query);
        var links = new List<OnlineSearchLink>
        {
            new()
            {
                Label = "Open Library",
                Url = isbn is null
                    ? $"https://openlibrary.org/search?q={encoded}"
                    : $"https://openlibrary.org/isbn/{isbn}",
            },
            new()
            {
                Label = "Google Books",
                Url = $"https://www.google.com/search?tbm=bks&q={encoded}",
            },
            new()
            {
                Label = "WorldCat",
                Url = isbn is null
                    ? $"https://search.worldcat.org/search?q={encoded}"
                    : $"https://www.worldcat.org/isbn/{isbn}",
            },
        };

        return links;
    }
}
