using BookService.Data;
using BookService.Models;
using BookService.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Errors;

namespace BookService.Tests.Services;

public class InventoryServiceTests : IAsyncLifetime
{
    private BookDbContext _db = null!;
    private InventoryService _sut = null!;

    public async Task InitializeAsync()
    {
        var options = new DbContextOptionsBuilder<BookDbContext>()
            .UseSqlite("DataSource=:memory:")
            .Options;
        _db = new BookDbContext(options);
        await _db.Database.OpenConnectionAsync();
        await _db.Database.EnsureCreatedAsync();
        _sut = new InventoryService(_db);
    }

    public async Task DisposeAsync() => await _db.DisposeAsync();

    [Fact]
    public async Task Scan_and_close_reports_missing_and_unknown()
    {
        var book = new Book
        {
            Id = Guid.NewGuid(),
            Title = "Inventura",
            Author = "SPST",
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        var present = Copy(book.Id, "INV-1", "BC-1");
        var missing = Copy(book.Id, "INV-2", "BC-2");
        _db.Books.Add(book);
        _db.BookCopies.AddRange(present, missing);
        await _db.SaveChangesAsync();

        var session = await _sut.StartAsync("librarian", "jar");
        (await _sut.ScanAsync(session.Id, "INV-1")).Result.Should().Be("matched");
        (await _sut.ScanAsync(session.Id, "UNKNOWN")).Result.Should().Be("unknown");

        var report = await _sut.CloseAsync(session.Id);
        report.MatchedCount.Should().Be(1);
        report.Missing.Should().ContainSingle(c => c.InventoryNumber == "INV-2");
        report.UnknownScans.Should().ContainSingle(s => s.Code == "UNKNOWN");
    }

    [Fact]
    public async Task StartAsync_rejects_second_open_session()
    {
        await _sut.StartAsync("a", null);
        var act = async () => await _sut.StartAsync("b", null);
        await act.Should().ThrowAsync<ConflictException>();
    }

    private static BookCopy Copy(Guid bookId, string inventory, string barcode) => new()
    {
        Id = Guid.NewGuid(),
        BookId = bookId,
        InventoryNumber = inventory,
        Barcode = barcode,
        Status = BookCopyStatus.Available,
        CreatedAt = DateTimeOffset.UtcNow,
        UpdatedAt = DateTimeOffset.UtcNow,
    };
}
