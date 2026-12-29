using BookingService.Data;
using BookingService.DTOs;
using BookingService.Exceptions;
using BookingService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Text;

namespace BookingService.Services;

public sealed class WaitlistService(
    BookingDbContext db,
    ILogger<WaitlistService> logger)
{
    public async Task<WaitlistEntryDto> JoinAsync(
        JoinWaitlistRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.BookId == Guid.Empty)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["BookId"] = ["BookId is required."]
            });
        }

        var email = StringNormalize.Email(request.BorrowerEmail);
        var name = StringNormalize.Required(request.BorrowerName);

        var existing = await db.Waitlist.AsNoTracking()
            .FirstOrDefaultAsync(
                w => w.BookId == request.BookId && w.BorrowerEmail == email,
                cancellationToken);
        if (existing is not null)
        {
            return await ToDtoAsync(existing, cancellationToken);
        }

        var entry = new WaitlistEntry
        {
            Id = Guid.NewGuid(),
            BookId = request.BookId,
            BorrowerName = name,
            BorrowerEmail = email,
            Notes = StringNormalize.Optional(request.Notes),
            CreatedAt = DateTimeOffset.UtcNow,
        };

        db.Waitlist.Add(entry);
        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation(
            "Waitlist join {EntryId} for book {BookId} ({Email})",
            entry.Id,
            entry.BookId,
            email);

        return await ToDtoAsync(entry, cancellationToken);
    }

    public async Task<IReadOnlyList<WaitlistEntryDto>> ListAllForStaffAsync(
        int limit = 200,
        CancellationToken cancellationToken = default)
    {
        var capped = Math.Clamp(limit, 1, 500);
        // SQLite EF cannot translate DateTimeOffset ORDER BY — sort on the client.
        var items = (await db.Waitlist.AsNoTracking()
                .ToListAsync(cancellationToken))
            .OrderBy(w => w.CreatedAt)
            .Take(capped)
            .ToList();

        var byBook = items
            .GroupBy(w => w.BookId)
            .ToDictionary(g => g.Key, g => g.OrderBy(w => w.CreatedAt).Select(w => w.Id).ToList());

        return items.Select(w =>
        {
            var order = byBook[w.BookId];
            var position = order.IndexOf(w.Id) + 1;
            return new WaitlistEntryDto
            {
                Id = w.Id,
                BookId = w.BookId,
                BorrowerName = w.BorrowerName,
                BorrowerEmail = w.BorrowerEmail,
                CreatedAt = w.CreatedAt,
                Position = Math.Max(position, 1),
                Notes = w.Notes,
            };
        }).ToList();
    }

    public async Task<IReadOnlyList<WaitlistEntryDto>> ListForBookAsync(
        Guid bookId,
        CancellationToken cancellationToken = default)
    {
        var items = await db.Waitlist.AsNoTracking()
            .Where(w => w.BookId == bookId)
            .ToListAsync(cancellationToken);

        return items
            .OrderBy(w => w.CreatedAt)
            .Select((w, index) => new WaitlistEntryDto
            {
                Id = w.Id,
                BookId = w.BookId,
                BorrowerName = w.BorrowerName,
                BorrowerEmail = w.BorrowerEmail,
                CreatedAt = w.CreatedAt,
                Position = index + 1,
                Notes = w.Notes,
            })
            .ToList();
    }

    public async Task<IReadOnlyList<WaitlistEntryDto>> ListForBorrowerAsync(
        string borrowerEmail,
        CancellationToken cancellationToken = default)
    {
        var email = StringNormalize.EmailOrNull(borrowerEmail);
        if (email is null)
        {
            return [];
        }

        var items = (await db.Waitlist.AsNoTracking()
                .Where(w => w.BorrowerEmail == email)
                .ToListAsync(cancellationToken))
            .OrderBy(w => w.CreatedAt)
            .ToList();

        if (items.Count == 0)
        {
            return [];
        }

        var bookIds = items.Select(w => w.BookId).Distinct().ToList();
        var peers = await db.Waitlist.AsNoTracking()
            .Where(w => bookIds.Contains(w.BookId))
            .ToListAsync(cancellationToken);
        var byBook = peers
            .GroupBy(w => w.BookId)
            .ToDictionary(g => g.Key, g => g.OrderBy(w => w.CreatedAt).Select(w => w.Id).ToList());

        return items.Select(w => ToDto(w, byBook)).ToList();
    }

    public async Task LeaveAsync(Guid id, string? ownerEmail, bool isStaff, CancellationToken cancellationToken = default)
    {
        var entry = await db.Waitlist.FirstOrDefaultAsync(w => w.Id == id, cancellationToken)
            ?? throw new NotFoundException($"Waitlist entry '{id}' was not found.");

        if (!isStaff)
        {
            if (string.IsNullOrWhiteSpace(ownerEmail)
                || !StringNormalize.EmailEquals(entry.BorrowerEmail, ownerEmail))
            {
                throw new NotFoundException($"Waitlist entry '{id}' was not found.");
            }
        }

        db.Waitlist.Remove(entry);
        await db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>Pop the oldest waiter for a book (if any).</summary>
    public async Task<WaitlistEntry?> DequeueNextAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var next = (await db.Waitlist
                .Where(w => w.BookId == bookId)
                .ToListAsync(cancellationToken))
            .OrderBy(w => w.CreatedAt)
            .FirstOrDefault();

        if (next is null) return null;

        db.Waitlist.Remove(next);
        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation(
            "Waitlist dequeue {EntryId} for book {BookId} → {Email}",
            next.Id,
            bookId,
            next.BorrowerEmail);
        return next;
    }

    private async Task<WaitlistEntryDto> ToDtoAsync(WaitlistEntry entry, CancellationToken cancellationToken)
    {
        var peers = await db.Waitlist.AsNoTracking()
            .Where(w => w.BookId == entry.BookId)
            .ToListAsync(cancellationToken);
        var byBook = new Dictionary<Guid, List<Guid>>
        {
            [entry.BookId] = peers.OrderBy(w => w.CreatedAt).Select(w => w.Id).ToList(),
        };
        return ToDto(entry, byBook);
    }

    private static WaitlistEntryDto ToDto(
        WaitlistEntry entry,
        IReadOnlyDictionary<Guid, List<Guid>> byBook)
    {
        var position = 1;
        if (byBook.TryGetValue(entry.BookId, out var order))
        {
            position = order.IndexOf(entry.Id) + 1;
        }

        return new WaitlistEntryDto
        {
            Id = entry.Id,
            BookId = entry.BookId,
            BorrowerName = entry.BorrowerName,
            BorrowerEmail = entry.BorrowerEmail,
            CreatedAt = entry.CreatedAt,
            Position = Math.Max(position, 1),
            Notes = entry.Notes,
        };
    }
}
