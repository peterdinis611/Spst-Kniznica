using AdminService.Data;
using AdminService.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using SpstKniznica.Common.Auth;

namespace AdminService.Tests.Services;

public class AuditRetentionTests : IAsyncLifetime
{
    private AdminDbContext _db = null!;
    private AuditLogService _sut = null!;

    public async Task InitializeAsync()
    {
        var options = new DbContextOptionsBuilder<AdminDbContext>()
            .UseSqlite("DataSource=:memory:")
            .Options;
        _db = new AdminDbContext(options);
        await _db.Database.OpenConnectionAsync();
        await _db.Database.EnsureCreatedAsync();
        _sut = new AuditLogService(_db, NullLogger<AuditLogService>.Instance);
    }

    public async Task DisposeAsync() => await _db.DisposeAsync();

    [Fact]
    public async Task PurgeOlderThanAsync_keeps_recent_audit()
    {
        await _sut.WriteAsync(new AuditEntry
        {
            Action = "old",
            EntityType = "Book",
            EntityId = "1",
            Roles = "Admin",
            OccurredAt = DateTimeOffset.UtcNow.AddDays(-400),
        });
        await _sut.WriteAsync(new AuditEntry
        {
            Action = "new",
            EntityType = "Book",
            EntityId = "2",
            Roles = "Admin",
            OccurredAt = DateTimeOffset.UtcNow,
        });

        var deleted = await _sut.PurgeOlderThanAsync(365);
        deleted.Should().Be(1);
        (await _db.AuditLogs.SingleAsync()).Action.Should().Be("new");
    }
}
