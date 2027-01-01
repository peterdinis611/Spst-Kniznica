using BookingService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.FakeData;
using SpstKniznica.Common.Seed;

namespace BookingService.Data;

public static class BookingBogusExpand
{
    public static async Task EnsureExpandedAsync(
        BookingDbContext db,
        DemoDataOptions options,
        CancellationToken cancellationToken = default)
    {
        if (!options.ShouldExpandBookings)
        {
            return;
        }

        var target = options.ClampExtra(options.ExtraBookings);
        var current = await db.Bookings.CountAsync(cancellationToken);
        if (current >= target)
        {
            return;
        }

        var bookPool = await ResolveBookPoolAsync(db, cancellationToken);
        if (bookPool.Count == 0)
        {
            Console.WriteLine("[BookingBogus] Skipped — no book ids (run BookService seed first).");
            return;
        }

        var factory = new LibraryBogusFactory(options.BogusSeed + 47);
        var now = DateTimeOffset.UtcNow;
        var toAdd = target - current;
        var known = (await db.Bookings.AsNoTracking().Select(b => b.Id).ToListAsync(cancellationToken)).ToHashSet();
        var batch = new List<Booking>(Math.Min(toAdd, 80));

        for (var i = 0; i < toAdd; i++)
        {
            var id = DemoDataGuids.For("booking", $"expand-{current + i}");
            if (!known.Add(id))
            {
                continue;
            }

            var (borrowerName, borrowerEmail) = factory.Borrower();
            var status = PickStatus(factory.BookingStatusDice());
            var reservedAt = now.AddDays(-factory.DaysAgo());
            var dueDate = reservedAt.AddDays(14);
            DateTimeOffset? borrowedAt = status is BookingStatus.Active or BookingStatus.Overdue or BookingStatus.Returned
                ? reservedAt.AddDays(1)
                : null;
            DateTimeOffset? returnedAt = status == BookingStatus.Returned
                ? borrowedAt?.AddDays(7)
                : null;

            batch.Add(new Booking
            {
                Id = id,
                BookId = bookPool[i % bookPool.Count],
                BorrowerName = borrowerName,
                BorrowerEmail = borrowerEmail,
                Status = status,
                ReservedAt = reservedAt,
                BorrowedAt = borrowedAt,
                DueDate = dueDate,
                ReturnedAt = returnedAt,
                Notes = "Bogus demo výpožička",
                CreatedAt = reservedAt,
                UpdatedAt = returnedAt ?? borrowedAt ?? reservedAt,
            });

            if (batch.Count >= 80)
            {
                db.Bookings.AddRange(batch);
                await db.SaveChangesAsync(cancellationToken);
                db.ChangeTracker.Clear();
                batch.Clear();
            }
        }

        if (batch.Count > 0)
        {
            db.Bookings.AddRange(batch);
            await db.SaveChangesAsync(cancellationToken);
        }

        Console.WriteLine(
            "[BookingBogus] Total bookings: {0} (target {1}).",
            await db.Bookings.CountAsync(cancellationToken),
            target);
    }

    private static async Task<List<Guid>> ResolveBookPoolAsync(
        BookingDbContext db,
        CancellationToken cancellationToken)
    {
        var fromDb = await db.Bookings.AsNoTracking()
            .Select(b => b.BookId)
            .Distinct()
            .ToListAsync(cancellationToken);
        if (fromDb.Count > 0)
        {
            return fromDb;
        }

        return LibrarySeedCatalog.BookIds().ToList();
    }

    private static BookingStatus PickStatus(int dice) => dice switch
    {
        < 12 => BookingStatus.Reserved,
        < 52 => BookingStatus.Active,
        < 68 => BookingStatus.Returned,
        < 78 => BookingStatus.Cancelled,
        _ => BookingStatus.Overdue,
    };
}