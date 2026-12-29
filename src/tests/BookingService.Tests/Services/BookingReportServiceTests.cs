using BookingService.Data;
using BookingService.Interfaces;
using BookingService.Models;
using BookingService.Services;
using FluentAssertions;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using NSubstitute;

namespace BookingService.Tests.Services;

public class BookingReportServiceTests : IAsyncLifetime
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");
    private BookingDbContext _db = null!;
    private BookingReportService _sut = null!;
    private IBookCatalogLookup _catalog = null!;

    public async Task InitializeAsync()
    {
        await _connection.OpenAsync();
        var options = new DbContextOptionsBuilder<BookingDbContext>()
            .UseSqlite(_connection)
            .Options;
        _db = new BookingDbContext(options);
        await _db.Database.EnsureCreatedAsync();

        _catalog = Substitute.For<IBookCatalogLookup>();
        _catalog.GetBooksAsync(Arg.Any<IEnumerable<Guid>>(), Arg.Any<CancellationToken>())
            .Returns(new Dictionary<Guid, BookAvailabilitySnapshot>());
        var roles = Substitute.For<IRoleDirectory>();
        roles.GetEmailsByClassAsync("III.A", Arg.Any<CancellationToken>())
            .Returns(["eva@spst.sk", "jan@spst.sk"]);

        _sut = new BookingReportService(_db, new BookingDtoEnricher(_catalog), roles);
    }

    public async Task DisposeAsync()
    {
        await _db.DisposeAsync();
        await _connection.DisposeAsync();
    }

    [Fact]
    public async Task Summary_counts_period_and_history_filters_reader()
    {
        var bookId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        _db.Bookings.AddRange(
            Loan(bookId, "eva@spst.sk", BookingStatus.Active, now.AddDays(-2)),
            Loan(bookId, "peter@spst.sk", BookingStatus.Returned, now.AddDays(-3)),
            Loan(Guid.NewGuid(), "eva@spst.sk", BookingStatus.Overdue, now.AddDays(-40)));
        await _db.SaveChangesAsync();

        var summary = await _sut.GetSummaryAsync(now.AddDays(-7), now.AddDays(1));
        summary.Total.Should().Be(2);
        summary.TopBooks.Should().ContainSingle(x => x.BookId == bookId && x.Count == 2);

        var history = await _sut.GetReaderHistoryAsync("EVA@spst.sk");
        history.Total.Should().Be(2);
        history.Overdue.Should().Be(1);

        var classroom = await _sut.GetClassHistoryAsync("III.A");
        classroom.Total.Should().Be(2);
        classroom.Items.Should().OnlyContain(i => i.BorrowerEmail == "eva@spst.sk");
    }

    [Fact]
    public async Task Class_report_enriches_all_open_items_in_one_catalog_call()
    {
        var bookA = Guid.NewGuid();
        var bookB = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        _db.Bookings.AddRange(
            Loan(bookA, "eva@spst.sk", BookingStatus.Active, now.AddDays(-2)),
            Loan(bookB, "jan@spst.sk", BookingStatus.Overdue, now.AddDays(-3)));
        await _db.SaveChangesAsync();

        _catalog.GetBooksAsync(Arg.Any<IEnumerable<Guid>>(), Arg.Any<CancellationToken>())
            .Returns(call =>
            {
                var ids = call.ArgAt<IEnumerable<Guid>>(0).Distinct().ToArray();
                return ids.ToDictionary(
                    id => id,
                    id => new BookAvailabilitySnapshot(
                        1,
                        1,
                        id == bookA ? "Fyzika" : "Dejepis",
                        "Autor"));
            });

        var report = await _sut.GetClassReportAsync("III.A");

        report.Rows.Should().HaveCount(2);
        report.Rows.SelectMany(row => row.Items).Select(item => item.BookTitle)
            .Should().BeEquivalentTo("Fyzika", "Dejepis");
        await _catalog.Received(1).GetBooksAsync(Arg.Any<IEnumerable<Guid>>(), Arg.Any<CancellationToken>());
    }

    private static Booking Loan(Guid bookId, string email, BookingStatus status, DateTimeOffset reserved) => new()
    {
        Id = Guid.NewGuid(),
        BookId = bookId,
        BorrowerName = email,
        BorrowerEmail = email,
        Status = status,
        ReservedAt = reserved,
        DueDate = reserved.AddDays(14),
        CreatedAt = reserved,
        UpdatedAt = reserved,
    };
}
