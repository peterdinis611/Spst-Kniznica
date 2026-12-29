using BookingService.Data;
using BookingService.DTOs;
using BookingService.Exceptions;
using BookingService.Interfaces;
using BookingService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;
using SpstKniznica.Common.Pagination;
using SpstKniznica.Common.Text;

namespace BookingService.Repositories;

public class BookingRepository(BookingDbContext db) : IBookingRepository
{
    public async Task<PagedResult<Booking>> FindAsync(
        BookingQueryFilter filter,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(filter);

        var pagingErrors = filter.Validate();
        if (pagingErrors.Count > 0)
        {
            throw new AppValidationException(
                pagingErrors.ToDictionary(pair => pair.Key, pair => pair.Value, StringComparer.OrdinalIgnoreCase));
        }

        filter.Normalize();

        var query = db.Bookings.AsNoTracking().AsQueryable();

        if (filter.BookId.HasValue)
        {
            EnsureValidId(filter.BookId.Value, "BookId");
            query = query.Where(b => b.BookId == filter.BookId.Value);
        }

        if (filter.BookCopyId.HasValue)
        {
            EnsureValidId(filter.BookCopyId.Value, "BookCopyId");
            query = query.Where(b => b.BookCopyId == filter.BookCopyId.Value);
        }

        if (filter.BorrowerEmails is not null)
        {
            var emails = filter.BorrowerEmails
                .Where(static e => !string.IsNullOrWhiteSpace(e))
                .Select(e => StringNormalize.Email(e))
                .Distinct()
                .ToList();
            // Empty class roster → zero rows (never widen to unscoped list).
            query = emails.Count == 0
                ? query.Where(_ => false)
                : query.Where(b => emails.Contains(b.BorrowerEmail.ToLower()));
        }
        else if (!string.IsNullOrWhiteSpace(filter.BorrowerEmail))
        {
            var email = StringNormalize.Email(filter.BorrowerEmail);
            query = query.Where(b => b.BorrowerEmail.ToLower() == email);
        }

        if (filter.Status.HasValue)
        {
            query = query.Where(b => b.Status == filter.Status.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search;
            query = query.Where(b =>
                EF.Functions.Like(b.BorrowerName, $"%{search}%") ||
                EF.Functions.Like(b.BorrowerEmail, $"%{search}%") ||
                (b.Notes != null && EF.Functions.Like(b.Notes, $"%{search}%")));
        }

        // Non-date sorts stay in SQL. DateTimeOffset sorts: Npgsql ORDER BY in SQL;
        // SQLite sorts slim keys in memory, then loads only the requested page.
        var sortKey = filter.SortBy.Trim().ToLowerInvariant();
        var dateSort = sortKey is "reservedat" or "borrowedat" or "createdat" or "updatedat" or "duedate"
            or "" or "due";
        var totalCount = await query.CountAsync(cancellationToken);

        if (!dateSort || db.Database.CanOrderByDateTimeOffset())
        {
            query = dateSort
                ? ApplySqlDateSort(query, sortKey, filter.IsDescending)
                : ApplySqlSort(query, sortKey, filter.IsDescending);
            var items = await query
                .Skip((filter.Page - 1) * filter.PageSize)
                .Take(filter.PageSize)
                .ToListAsync(cancellationToken);
            return new PagedResult<Booking>
            {
                Items = items,
                Page = filter.Page,
                PageSize = filter.PageSize,
                TotalCount = totalCount
            };
        }

        var keys = await query
            .Select(b => new
            {
                b.Id,
                b.ReservedAt,
                b.BorrowedAt,
                b.CreatedAt,
                b.UpdatedAt,
                b.DueDate,
            })
            .ToListAsync(cancellationToken);
        var pageIds = SortDateKeys(
                keys.Select(b => new BookingDateKey(
                    b.Id,
                    b.ReservedAt,
                    b.BorrowedAt,
                    b.CreatedAt,
                    b.UpdatedAt,
                    b.DueDate)).ToList(),
                sortKey,
                filter.IsDescending)
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .Select(k => k.Id)
            .ToList();

        return new PagedResult<Booking>
        {
            Items = await LoadByIdsAsync(pageIds, cancellationToken),
            Page = filter.Page,
            PageSize = filter.PageSize,
            TotalCount = totalCount
        };
    }

    private static IQueryable<Booking> ApplySqlSort(
        IQueryable<Booking> query,
        string sortBy,
        bool descending)
        => sortBy switch
        {
            "status" => descending
                ? query.OrderByDescending(b => b.Status)
                : query.OrderBy(b => b.Status),
            "borrowername" => descending
                ? query.OrderByDescending(b => b.BorrowerName)
                : query.OrderBy(b => b.BorrowerName),
            "borroweremail" => descending
                ? query.OrderByDescending(b => b.BorrowerEmail)
                : query.OrderBy(b => b.BorrowerEmail),
            _ => query.OrderBy(b => b.Id),
        };

    private static IQueryable<Booking> ApplySqlDateSort(
        IQueryable<Booking> query,
        string sortBy,
        bool descending)
        => sortBy switch
        {
            "reservedat" => descending
                ? query.OrderByDescending(b => b.ReservedAt)
                : query.OrderBy(b => b.ReservedAt),
            "borrowedat" => descending
                ? query.OrderByDescending(b => b.BorrowedAt)
                : query.OrderBy(b => b.BorrowedAt),
            "createdat" => descending
                ? query.OrderByDescending(b => b.CreatedAt)
                : query.OrderBy(b => b.CreatedAt),
            "updatedat" => descending
                ? query.OrderByDescending(b => b.UpdatedAt)
                : query.OrderBy(b => b.UpdatedAt),
            _ => descending
                ? query.OrderByDescending(b => b.DueDate)
                : query.OrderBy(b => b.DueDate),
        };

    private readonly record struct BookingDateKey(
        Guid Id,
        DateTimeOffset ReservedAt,
        DateTimeOffset? BorrowedAt,
        DateTimeOffset CreatedAt,
        DateTimeOffset UpdatedAt,
        DateTimeOffset DueDate);

    private static List<BookingDateKey> SortDateKeys(
        IReadOnlyList<BookingDateKey> items,
        string sortBy,
        bool descending)
    {
        Func<BookingDateKey, long> key = sortBy switch
        {
            "reservedat" => b => b.ReservedAt.UtcTicks,
            "borrowedat" => b => b.BorrowedAt?.UtcTicks ?? long.MinValue,
            "createdat" => b => b.CreatedAt.UtcTicks,
            "updatedat" => b => b.UpdatedAt.UtcTicks,
            _ => b => b.DueDate.UtcTicks,
        };

        return descending
            ? items.OrderByDescending(key).ToList()
            : items.OrderBy(key).ToList();
    }

    private async Task<List<Booking>> LoadByIdsAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var rows = await db.Bookings.AsNoTracking()
            .Where(b => ids.Contains(b.Id))
            .ToListAsync(cancellationToken);
        var byId = rows.ToDictionary(b => b.Id);
        return ids
            .Select(id => byId.TryGetValue(id, out var row) ? row : null)
            .Where(b => b is not null)
            .Cast<Booking>()
            .ToList();
    }

    public Task<Booking?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        EnsureValidId(id);
        return db.Bookings.AsNoTracking().FirstOrDefaultAsync(b => b.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Booking>> GetByIdsAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken = default)
    {
        var distinct = ids.Where(id => id != Guid.Empty).Distinct().Take(100).ToArray();
        if (distinct.Length == 0)
        {
            return [];
        }

        return await db.Bookings.AsNoTracking()
            .Where(b => distinct.Contains(b.Id))
            .ToListAsync(cancellationToken);
    }

    public Task<Booking?> GetTrackedByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        EnsureValidId(id);
        return db.Bookings.FirstOrDefaultAsync(b => b.Id == id, cancellationToken);
    }

    public Task AddAsync(Booking booking, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(booking);
        return db.Bookings.AddAsync(booking, cancellationToken).AsTask();
    }

    public void Update(Booking booking)
    {
        ArgumentNullException.ThrowIfNull(booking);
        db.Bookings.Update(booking);
    }

    public void Remove(Booking booking)
    {
        ArgumentNullException.ThrowIfNull(booking);
        db.Bookings.Remove(booking);
    }

    public Task<bool> HasActiveBookingForCopyAsync(
        Guid bookCopyId,
        Guid? excludeId = null,
        CancellationToken cancellationToken = default)
    {
        EnsureValidId(bookCopyId, "BookCopyId");

        var query = db.Bookings.AsNoTracking()
            .Where(b =>
                b.BookCopyId == bookCopyId &&
                (b.Status == BookingStatus.Reserved ||
                 b.Status == BookingStatus.Active ||
                 b.Status == BookingStatus.Overdue));

        if (excludeId.HasValue)
        {
            EnsureValidId(excludeId.Value);
            query = query.Where(b => b.Id != excludeId.Value);
        }

        return query.AnyAsync(cancellationToken);
    }

    public Task<int> CountActiveBookingsForBookAsync(
        Guid bookId,
        Guid? excludeId = null,
        CancellationToken cancellationToken = default)
    {
        EnsureValidId(bookId, "BookId");

        var query = db.Bookings.AsNoTracking()
            .Where(b =>
                b.BookId == bookId &&
                (b.Status == BookingStatus.Reserved ||
                 b.Status == BookingStatus.Active ||
                 b.Status == BookingStatus.Overdue));

        if (excludeId.HasValue)
        {
            EnsureValidId(excludeId.Value);
            query = query.Where(b => b.Id != excludeId.Value);
        }

        return query.CountAsync(cancellationToken);
    }

    public Task<bool> HasActiveBookingForBorrowerOnBookAsync(
        Guid bookId,
        string borrowerEmail,
        Guid? excludeId = null,
        CancellationToken cancellationToken = default)
    {
        EnsureValidId(bookId, "BookId");
        if (string.IsNullOrWhiteSpace(borrowerEmail))
        {
            return Task.FromResult(false);
        }

        var normalized = StringNormalize.Email(borrowerEmail);
        var query = db.Bookings.AsNoTracking()
            .Where(b =>
                b.BookId == bookId &&
                b.BorrowerEmail.ToLower() == normalized &&
                (b.Status == BookingStatus.Reserved ||
                 b.Status == BookingStatus.Active ||
                 b.Status == BookingStatus.Overdue));

        if (excludeId.HasValue)
        {
            EnsureValidId(excludeId.Value);
            query = query.Where(b => b.Id != excludeId.Value);
        }

        return query.AnyAsync(cancellationToken);
    }

    public Task<int> CountOpenBookingsForBorrowerAsync(
        string borrowerEmail,
        Guid? excludeId = null,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(borrowerEmail))
        {
            return Task.FromResult(0);
        }

        var normalized = StringNormalize.Email(borrowerEmail);
        var query = db.Bookings.AsNoTracking()
            .Where(b =>
                b.BorrowerEmail.ToLower() == normalized &&
                (b.Status == BookingStatus.Reserved ||
                 b.Status == BookingStatus.Active ||
                 b.Status == BookingStatus.Overdue));

        if (excludeId.HasValue)
        {
            EnsureValidId(excludeId.Value);
            query = query.Where(b => b.Id != excludeId.Value);
        }

        return query.CountAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Booking>> ListActivePastDueAsync(
        DateTimeOffset asOfUtc,
        CancellationToken cancellationToken = default)
    {
        var query = db.Bookings.Where(b => b.Status == BookingStatus.Active);
        if (db.Database.CanOrderByDateTimeOffset())
        {
            return await query
                .Where(b => b.DueDate < asOfUtc)
                .ToListAsync(cancellationToken);
        }

        var items = await query.ToListAsync(cancellationToken);
        return items.Where(b => b.DueDate < asOfUtc).ToList();
    }

    public async Task<IReadOnlyList<Booking>> ListDueSoonAsync(
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        CancellationToken cancellationToken = default)
    {
        var query = db.Bookings
            .Where(b => b.Status == BookingStatus.Active || b.Status == BookingStatus.Reserved);

        if (db.Database.CanOrderByDateTimeOffset())
        {
            return await query
                .Where(b => b.DueDate >= fromUtc && b.DueDate <= toUtc)
                .OrderBy(b => b.DueDate)
                .ToListAsync(cancellationToken);
        }

        var items = await query.ToListAsync(cancellationToken);
        return items
            .Where(b => b.DueDate >= fromUtc && b.DueDate <= toUtc)
            .OrderBy(b => b.DueDate)
            .ToList();
    }

    public async Task<IReadOnlyList<Booking>> ListReservedAsync(
        CancellationToken cancellationToken = default)
        => await db.Bookings
            .Where(b => b.Status == BookingStatus.Reserved)
            .ToListAsync(cancellationToken);

    private static void EnsureValidId(Guid id, string field = "Id")
    {
        if (id == Guid.Empty)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                [field] = [$"{field} must be a non-empty GUID."]
            });
        }
    }
}
