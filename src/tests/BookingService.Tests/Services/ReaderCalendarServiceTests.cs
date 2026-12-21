using BookingService.Data;
using BookingService.Interfaces;
using BookingService.Models;
using BookingService.Options;
using BookingService.Services;
using BookingService.Tests.Infrastructure;
using FluentAssertions;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using NSubstitute;

namespace BookingService.Tests.Services;

public class ReaderCalendarServiceTests : IAsyncLifetime
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");
    private BookingDbContext _db = null!;
    private ReaderCalendarService _sut = null!;

    public async Task InitializeAsync()
    {
        await _connection.OpenAsync();
        var options = new DbContextOptionsBuilder<BookingDbContext>()
            .UseSqlite(_connection)
            .Options;
        _db = new BookingDbContext(options);
        await _db.Database.EnsureCreatedAsync();

        var catalog = Substitute.For<IBookCatalogLookup>();
        catalog.GetBooksAsync(Arg.Any<IEnumerable<Guid>>(), Arg.Any<CancellationToken>())
            .Returns(call =>
            {
                var ids = call.Arg<IEnumerable<Guid>>().Distinct().ToList();
                return (IReadOnlyDictionary<Guid, BookAvailabilitySnapshot>)ids.ToDictionary(
                    id => id,
                    _ => new BookAvailabilitySnapshot(1, 1, "Dorian Gray", "Oscar Wilde"));
            });

        _sut = new ReaderCalendarService(
            _db,
            new BookingDtoEnricher(catalog),
            new FixedLoanPolicyProvider(new LoanPolicyOptions { PickupDays = 3, MaxRenewals = 1 }));
    }

    public async Task DisposeAsync()
    {
        await _db.DisposeAsync();
        await _connection.DisposeAsync();
    }

    [Fact]
    public async Task GetMineAsync_returns_only_open_loans_for_the_reader()
    {
        var now = DateTimeOffset.UtcNow;
        var mine = Guid.NewGuid();
        _db.Bookings.AddRange(
            Loan(mine, "Eva@spst.sk", BookingStatus.Active, now.AddDays(5)),
            Loan(Guid.NewGuid(), "eva@spst.sk", BookingStatus.Reserved, now.AddDays(2)),
            Loan(Guid.NewGuid(), "eva@spst.sk", BookingStatus.Returned, now.AddDays(-1)),
            Loan(Guid.NewGuid(), "peter@spst.sk", BookingStatus.Overdue, now.AddDays(-3)));
        await _db.SaveChangesAsync();

        var calendar = await _sut.GetMineAsync("EVA@spst.sk");

        calendar.OpenCount.Should().Be(2);
        calendar.BorrowedCount.Should().Be(1);
        calendar.ReservedCount.Should().Be(1);
        calendar.OverdueCount.Should().Be(0);
        calendar.Items.Should().HaveCount(2);
        calendar.Items[0].BookTitle.Should().Be("Dorian Gray");
        calendar.Items.Should().OnlyContain(i => i.DueDate >= now.AddDays(1));
        calendar.Items.Should().Contain(i => i.Status == BookingStatus.Reserved && i.PickupBy != null);
        calendar.Items.Should().Contain(i => i.Status == BookingStatus.Active && i.CanRenew);
    }

    [Fact]
    public async Task GetMineAsync_marks_live_overdue_before_the_worker()
    {
        var now = DateTimeOffset.UtcNow;
        _db.Bookings.Add(Loan(Guid.NewGuid(), "eva@spst.sk", BookingStatus.Active, now.AddDays(-2)));
        await _db.SaveChangesAsync();

        var calendar = await _sut.GetMineAsync("eva@spst.sk");

        calendar.OverdueCount.Should().Be(1);
        calendar.BorrowedCount.Should().Be(1);
        calendar.Items.Should().ContainSingle(i => i.Status == BookingStatus.Overdue);
    }

    private static Booking Loan(Guid bookId, string email, BookingStatus status, DateTimeOffset due) => new()
    {
        Id = Guid.NewGuid(),
        BookId = bookId,
        BorrowerName = email,
        BorrowerEmail = email.Trim().ToLowerInvariant(),
        Status = status,
        ReservedAt = due.AddDays(-14),
        BorrowedAt = status is BookingStatus.Active or BookingStatus.Overdue ? due.AddDays(-10) : null,
        DueDate = due,
        CreatedAt = due.AddDays(-14),
        UpdatedAt = due.AddDays(-14),
    };
}
