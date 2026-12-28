using BookingService.Data;
using BookingService.DTOs;
using BookingService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Text;

namespace BookingService.Services;

/// <summary>
/// Open loans for the signed-in reader, always scoped to their email.
/// Live overdue is shown even before the worker marks the row.
/// </summary>
public sealed class ReaderCalendarService(
    BookingDbContext db,
    BookingDtoEnricher enricher,
    ILoanPolicyProvider loanPolicy)
{
    public const int MaxItems = 200;

    public async Task<ReaderCalendarDto> GetMineAsync(
        string email,
        CancellationToken cancellationToken = default)
    {
        var normalized = StringNormalize.Email(email);
        var now = DateTimeOffset.UtcNow;
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var pickupDays = policy.PickupDays > 0 ? policy.PickupDays : 3;
        var rows = await db.Bookings.AsNoTracking()
            .Where(b => b.BorrowerEmail == normalized)
            .ToListAsync(cancellationToken);

        var items = rows
            .Where(b => b.Status is BookingStatus.Reserved or BookingStatus.Active or BookingStatus.Overdue)
            .OrderBy(b => b.Status == BookingStatus.Reserved ? b.ReservedAt.AddDays(pickupDays) : b.DueDate)
            .ThenBy(b => b.ReservedAt)
            .Take(MaxItems)
            .Select(b => Map(b, now, pickupDays, policy.MaxRenewals))
            .ToList();

        await EnrichAsync(items, cancellationToken);

        return new ReaderCalendarDto
        {
            OpenCount = items.Count,
            BorrowedCount = items.Count(i => i.Status is BookingStatus.Active or BookingStatus.Overdue),
            ReservedCount = items.Count(i => i.Status == BookingStatus.Reserved),
            OverdueCount = items.Count(i => i.Status == BookingStatus.Overdue),
            Items = items,
        };
    }

    private static ReaderCalendarItemDto Map(
        Booking booking,
        DateTimeOffset now,
        int pickupDays,
        int maxRenewals)
    {
        var status = booking.Status;
        if (status == BookingStatus.Active && booking.DueDate < now)
        {
            status = BookingStatus.Overdue;
        }

        var pickupBy = booking.Status == BookingStatus.Reserved
            ? booking.ReservedAt.AddDays(pickupDays)
            : (DateTimeOffset?)null;

        return new ReaderCalendarItemDto
        {
            Id = booking.Id,
            BookId = booking.BookId,
            Status = status,
            DueDate = booking.DueDate,
            ReservedAt = booking.ReservedAt,
            BorrowedAt = booking.BorrowedAt,
            PickupBy = pickupBy,
            RenewalCount = booking.RenewalCount,
            CanRenew = status is BookingStatus.Active or BookingStatus.Overdue
                && booking.RenewalCount < maxRenewals,
        };
    }

    private async Task EnrichAsync(
        List<ReaderCalendarItemDto> items,
        CancellationToken cancellationToken)
    {
        if (items.Count == 0) return;
        var stubs = items.Select(i => new BookingDto { BookId = i.BookId }).ToList();
        await enricher.EnrichAsync(stubs, cancellationToken);
        for (var i = 0; i < items.Count; i++)
        {
            items[i].BookTitle = stubs[i].BookTitle;
            items[i].BookAuthor = stubs[i].BookAuthor;
        }
    }
}
