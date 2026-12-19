using FluentAssertions;
using LogService.Data;
using LogService.DTOs;
using LogService.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace LogService.Tests.Services;

public class LogRetentionTests : IAsyncLifetime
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
    public async Task PurgeOlderThanAsync_deletes_only_stale_rows()
    {
        await _sut.IngestBatchAsync(new IngestLogBatchRequest
        {
            Entries =
            [
                new()
                {
                    Level = "Warning",
                    Message = "old",
                    OccurredAt = DateTimeOffset.UtcNow.AddDays(-120),
                },
                new()
                {
                    Level = "Error",
                    Message = "fresh",
                    OccurredAt = DateTimeOffset.UtcNow,
                },
            ],
        });

        var deleted = await _sut.PurgeOlderThanAsync(90);
        deleted.Should().Be(1);
        (await _db.Logs.CountAsync()).Should().Be(1);
        (await _sut.GetStatsAsync()).ErrorsLast24Hours.Should().Be(1);
    }
}
