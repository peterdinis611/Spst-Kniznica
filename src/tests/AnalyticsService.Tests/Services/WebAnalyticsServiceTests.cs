using AnalyticsService.Data;
using AnalyticsService.DTOs;
using AnalyticsService.Models;
using AnalyticsService.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Errors;

namespace AnalyticsService.Tests.Services;

public class WebAnalyticsServiceTests : IAsyncLifetime
{
    private AnalyticsDbContext _db = null!;
    private WebAnalyticsService _sut = null!;

    public async Task InitializeAsync()
    {
        var options = new DbContextOptionsBuilder<AnalyticsDbContext>()
            .UseSqlite("DataSource=:memory:")
            .Options;
        _db = new AnalyticsDbContext(options);
        await _db.Database.OpenConnectionAsync();
        await _db.Database.EnsureCreatedAsync();
        _sut = new WebAnalyticsService(_db);
    }

    public async Task DisposeAsync() => await _db.DisposeAsync();

    [Fact]
    public async Task IngestAsync_stores_public_page_view()
    {
        await _sut.IngestAsync(new AnalyticsIngestRequest
        {
            Kind = "page_view",
            Path = "/books",
            VisitorKey = "abc123",
            ReferrerHost = "spst.sk",
        }, CancellationToken.None);

        var stored = await _db.Events.SingleAsync();
        stored.Path.Should().Be("/books");
        stored.Kind.Should().Be("page_view");
        stored.VisitorKey.Should().Be("abc123");
        stored.Source.Should().Be("web");
    }

    [Fact]
    public async Task IngestAsync_rejects_admin_path()
    {
        var act = () => _sut.IngestAsync(new AnalyticsIngestRequest
        {
            Path = "/admin",
        }, CancellationToken.None);

        await act.Should().ThrowAsync<AppValidationException>();
    }

    [Fact]
    public async Task SummarizeAsync_counts_search_and_book_views()
    {
        await _sut.IngestAsync(new AnalyticsIngestRequest
        {
            Path = "/books",
            Query = "fyzika",
            VisitorKey = "one",
        }, CancellationToken.None);
        await _sut.IngestAsync(new AnalyticsIngestRequest
        {
            Path = "/books/c3333333-3333-4333-8333-33333333301b",
            VisitorKey = "two",
        }, CancellationToken.None);

        var summary = await _sut.SummarizeAsync(14, CancellationToken.None);
        summary.PageViews.Should().Be(2);
        summary.UniqueVisitors.Should().Be(2);
        summary.Searches.Should().Be(1);
        summary.BookViews.Should().Be(1);
        summary.TopQueries.Should().ContainSingle(x => x.Key == "fyzika");
        summary.TopBooks.Should().ContainSingle(x => x.Key == "c3333333-3333-4333-8333-33333333301b");
    }

    [Fact]
    public async Task UsageAsync_reports_search_and_book_rates()
    {
        await _sut.IngestAsync(new AnalyticsIngestRequest
        {
            Path = "/books",
            Query = "fyzika",
            VisitorKey = "one",
        }, CancellationToken.None);
        await _sut.IngestAsync(new AnalyticsIngestRequest
        {
            Path = "/",
            VisitorKey = "two",
        }, CancellationToken.None);

        var usage = await _sut.UsageAsync(14, CancellationToken.None);
        usage.PageViews.Should().Be(2);
        usage.Searches.Should().Be(1);
        usage.SearchRate.Should().Be(0.5);
        usage.BookViewRate.Should().Be(0);
    }

    [Fact]
    public async Task PurgeOlderThanAsync_keeps_recent_events()
    {
        _db.Events.Add(new AnalyticsEvent
        {
            Id = Guid.NewGuid(),
            Kind = "page_view",
            Path = "/",
            Source = "web",
            OccurredAt = DateTimeOffset.UtcNow.AddDays(-120),
        });
        _db.Events.Add(new AnalyticsEvent
        {
            Id = Guid.NewGuid(),
            Kind = "page_view",
            Path = "/books",
            Source = "web",
            OccurredAt = DateTimeOffset.UtcNow.AddDays(-2),
        });
        await _db.SaveChangesAsync();

        var deleted = await _sut.PurgeOlderThanAsync(90, CancellationToken.None);
        deleted.Should().Be(1);
        (await _db.Events.CountAsync()).Should().Be(1);
    }
}
