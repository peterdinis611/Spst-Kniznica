using BookingService.Data;
using BookingService.DTOs;
using BookingService.Exceptions;
using BookingService.Interfaces;
using BookingService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Text;

namespace BookingService.Services;

public sealed class ReaderPrivacyService(
    BookingDbContext db,
    FineService fines,
    WaitlistService waitlist,
    FavoritesService favorites,
    ReaderNotificationService notifications,
    IBookingService bookings)
{
    public async Task<ReaderPrivacyExportDto> ExportAsync(
        string email,
        CancellationToken cancellationToken = default)
    {
        var normalized = StringNormalize.Email(email);
        var bookingRows = await db.Bookings.AsNoTracking()
            .Where(b => b.BorrowerEmail == normalized)
            .ToListAsync(cancellationToken);

        return new ReaderPrivacyExportDto
        {
            Email = normalized,
            ExportedAt = DateTimeOffset.UtcNow,
            Bookings = bookingRows
                .OrderByDescending(b => b.UpdatedAt)
                .Select(b => new BookingDto
                {
                    Id = b.Id,
                    BookId = b.BookId,
                    BookCopyId = b.BookCopyId,
                    BorrowerName = b.BorrowerName,
                    BorrowerEmail = b.BorrowerEmail,
                    Status = b.Status,
                    ReservedAt = b.ReservedAt,
                    BorrowedAt = b.BorrowedAt,
                    DueDate = b.DueDate,
                    ReturnedAt = b.ReturnedAt,
                    Notes = b.Notes,
                    RenewalCount = b.RenewalCount,
                    FineAmount = b.FineAmount,
                    FinePaidAt = b.FinePaidAt,
                    FineWaivedAt = b.FineWaivedAt,
                    FineNote = b.FineNote,
                    CreatedAt = b.CreatedAt,
                    UpdatedAt = b.UpdatedAt,
                })
                .ToList(),
            Waitlist = await waitlist.ListForBorrowerAsync(normalized, cancellationToken),
            Favorites = await favorites.ListAsync(normalized, null, cancellationToken),
            Fines = await fines.ListMineAsync(normalized, cancellationToken),
            Notifications = (await notifications.ListMineAsync(normalized, cancellationToken))
                .Select(n => new ReaderNotificationExportDto
                {
                    Id = n.Id,
                    Kind = n.Kind,
                    Title = n.Title,
                    Body = n.Body,
                    CreatedAt = n.CreatedAt,
                })
                .ToList(),
        };
    }

    public async Task<ReaderPrivacyEraseResultDto> EraseAsync(
        string email,
        CancellationToken cancellationToken = default)
    {
        var normalized = StringNormalize.Email(email);
        var openLoans = await db.Bookings
            .Where(b => b.BorrowerEmail == normalized
                        && (b.Status == BookingStatus.Active || b.Status == BookingStatus.Overdue))
            .CountAsync(cancellationToken);
        if (openLoans > 0)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Status"] = ["Najprv vráť požičané knihy. Výmaz knižničných údajov počká na vrátenie."]
            });
        }

        var reserved = await db.Bookings
            .Where(b => b.BorrowerEmail == normalized && b.Status == BookingStatus.Reserved)
            .Select(b => b.Id)
            .ToListAsync(cancellationToken);
        foreach (var id in reserved)
        {
            await bookings.CancelAsync(id, cancellationToken);
        }

        var history = await db.Bookings
            .Where(b => b.BorrowerEmail == normalized)
            .ToListAsync(cancellationToken);
        foreach (var booking in history)
        {
            booking.BorrowerName = "Vymazané";
            booking.BorrowerEmail = $"erased-{booking.Id:N}@invalid.local";
            booking.Notes = null;
            booking.FineNote = null;
            booking.UpdatedAt = DateTimeOffset.UtcNow;
        }

        var wait = await db.Waitlist.Where(w => w.BorrowerEmail == normalized).ToListAsync(cancellationToken);
        db.Waitlist.RemoveRange(wait);
        var favs = await db.Favorites.Where(f => f.OwnerEmail == normalized).ToListAsync(cancellationToken);
        db.Favorites.RemoveRange(favs);
        var notes = await db.ReaderNotifications.Where(n => n.ReaderEmail == normalized).ToListAsync(cancellationToken);
        db.ReaderNotifications.RemoveRange(notes);
        await db.SaveChangesAsync(cancellationToken);

        return new ReaderPrivacyEraseResultDto
        {
            CancelledReservations = reserved.Count,
            AnonymizedBookings = history.Count,
            RemovedWaitlist = wait.Count,
            RemovedFavorites = favs.Count,
            RemovedNotifications = notes.Count,
        };
    }
}
