using BookingService.Data;
using BookingService.DTOs;
using BookingService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Errors;
using SpstKniznica.Common.Text;

namespace BookingService.Services;

public sealed class FineService(
    BookingDbContext db,
    ILoanPolicyProvider loanPolicy,
    BookingDtoEnricher enricher,
    ReaderNotificationService notifications)
{
    public async Task AccrueOnReturnAsync(Booking booking, CancellationToken cancellationToken = default)
    {
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var amount = FineCalculator.Compute(booking, policy, DateTimeOffset.UtcNow);
        booking.FineAmount = amount;
        if (amount > 0)
        {
            await notifications.AddAsync(
                booking.BorrowerEmail,
                "fine",
                "Vznikla pokuta za oneskorenie",
                $"Za výpožičku ostáva pokuta {amount:0.00} €. Uhrad ju v knižnici.",
                booking.Id,
                booking.BookId,
                cancellationToken);
        }
    }

    public async Task<decimal> UnpaidTotalAsync(string email, CancellationToken cancellationToken = default)
    {
        var items = await ListForEmailAsync(email, unpaidOnly: true, cancellationToken);
        return items.Sum(x => x.Amount);
    }

    public async Task<IReadOnlyList<FineDto>> ListMineAsync(string email, CancellationToken cancellationToken = default)
        => await ListForEmailAsync(email, unpaidOnly: false, cancellationToken);

    public async Task<IReadOnlyList<FineDto>> ListStaffAsync(CancellationToken cancellationToken = default)
    {
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var now = DateTimeOffset.UtcNow;
        var rows = await db.Bookings.AsNoTracking().ToListAsync(cancellationToken);
        var mapped = rows
            .Select(b => Map(b, policy, now))
            .Where(x => x.Amount > 0 || x.Paid || x.Waived)
            .OrderByDescending(x => x.Amount)
            .Take(300)
            .ToList();
        await EnrichTitlesAsync(mapped, cancellationToken);
        return mapped;
    }

    public async Task<FineDto> PayAsync(Guid bookingId, string? note, CancellationToken cancellationToken = default)
        => await SettleAsync(bookingId, paid: true, note, cancellationToken);

    public async Task<FineDto> WaiveAsync(Guid bookingId, string? note, CancellationToken cancellationToken = default)
        => await SettleAsync(bookingId, paid: false, note, cancellationToken);

    private async Task<IReadOnlyList<FineDto>> ListForEmailAsync(
        string email,
        bool unpaidOnly,
        CancellationToken cancellationToken)
    {
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var now = DateTimeOffset.UtcNow;
        var normalized = StringNormalize.Email(email);
        var rows = await db.Bookings.AsNoTracking()
            .Where(b => b.BorrowerEmail == normalized)
            .ToListAsync(cancellationToken);
        var mapped = rows
            .Select(b => Map(b, policy, now))
            .Where(x => unpaidOnly ? x.Amount > 0 && !x.Paid && !x.Waived : x.Amount > 0 || x.Paid || x.Waived)
            .OrderByDescending(x => x.DueDate)
            .ToList();
        await EnrichTitlesAsync(mapped, cancellationToken);
        return mapped;
    }

    private async Task<FineDto> SettleAsync(
        Guid bookingId,
        bool paid,
        string? note,
        CancellationToken cancellationToken)
    {
        var booking = await db.Bookings.FirstOrDefaultAsync(b => b.Id == bookingId, cancellationToken)
            ?? throw new NotFoundException($"Booking '{bookingId}' was not found.");
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var amount = FineCalculator.Compute(booking, policy, DateTimeOffset.UtcNow);
        if (amount <= 0 && booking.FineAmount <= 0)
        {
            throw new ConflictException("Táto výpožička nemá otvorenú pokutu.");
        }

        booking.FineAmount = Math.Max(booking.FineAmount, amount);
        booking.FineNote = string.IsNullOrWhiteSpace(note) ? booking.FineNote : note.Trim();
        if (paid)
        {
            booking.FinePaidAt = DateTimeOffset.UtcNow;
        }
        else
        {
            booking.FineWaivedAt = DateTimeOffset.UtcNow;
        }

        booking.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);

        await notifications.AddAsync(
            booking.BorrowerEmail,
            paid ? "fine-paid" : "fine-waived",
            paid ? "Pokuta je uhradená" : "Pokuta bola odpustená",
            paid
                ? $"Pokuta {booking.FineAmount:0.00} € je zaevidovaná ako uhradená."
                : $"Pokuta {booking.FineAmount:0.00} € bola odpustená.",
            booking.Id,
            booking.BookId,
            cancellationToken);

        var dto = Map(booking, policy, DateTimeOffset.UtcNow);
        await EnrichTitlesAsync([dto], cancellationToken);
        return dto;
    }

    private static FineDto Map(Booking booking, BookingService.Options.LoanPolicyOptions policy, DateTimeOffset now)
    {
        var amount = booking.FinePaidAt is not null || booking.FineWaivedAt is not null
            ? booking.FineAmount
            : FineCalculator.Compute(booking, policy, now);
        return new FineDto
        {
            BookingId = booking.Id,
            BookId = booking.BookId,
            BorrowerName = booking.BorrowerName,
            BorrowerEmail = booking.BorrowerEmail,
            DueDate = booking.DueDate,
            ReturnedAt = booking.ReturnedAt,
            Amount = amount,
            Paid = booking.FinePaidAt is not null,
            Waived = booking.FineWaivedAt is not null,
            Note = booking.FineNote,
        };
    }

    private async Task EnrichTitlesAsync(List<FineDto> items, CancellationToken cancellationToken)
    {
        if (items.Count == 0) return;
        var stubs = items.Select(x => new BookingDto { BookId = x.BookId }).ToList();
        await enricher.EnrichAsync(stubs, cancellationToken);
        for (var i = 0; i < items.Count; i++)
        {
            items[i] = new FineDto
            {
                BookingId = items[i].BookingId,
                BookId = items[i].BookId,
                BookTitle = stubs[i].BookTitle,
                BorrowerName = items[i].BorrowerName,
                BorrowerEmail = items[i].BorrowerEmail,
                DueDate = items[i].DueDate,
                ReturnedAt = items[i].ReturnedAt,
                Amount = items[i].Amount,
                Paid = items[i].Paid,
                Waived = items[i].Waived,
                Note = items[i].Note,
            };
        }
    }
}
