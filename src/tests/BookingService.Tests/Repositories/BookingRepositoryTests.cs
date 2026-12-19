using BookingService.Data;
using BookingService.DTOs;
using BookingService.Models;
using BookingService.Repositories;
using FluentAssertions;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace BookingService.Tests.Repositories;

public class BookingRepositoryTests : IAsyncLifetime
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");
    private BookingDbContext _db = null!;
    private BookingRepository _sut = null!;

    public async Task InitializeAsync()
    {
        await _connection.OpenAsync();

        var options = new DbContextOptionsBuilder<BookingDbContext>()
            .UseSqlite(_connection)
            .Options;

        _db = new BookingDbContext(options);
        await _db.Database.EnsureCreatedAsync();
        _sut = new BookingRepository(_db);
    }

    public async Task DisposeAsync()
    {
        await _db.DisposeAsync();
        await _connection.DisposeAsync();
    }

    [Fact]
    public async Task HasActiveBookingForCopyAsync_detects_reserved_active_and_overdue()
    {
        var copyId = Guid.NewGuid();
        await SeedAsync(
            Booking(copyId, BookingStatus.Returned),
            Booking(copyId, BookingStatus.Cancelled),
            Booking(Guid.NewGuid(), BookingStatus.Active));

        (await _sut.HasActiveBookingForCopyAsync(copyId)).Should().BeFalse();

        var activeId = Guid.NewGuid();
        await SeedAsync(Booking(copyId, BookingStatus.Active, activeId));
        (await _sut.HasActiveBookingForCopyAsync(copyId)).Should().BeTrue();
        (await _sut.HasActiveBookingForCopyAsync(copyId, activeId)).Should().BeFalse();
    }

    [Fact]
    public async Task FindAsync_filters_by_email_and_sorts_by_due_date()
    {
        var earlier = DateTimeOffset.Parse("2026-11-01T15:00:00Z");
        var later = DateTimeOffset.Parse("2026-11-20T15:00:00Z");

        await SeedAsync(
            Booking(email: "eva@spst.sk", due: later, name: "Eva"),
            Booking(email: "eva@spst.sk", due: earlier, name: "Eva"),
            Booking(email: "peter@spst.sk", due: earlier, name: "Peter"));

        var result = await _sut.FindAsync(new BookingQueryFilter
        {
            BorrowerEmail = "EVA@spst.sk",
            Page = 1,
            PageSize = 10,
            SortBy = "dueDate",
            SortDir = "asc"
        });

        result.TotalCount.Should().Be(2);
        result.Items.Select(b => b.DueDate).Should().Equal(earlier, later);
    }

    [Fact]
    public async Task FindAsync_filters_by_borrower_email_set()
    {
        await SeedAsync(
            Booking(email: "ana@spst.sk", name: "Ana"),
            Booking(email: "bob@spst.sk", name: "Bob"),
            Booking(email: "other@spst.sk", name: "Other"));

        var result = await _sut.FindAsync(new BookingQueryFilter
        {
            BorrowerEmails = ["ANA@spst.sk", "bob@spst.sk"],
            Page = 1,
            PageSize = 10,
        });

        result.TotalCount.Should().Be(2);
        result.Items.Select(b => b.BorrowerEmail.ToLowerInvariant())
            .Should().BeEquivalentTo(["ana@spst.sk", "bob@spst.sk"]);
    }

    [Fact]
    public async Task FindAsync_empty_borrower_emails_returns_none()
    {
        await SeedAsync(Booking(email: "ana@spst.sk"));

        var result = await _sut.FindAsync(new BookingQueryFilter
        {
            BorrowerEmails = [],
            Page = 1,
            PageSize = 10,
        });

        result.TotalCount.Should().Be(0);
    }

    [Fact]
    public async Task FindAsync_pages_sorted_results()
    {
        await SeedAsync(
            Booking(due: DateTimeOffset.Parse("2026-11-01T00:00:00Z")),
            Booking(due: DateTimeOffset.Parse("2026-11-02T00:00:00Z")),
            Booking(due: DateTimeOffset.Parse("2026-11-03T00:00:00Z")));

        var page = await _sut.FindAsync(new BookingQueryFilter
        {
            Page = 2,
            PageSize = 1,
            SortBy = "dueDate",
            SortDir = "asc"
        });

        page.TotalCount.Should().Be(3);
        page.Items.Should().HaveCount(1);
        page.Items[0].DueDate.Should().Be(DateTimeOffset.Parse("2026-11-02T00:00:00Z"));
    }

    [Fact]
    public async Task ListActivePastDueAsync_returns_only_overdue_active_loans()
    {
        var asOf = DateTimeOffset.Parse("2026-11-10T00:00:00Z");
        await SeedAsync(
            Booking(status: BookingStatus.Active, due: asOf.AddDays(-2)),
            Booking(status: BookingStatus.Active, due: asOf.AddDays(2)),
            Booking(status: BookingStatus.Reserved, due: asOf.AddDays(-3)));

        var overdue = await _sut.ListActivePastDueAsync(asOf);

        overdue.Should().ContainSingle()
            .Which.DueDate.Should().Be(asOf.AddDays(-2));
    }

    [Fact]
    public async Task ListDueSoonAsync_filters_window_and_orders_by_due_date()
    {
        var from = DateTimeOffset.Parse("2026-11-10T00:00:00Z");
        var to = from.AddDays(3);
        await SeedAsync(
            Booking(status: BookingStatus.Active, due: from.AddDays(2)),
            Booking(status: BookingStatus.Reserved, due: from.AddHours(4)),
            Booking(status: BookingStatus.Active, due: to.AddDays(2)),
            Booking(status: BookingStatus.Returned, due: from.AddDays(1)));

        var dueSoon = await _sut.ListDueSoonAsync(from, to);

        dueSoon.Should().HaveCount(2);
        dueSoon.Select(b => b.DueDate).Should().BeInAscendingOrder();
    }

    private async Task SeedAsync(params Booking[] bookings)
    {
        _db.Bookings.AddRange(bookings);
        await _db.SaveChangesAsync();
    }

    private static Booking Booking(
        Guid? copyId = null,
        BookingStatus status = BookingStatus.Reserved,
        Guid? id = null,
        string email = "reader@spst.sk",
        DateTimeOffset? due = null,
        string name = "Reader")
    {
        var now = DateTimeOffset.UtcNow;
        return new Booking
        {
            Id = id ?? Guid.NewGuid(),
            BookId = Guid.NewGuid(),
            BookCopyId = copyId,
            BorrowerName = name,
            BorrowerEmail = email,
            Status = status,
            ReservedAt = now,
            DueDate = due ?? now.AddDays(7),
            CreatedAt = now,
            UpdatedAt = now
        };
    }
}
