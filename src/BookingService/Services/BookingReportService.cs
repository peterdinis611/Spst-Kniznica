using BookingService.Data;
using BookingService.DTOs;
using BookingService.Interfaces;
using BookingService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Data;
using SpstKniznica.Common.Text;

namespace BookingService.Services;

public sealed class BookingReportService(
    BookingDbContext db,
    BookingDtoEnricher enricher,
    IRoleDirectory roles)
{
    private const int MaxRows = 5000;

    public async Task<BookingReportSummaryDto> GetSummaryAsync(
        DateTimeOffset? from,
        DateTimeOffset? to,
        CancellationToken cancellationToken = default)
    {
        var end = to ?? DateTimeOffset.UtcNow;
        var start = from ?? end.AddDays(-30);
        if (start > end)
        {
            (start, end) = (end, start);
        }

        var rows = await LoadRangeAsync(start, end, cancellationToken);
        var top = rows
            .GroupBy(b => b.BookId)
            .Select(g => new BookLoanCountDto { BookId = g.Key, Count = g.Count() })
            .OrderByDescending(x => x.Count)
            .Take(10)
            .ToList();

        var dtos = top.Select(x => new BookingDto { BookId = x.BookId }).ToList();
        await enricher.EnrichAsync(dtos, cancellationToken);
        var titles = dtos.ToDictionary(x => x.BookId, x => x.BookTitle);
        top = top.Select(x => new BookLoanCountDto
        {
            BookId = x.BookId,
            Count = x.Count,
            Title = titles.GetValueOrDefault(x.BookId) ?? string.Empty,
        }).ToList();

        return new BookingReportSummaryDto
        {
            From = start,
            To = end,
            Total = rows.Count,
            Reserved = rows.Count(b => b.Status == BookingStatus.Reserved),
            Active = rows.Count(b => b.Status == BookingStatus.Active),
            Overdue = rows.Count(b => b.Status == BookingStatus.Overdue),
            Returned = rows.Count(b => b.Status == BookingStatus.Returned),
            Cancelled = rows.Count(b => b.Status == BookingStatus.Cancelled),
            TopBooks = top,
        };
    }

    public async Task<BookingMonthlyReportDto> GetMonthlyAsync(
        int? year,
        CancellationToken cancellationToken = default)
    {
        var y = year is > 2000 and < 2100 ? year.Value : DateTime.UtcNow.Year;
        var start = new DateTimeOffset(y, 1, 1, 0, 0, 0, TimeSpan.Zero);
        var end = start.AddYears(1);
        var rows = await LoadRangeAsync(start, end, cancellationToken);

        var months = Enumerable.Range(1, 12).Select(month => new BookingMonthBucketDto
        {
            Month = month,
            Loans = rows.Count(b => b.ReservedAt.UtcDateTime.Month == month),
            Returns = rows.Count(b => b.ReturnedAt is { } returned && returned.UtcDateTime.Month == month),
            OverdueOpened = rows.Count(b =>
                b.Status == BookingStatus.Overdue && b.DueDate.UtcDateTime.Month == month),
        }).ToList();

        return new BookingMonthlyReportDto { Year = y, Months = months };
    }

    public async Task<BookingHistoryDto> GetReaderHistoryAsync(
        string email,
        CancellationToken cancellationToken = default)
    {
        var normalized = StringNormalize.Email(email);
        var rows = await db.Bookings.AsNoTracking()
            .Where(b => b.BorrowerEmail.ToLower() == normalized)
            .ToListAsync(cancellationToken);
        return await MapHistoryAsync(rows, email.Trim(), className: null, cancellationToken);
    }

    public async Task<BookingHistoryDto> GetClassHistoryAsync(
        string className,
        CancellationToken cancellationToken = default)
    {
        var emails = await roles.GetEmailsByClassAsync(className, cancellationToken);
        if (emails.Count == 0)
        {
            return new BookingHistoryDto { ClassName = className.Trim() };
        }

        var set = emails.Select(e => StringNormalize.Email(e)).ToHashSet();
        var rows = await db.Bookings.AsNoTracking().ToListAsync(cancellationToken);
        rows = rows.Where(b => set.Contains(StringNormalize.Email(b.BorrowerEmail))).ToList();
        return await MapHistoryAsync(rows, borrowerEmail: null, className.Trim(), cancellationToken);
    }

    public async Task<ClassReportDto> GetClassReportAsync(
        string className,
        CancellationToken cancellationToken = default)
    {
        var emails = await roles.GetEmailsByClassAsync(className, cancellationToken);
        var set = emails.Select(e => StringNormalize.Email(e)).ToHashSet();
        var rows = set.Count == 0
            ? []
            : (await db.Bookings.AsNoTracking().ToListAsync(cancellationToken))
                .Where(b => set.Contains(StringNormalize.Email(b.BorrowerEmail)))
                .ToList();

        var students = set
            .OrderBy(e => e)
            .Select(email =>
            {
                var mine = rows.Where(b => StringNormalize.EmailEquals(b.BorrowerEmail, email)).ToList();
                var open = mine.Where(b =>
                    b.Status is BookingStatus.Reserved or BookingStatus.Active or BookingStatus.Overdue).ToList();
                return new ClassReportStudentDto
                {
                    Email = email,
                    Name = mine.Select(b => b.BorrowerName).FirstOrDefault(n => !string.IsNullOrWhiteSpace(n)) ?? email,
                    Open = open.Count,
                    Overdue = mine.Count(b => b.Status == BookingStatus.Overdue),
                    Items = open.OrderBy(b => b.DueDate).Select(Map).ToList(),
                };
            })
            .ToList();

        var openItems = students.SelectMany(student => student.Items).ToList();
        await enricher.EnrichAsync(openItems, cancellationToken);

        return new ClassReportDto
        {
            ClassName = className.Trim(),
            Students = students.Count,
            Open = students.Sum(s => s.Open),
            Overdue = students.Sum(s => s.Overdue),
            Rows = students,
        };
    }

    private async Task<List<Booking>> LoadRangeAsync(
        DateTimeOffset start,
        DateTimeOffset end,
        CancellationToken cancellationToken)
    {
        if (db.Database.CanOrderByDateTimeOffset())
        {
            return await db.Bookings.AsNoTracking()
                .Where(b => b.ReservedAt >= start && b.ReservedAt < end)
                .Take(MaxRows)
                .ToListAsync(cancellationToken);
        }

        var rows = await db.Bookings.AsNoTracking().Take(MaxRows).ToListAsync(cancellationToken);
        return rows.Where(b => b.ReservedAt >= start && b.ReservedAt < end).ToList();
    }

    private async Task<BookingHistoryDto> MapHistoryAsync(
        IReadOnlyList<Booking> rows,
        string? borrowerEmail,
        string? className,
        CancellationToken cancellationToken)
    {
        var ordered = rows
            .OrderByDescending(b => b.ReservedAt)
            .Take(100)
            .Select(Map)
            .ToList();
        await enricher.EnrichAsync(ordered, cancellationToken);
        return new BookingHistoryDto
        {
            BorrowerEmail = borrowerEmail,
            ClassName = className,
            Total = rows.Count,
            Open = rows.Count(b =>
                b.Status is BookingStatus.Reserved or BookingStatus.Active or BookingStatus.Overdue),
            Overdue = rows.Count(b => b.Status == BookingStatus.Overdue),
            Items = ordered,
        };
    }

    private static BookingDto Map(Booking booking) => new()
    {
        Id = booking.Id,
        BookId = booking.BookId,
        BookCopyId = booking.BookCopyId,
        BorrowerName = booking.BorrowerName,
        BorrowerEmail = booking.BorrowerEmail,
        Status = booking.Status,
        ReservedAt = booking.ReservedAt,
        BorrowedAt = booking.BorrowedAt,
        DueDate = booking.DueDate,
        ReturnedAt = booking.ReturnedAt,
        Notes = booking.Notes,
        RenewalCount = booking.RenewalCount,
        FineAmount = booking.FineAmount,
        FinePaidAt = booking.FinePaidAt,
        FineWaivedAt = booking.FineWaivedAt,
        FineNote = booking.FineNote,
        CreatedAt = booking.CreatedAt,
        UpdatedAt = booking.UpdatedAt,
    };
}
