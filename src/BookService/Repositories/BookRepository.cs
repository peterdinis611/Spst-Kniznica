using System.Linq.Expressions;
using BookService.Data;
using BookService.DTOs;
using BookService.Exceptions;
using BookService.Interfaces;
using BookService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;
using SpstKniznica.Common.Pagination;
using SpstKniznica.Common.Text;

namespace BookService.Repositories;

public class BookRepository(BookDbContext db) : IBookRepository
{
    private static readonly IReadOnlyDictionary<string, Expression<Func<Book, object>>> SortMap =
        new Dictionary<string, Expression<Func<Book, object>>>(StringComparer.OrdinalIgnoreCase)
        {
            ["title"] = b => b.Title,
            ["author"] = b => b.Author,
            ["authorid"] = b => b.AuthorId ?? Guid.Empty,
            ["publisher"] = b => b.Publisher ?? string.Empty,
            ["publishedyear"] = b => b.PublishedYear ?? 0,
            ["year"] = b => b.PublishedYear ?? 0,
            ["category"] = b => b.CategoryName ?? string.Empty,
            ["categoryid"] = b => b.CategoryId ?? Guid.Empty,
            ["categoryname"] = b => b.CategoryName ?? string.Empty,
            ["createdat"] = b => b.CreatedAt,
            ["updatedat"] = b => b.UpdatedAt,
            ["totalcopies"] = b => b.TotalCopies,
            ["availablecopies"] = b => b.AvailableCopies,
            ["isbn"] = b => b.Isbn ?? string.Empty
        };

    public async Task<PagedResult<BookListItemDto>> FindAsync(
        BookQueryFilter filter,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(filter);
        ValidateFilter(filter);
        filter.Normalize();

        var query = ApplyFilters(db.Books.AsNoTracking(), filter)
            .OrderByProperty(filter.SortBy, filter.IsDescending, SortMap, b => b.Title);

        var projected = query.Select(b => new BookListItemDto
        {
            Id = b.Id,
            Title = b.Title,
            Subtitle = b.Subtitle,
            AuthorId = b.AuthorId,
            Author = b.Author,
            Publisher = b.Publisher,
            Isbn = b.Isbn,
            PublishedYear = b.PublishedYear,
            Language = b.Language,
            CategoryId = b.CategoryId,
            CategoryName = b.CategoryName,
            Format = b.Format,
            CoverUrl = b.CoverUrl,
            ShelfLocation = b.ShelfLocation,
            IsTextbook = b.IsTextbook,
            TotalCopies = b.TotalCopies,
            AvailableCopies = b.AvailableCopies,
            UpdatedAt = b.UpdatedAt
        });

        var page = await projected.ToPagedResultAsync(filter, cancellationToken);
        foreach (var item in page.Items)
        {
            item.CoverUrl = HtmlSafety.NormalizeCoverUrl(item.CoverUrl)
                ?? SpstKniznica.Common.Integrations.OpenLibraryCovers.ForIsbn(item.Isbn);
        }

        return page;
    }

    public async Task<CursorPage<BookListItemDto>> FindByCursorAsync(
        BookCursorFilter filter,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(filter);
        ValidateFilter(filter);
        filter.Normalize();
        filter.Cursor = string.IsNullOrWhiteSpace(filter.Cursor) ? null : filter.Cursor.Trim();

        if (filter.Cursor is not null && !CursorCodec.TryDecode(filter.Cursor, out _))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Cursor"] = ["Cursor is invalid."]
            });
        }

        var query = ApplyFilters(db.Books.AsNoTracking(), filter);

        if (filter.Cursor is not null && CursorCodec.TryDecode(filter.Cursor, out var cursorId))
        {
            var pivot = await db.Books.AsNoTracking()
                .FirstOrDefaultAsync(b => b.Id.ToString() == cursorId.ToString(), cancellationToken);
            if (pivot is not null)
            {
                query = ApplyBookKeyset(query, pivot, filter.SortBy, filter.IsDescending);
            }
        }

        query = query.OrderByPropertyThenById(
            filter.SortBy,
            filter.IsDescending,
            SortMap,
            b => b.Title,
            b => b.Id);

        var projected = query.Select(b => new BookListItemDto
        {
            Id = b.Id,
            Title = b.Title,
            Subtitle = b.Subtitle,
            AuthorId = b.AuthorId,
            Author = b.Author,
            Publisher = b.Publisher,
            Isbn = b.Isbn,
            PublishedYear = b.PublishedYear,
            Language = b.Language,
            CategoryId = b.CategoryId,
            CategoryName = b.CategoryName,
            Format = b.Format,
            CoverUrl = b.CoverUrl,
            ShelfLocation = b.ShelfLocation,
            IsTextbook = b.IsTextbook,
            TotalCopies = b.TotalCopies,
            AvailableCopies = b.AvailableCopies,
            UpdatedAt = b.UpdatedAt
        });

        var page = await projected.ToCursorPageAsync(filter.Limit, item => item.Id, cancellationToken);
        foreach (var item in page.Items)
        {
            item.CoverUrl = HtmlSafety.NormalizeCoverUrl(item.CoverUrl)
                ?? SpstKniznica.Common.Integrations.OpenLibraryCovers.ForIsbn(item.Isbn);
        }

        return page;
    }

    public Task<Book?> GetByIdAsync(Guid id, bool includeCopies = false, CancellationToken cancellationToken = default)
    {
        EnsureValidId(id);

        // Value converter stores lowercase TEXT; equality compares converted values.
        IQueryable<Book> query = db.Books.AsNoTracking();
        if (includeCopies)
        {
            query = query.Include(b => b.Copies);
        }

        return query.FirstOrDefaultAsync(b => b.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Book>> GetByIdsAsync(
        IReadOnlyList<Guid> ids,
        bool includeCopies = false,
        CancellationToken cancellationToken = default)
    {
        var distinct = ids.Where(id => id != Guid.Empty).Distinct().Take(100).ToArray();
        if (distinct.Length == 0)
        {
            return [];
        }

        IQueryable<Book> query = db.Books.AsNoTracking().Where(b => distinct.Contains(b.Id));
        if (includeCopies)
        {
            query = query.Include(b => b.Copies);
        }

        return await query.ToListAsync(cancellationToken);
    }

    public Task AddAsync(Book book, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(book);
        return db.Books.AddAsync(book, cancellationToken).AsTask();
    }

    public void Update(Book book)
    {
        ArgumentNullException.ThrowIfNull(book);
        db.Books.Update(book);
    }

    public void Remove(Book book)
    {
        ArgumentNullException.ThrowIfNull(book);
        db.Books.Remove(book);
    }

    public Task AddRangeAsync(IEnumerable<Book> books, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(books);
        return db.Books.AddRangeAsync(books, cancellationToken);
    }

    public Task<bool> IsbnExistsAsync(string isbn, Guid? excludeId = null, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(isbn))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Isbn"] = ["ISBN is required when checking uniqueness."]
            });
        }

        var normalized = NormalizeIsbn(isbn)!;
        var query = db.Books.AsNoTracking().Where(b => b.Isbn == normalized);
        if (excludeId.HasValue)
        {
            EnsureValidId(excludeId.Value);
            query = query.Where(b => b.Id != excludeId.Value);
        }

        return query.AnyAsync(cancellationToken);
    }

    public async Task<IReadOnlySet<string>> FindExistingIsbnsAsync(
        IReadOnlyCollection<string> isbns,
        CancellationToken cancellationToken = default)
    {
        var normalized = isbns
            .Select(NormalizeIsbn)
            .Where(isbn => isbn is not null)
            .Cast<string>()
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
        if (normalized.Length == 0)
        {
            return new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        }

        var found = await db.Books.AsNoTracking()
            .Where(b => b.Isbn != null && normalized.Contains(b.Isbn))
            .Select(b => b.Isbn!)
            .ToListAsync(cancellationToken);
        return found.ToHashSet(StringComparer.OrdinalIgnoreCase);
    }

    public Task<bool> InventoryNumberExistsAsync(string inventoryNumber, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(inventoryNumber))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["InventoryNumber"] = ["Inventory number is required when checking uniqueness."]
            });
        }

        return db.BookCopies.AsNoTracking()
            .AnyAsync(c => c.InventoryNumber == inventoryNumber.Trim(), cancellationToken);
    }

    public Task<bool> BarcodeExistsAsync(string barcode, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(barcode))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Barcode"] = ["Barcode is required when checking uniqueness."]
            });
        }

        return db.BookCopies.AsNoTracking()
            .AnyAsync(c => c.Barcode == barcode.Trim(), cancellationToken);
    }

    public async Task<BookCopy?> FindCopyByCodeAsync(
        string code,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["code"] = ["Kód výtlačku je povinný."]
            });
        }

        var trimmed = code.Trim();
        return await db.BookCopies
            .AsNoTracking()
            .Include(c => c.Book)
            .FirstOrDefaultAsync(
                c => c.InventoryNumber == trimmed || c.Barcode == trimmed,
                cancellationToken);
    }

    public Task<BookCopy?> FindCopyByIdAsync(Guid copyId, CancellationToken cancellationToken = default)
        => db.BookCopies
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == copyId, cancellationToken);

    private static IQueryable<Book> ApplyFilters(IQueryable<Book> query, BookQueryFilter filter)
    {
        if (!string.IsNullOrWhiteSpace(filter.Title))
        {
            var title = TextFold.Fold(filter.Title.Trim());
            query = query.Where(b => EF.Functions.Like(SpstDbFunctions.Fold(b.Title), $"%{title}%"));
        }

        if (filter.AuthorIds is { Count: > 0 })
        {
            var authorIds = filter.AuthorIds.Distinct().ToArray();
            query = query.Where(b =>
                b.AuthorId != null && authorIds.Contains(b.AuthorId.Value));
        }
        else if (filter.AuthorId.HasValue)
        {
            var authorId = filter.AuthorId.Value;
            query = query.Where(b => b.AuthorId == authorId);
        }

        if (!string.IsNullOrWhiteSpace(filter.Author))
        {
            var author = TextFold.Fold(filter.Author.Trim());
            query = query.Where(b => EF.Functions.Like(SpstDbFunctions.Fold(b.Author), $"%{author}%"));
        }

        if (!string.IsNullOrWhiteSpace(filter.Publisher))
        {
            var publisher = filter.Publisher.Trim();
            query = query.Where(b => b.Publisher != null && EF.Functions.Like(b.Publisher, $"%{publisher}%"));
        }

        if (!string.IsNullOrWhiteSpace(filter.Isbn))
        {
            var isbn = NormalizeIsbn(filter.Isbn)!;
            query = query.Where(b => b.Isbn == isbn);
        }

        if (!string.IsNullOrWhiteSpace(filter.Language))
        {
            var language = filter.Language.Trim();
            query = query.Where(b => b.Language != null && EF.Functions.Like(b.Language, $"%{language}%"));
        }

        if (filter.CategoryIds is { Count: > 0 })
        {
            var categoryIds = filter.CategoryIds.Distinct().ToArray();
            query = query.Where(b =>
                b.CategoryId != null && categoryIds.Contains(b.CategoryId.Value));
        }
        else if (filter.CategoryId.HasValue)
        {
            var categoryId = filter.CategoryId.Value;
            query = query.Where(b => b.CategoryId == categoryId);
        }

        if (!string.IsNullOrWhiteSpace(filter.CategoryName))
        {
            var categoryName = TextFold.Fold(filter.CategoryName.Trim());
            query = query.Where(b =>
                b.CategoryName != null &&
                EF.Functions.Like(SpstDbFunctions.Fold(b.CategoryName), $"%{categoryName}%"));
        }

        if (!string.IsNullOrWhiteSpace(filter.ShelfLocation))
        {
            var shelf = filter.ShelfLocation.Trim();
            query = query.Where(b => b.ShelfLocation != null && EF.Functions.Like(b.ShelfLocation, $"%{shelf}%"));
        }

        if (filter.PublishedYear.HasValue)
        {
            query = query.Where(b => b.PublishedYear == filter.PublishedYear.Value);
        }

        if (filter.PublishedYearFrom.HasValue)
        {
            query = query.Where(b => b.PublishedYear != null && b.PublishedYear >= filter.PublishedYearFrom.Value);
        }

        if (filter.PublishedYearTo.HasValue)
        {
            query = query.Where(b => b.PublishedYear != null && b.PublishedYear <= filter.PublishedYearTo.Value);
        }

        if (filter.Format.HasValue)
        {
            query = query.Where(b => b.Format == filter.Format.Value);
        }

        if (filter.AvailableOnly == true)
        {
            query = query.Where(b => b.AvailableCopies > 0);
        }

        if (filter.IncludeCopyCodes && !string.IsNullOrWhiteSpace(filter.InventoryNumber))
        {
            var inventory = filter.InventoryNumber.Trim();
            query = query.Where(b => b.Copies.Any(c => c.InventoryNumber == inventory));
        }

        if (filter.IncludeCopyCodes && !string.IsNullOrWhiteSpace(filter.Barcode))
        {
            var barcode = filter.Barcode.Trim();
            query = query.Where(b => b.Copies.Any(c => c.Barcode == barcode));
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim();
            var tokens = SearchTokens.Split(search);
            var normalizedSearchIsbn = NormalizeIsbn(search);

            if (tokens.Count <= 1)
            {
                var folded = tokens.Count == 1 ? tokens[0] : TextFold.Fold(search);
                query = query.Where(b =>
                    EF.Functions.Like(SpstDbFunctions.Fold(b.Title), $"%{folded}%") ||
                    EF.Functions.Like(SpstDbFunctions.Fold(b.Author), $"%{folded}%") ||
                    (b.Subtitle != null && EF.Functions.Like(SpstDbFunctions.Fold(b.Subtitle), $"%{folded}%")) ||
                    (b.Isbn != null && (
                        EF.Functions.Like(b.Isbn, $"%{search}%") ||
                        (normalizedSearchIsbn != null && b.Isbn == normalizedSearchIsbn))) ||
                    (b.CategoryName != null &&
                        EF.Functions.Like(SpstDbFunctions.Fold(b.CategoryName), $"%{folded}%")) ||
                    (filter.IncludeCopyCodes &&
                        b.Copies.Any(c =>
                            EF.Functions.Like(c.InventoryNumber, $"%{search}%") ||
                            (c.Barcode != null && EF.Functions.Like(c.Barcode, $"%{search}%")))));
            }
            else
            {
                foreach (var folded in tokens)
                {
                    var token = folded;
                    query = query.Where(b =>
                        EF.Functions.Like(SpstDbFunctions.Fold(b.Title), $"%{token}%") ||
                        EF.Functions.Like(SpstDbFunctions.Fold(b.Author), $"%{token}%") ||
                        (b.Subtitle != null && EF.Functions.Like(SpstDbFunctions.Fold(b.Subtitle), $"%{token}%")) ||
                        (b.CategoryName != null &&
                            EF.Functions.Like(SpstDbFunctions.Fold(b.CategoryName), $"%{token}%")) ||
                        (b.Isbn != null && EF.Functions.Like(b.Isbn, $"%{token}%")) ||
                        (filter.IncludeCopyCodes &&
                            b.Copies.Any(c =>
                                EF.Functions.Like(c.InventoryNumber, $"%{token}%") ||
                                (c.Barcode != null && EF.Functions.Like(c.Barcode, $"%{token}%")))));
                }
            }
        }

        return query;
    }

    private static void ValidateFilter(BookQueryFilter filter)
    {
        var errors = filter.Validate().ToDictionary(
            pair => pair.Key,
            pair => pair.Value.ToList(),
            StringComparer.OrdinalIgnoreCase);

        void Add(string field, string message)
        {
            if (!errors.TryGetValue(field, out var list))
            {
                list = [];
                errors[field] = list;
            }

            list.Add(message);
        }

        if (filter.PublishedYearFrom.HasValue &&
            filter.PublishedYearTo.HasValue &&
            filter.PublishedYearFrom > filter.PublishedYearTo)
        {
            Add(nameof(BookQueryFilter.PublishedYearFrom), "PublishedYearFrom cannot be greater than PublishedYearTo.");
        }

        if (filter.Format.HasValue && !Enum.IsDefined(filter.Format.Value))
        {
            Add(nameof(BookQueryFilter.Format), "Format must be a valid book format.");
        }

        if (!string.IsNullOrWhiteSpace(filter.Isbn))
        {
            var normalized = NormalizeIsbn(filter.Isbn);
            if (normalized is null || !IsValidIsbn(normalized))
            {
                Add(nameof(BookQueryFilter.Isbn), "ISBN must be a valid ISBN-10 or ISBN-13.");
            }
        }

        if (errors.Count > 0)
        {
            throw new AppValidationException(
                errors.ToDictionary(pair => pair.Key, pair => pair.Value.ToArray(), StringComparer.OrdinalIgnoreCase));
        }
    }

    private static IQueryable<Book> ApplyBookKeyset(
        IQueryable<Book> query,
        Book pivot,
        string sortBy,
        bool descending)
    {
        var pivotId = pivot.Id.ToString();
        var key = string.IsNullOrWhiteSpace(sortBy) ? "title" : sortBy.Trim().ToLowerInvariant();

        return key switch
        {
            "author" => descending
                ? query.Where(b =>
                    b.Author.CompareTo(pivot.Author) < 0 ||
                    (b.Author == pivot.Author && b.Id.ToString().CompareTo(pivotId) < 0))
                : query.Where(b =>
                    b.Author.CompareTo(pivot.Author) > 0 ||
                    (b.Author == pivot.Author && b.Id.ToString().CompareTo(pivotId) > 0)),
            "createdat" => descending
                ? query.Where(b =>
                    b.CreatedAt < pivot.CreatedAt ||
                    (b.CreatedAt == pivot.CreatedAt && b.Id.ToString().CompareTo(pivotId) < 0))
                : query.Where(b =>
                    b.CreatedAt > pivot.CreatedAt ||
                    (b.CreatedAt == pivot.CreatedAt && b.Id.ToString().CompareTo(pivotId) > 0)),
            "updatedat" => descending
                ? query.Where(b =>
                    b.UpdatedAt < pivot.UpdatedAt ||
                    (b.UpdatedAt == pivot.UpdatedAt && b.Id.ToString().CompareTo(pivotId) < 0))
                : query.Where(b =>
                    b.UpdatedAt > pivot.UpdatedAt ||
                    (b.UpdatedAt == pivot.UpdatedAt && b.Id.ToString().CompareTo(pivotId) > 0)),
            "id" => descending
                ? query.Where(b => b.Id.ToString().CompareTo(pivotId) < 0)
                : query.Where(b => b.Id.ToString().CompareTo(pivotId) > 0),
            "availablecopies" => descending
                ? query.Where(b =>
                    b.AvailableCopies < pivot.AvailableCopies ||
                    (b.AvailableCopies == pivot.AvailableCopies && b.Id.ToString().CompareTo(pivotId) < 0))
                : query.Where(b =>
                    b.AvailableCopies > pivot.AvailableCopies ||
                    (b.AvailableCopies == pivot.AvailableCopies && b.Id.ToString().CompareTo(pivotId) > 0)),
            _ => descending
                ? query.Where(b =>
                    b.Title.CompareTo(pivot.Title) < 0 ||
                    (b.Title == pivot.Title && b.Id.ToString().CompareTo(pivotId) < 0))
                : query.Where(b =>
                    b.Title.CompareTo(pivot.Title) > 0 ||
                    (b.Title == pivot.Title && b.Id.ToString().CompareTo(pivotId) > 0)),
        };
    }

    private static void EnsureValidId(Guid id)
    {
        if (id == Guid.Empty)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Id"] = ["Id must be a non-empty GUID."]
            });
        }
    }

    private static string? NormalizeIsbn(string? isbn)
    {
        if (string.IsNullOrWhiteSpace(isbn))
        {
            return null;
        }

        return new string(isbn.Where(c => c is not ('-' or ' ')).ToArray());
    }

    private static bool IsValidIsbn(string value)
        => System.Text.RegularExpressions.Regex.IsMatch(value, @"^(97[89]\d{10}|\d{9}[\dXx])$");
}
