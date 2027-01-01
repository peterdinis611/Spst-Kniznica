using FluentAssertions;
using LogService.Data;
using LogService.DTOs;
using LogService.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace LogService.Tests.Services;

public class ApplicationLogServiceTests : IAsyncLifetime
{
    private LogDbContext _db = null!;
    private ApplicationLogService _sut = null!;

    public async Task InitializeAsync()
    {
        var options = new DbContextOptionsBuilder<LogDbContext>()
            .UseSqlite("DataSource=:memory:")
            .Options;
        _db = new LogDbContext(options);
        await _db.Database.OpenConnectionAsync();
        await _db.Database.EnsureCreatedAsync();
        _sut = new ApplicationLogService(_db, NullLogger<ApplicationLogService>.Instance);
    }

    public async Task DisposeAsync() => await _db.DisposeAsync();

    [Fact]
    public async Task IngestBatchAsync_stores_entries()
    {
        var count = await _sut.IngestBatchAsync(new IngestLogBatchRequest
        {
            Entries =
            [
                new IngestLogEntryRequest
                {
                    Level = "Warning",
                    Message = "Something went sideways",
                    SourceService = "BookService",
                    Category = "BookService.Controllers.BooksController",
                    TraceId = "abc",
                },
            ],
        });

        count.Should().Be(1);
        var stored = await _db.Logs.SingleAsync();
        stored.Level.Should().Be("Warning");
        stored.SourceService.Should().Be("BookService");
        stored.TraceId.Should().Be("abc");
    }

    [Fact]
    public async Task SearchAsync_filters_by_level_and_service()
    {
        await _sut.IngestBatchAsync(new IngestLogBatchRequest
        {
            Entries =
            [
                new() { Level = "Warning", Message = "w1", SourceService = "BookService" },
                new() { Level = "Error", Message = "e1", SourceService = "BookService" },
                new() { Level = "Warning", Message = "w2", SourceService = "EmailService" },
            ],
        });

        var page = await _sut.SearchAsync(new ApplicationLogQuery
        {
            Level = "Warning",
            SourceService = "BookService",
            Page = 1,
            PageSize = 20,
        });

        page.TotalCount.Should().Be(1);
        page.Items.Should().ContainSingle(x => x.Message == "w1");
    }

    [Fact]
    public async Task SearchAsync_pages_and_keeps_total()
    {
        await _sut.IngestBatchAsync(new IngestLogBatchRequest
        {
            Entries =
            [
                new() { Level = "Warning", Message = "a", SourceService = "BookService" },
                new() { Level = "Warning", Message = "b", SourceService = "BookService" },
                new() { Level = "Warning", Message = "c", SourceService = "BookService" },
            ],
        });

        var page = await _sut.SearchAsync(new ApplicationLogQuery
        {
            Level = "Warning",
            Page = 2,
            PageSize = 1,
            SortBy = "occurredAt",
            SortDir = "desc",
        });

        page.TotalCount.Should().Be(3);
        page.Items.Should().HaveCount(1);
    }

    [Fact]
    public async Task GetByIdAsync_returns_null_when_missing()
    {
        var item = await _sut.GetByIdAsync(Guid.NewGuid());
        item.Should().BeNull();
    }

    [Fact]
    public async Task DeleteByIdAsync_removes_single_entry()
    {
        await _sut.IngestBatchAsync(new IngestLogBatchRequest
        {
            Entries = [new() { Level = "Error", Message = "gone", SourceService = "BookService" }],
        });
        var id = (await _db.Logs.SingleAsync()).Id;

        (await _sut.DeleteByIdAsync(id)).Should().BeTrue();
        (await _db.Logs.CountAsync()).Should().Be(0);
        (await _sut.DeleteByIdAsync(id)).Should().BeFalse();
    }

    [Fact]
    public async Task DeleteByIdsAsync_removes_subset()
    {
        await _sut.IngestBatchAsync(new IngestLogBatchRequest
        {
            Entries =
            [
                new() { Level = "Warning", Message = "keep", SourceService = "BookService" },
                new() { Level = "Error", Message = "drop-a", SourceService = "BookService" },
                new() { Level = "Error", Message = "drop-b", SourceService = "BookService" },
            ],
        });
        var ids = await _db.Logs.OrderBy(x => x.Message).Select(x => x.Id).ToListAsync();

        var deleted = await _sut.DeleteByIdsAsync([ids[0], ids[1]]);
        deleted.Should().Be(2);
        (await _db.Logs.SingleAsync()).Message.Should().Be("keep");
    }
}
