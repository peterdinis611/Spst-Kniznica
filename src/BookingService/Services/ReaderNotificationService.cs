using BookingService.Data;
using BookingService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Errors;
using SpstKniznica.Common.Text;

namespace BookingService.Services;

public sealed class ReaderNotificationService(BookingDbContext db)
{
    public async Task AddAsync(
        string email,
        string kind,
        string title,
        string body,
        Guid? bookingId,
        Guid? bookId,
        CancellationToken cancellationToken = default)
    {
        var normalized = StringNormalize.Email(email);
        if (string.IsNullOrWhiteSpace(normalized))
        {
            return;
        }

        db.ReaderNotifications.Add(new ReaderNotification
        {
            Id = Guid.NewGuid(),
            ReaderEmail = normalized,
            Kind = kind,
            Title = title,
            Body = body,
            BookingId = bookingId,
            BookId = bookId,
            CreatedAt = DateTimeOffset.UtcNow,
        });
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<ReaderNotification>> ListMineAsync(
        string email,
        CancellationToken cancellationToken = default)
    {
        var normalized = StringNormalize.Email(email);
        var items = await db.ReaderNotifications.AsNoTracking()
            .Where(n => n.ReaderEmail == normalized)
            .ToListAsync(cancellationToken);
        return items
            .OrderByDescending(n => n.CreatedAt)
            .Take(50)
            .ToList();
    }

    public async Task MarkReadAsync(
        Guid id,
        string email,
        CancellationToken cancellationToken = default)
    {
        var normalized = StringNormalize.Email(email);
        var row = await db.ReaderNotifications.FirstOrDefaultAsync(
            n => n.Id == id && n.ReaderEmail == normalized,
            cancellationToken)
            ?? throw new NotFoundException($"Notification '{id}' was not found.");
        row.ReadAt ??= DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
    }
}
