using FluentAssertions;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using SpstKniznica.Caching;

namespace SpstKniznica.Caching.Tests;

public class MemoryAppCacheTests
{
    [Fact]
    public async Task Set_get_and_inspect_keep_ttl()
    {
        var cache = CreateCache();
        await cache.SetAsync("demo:hello", new CacheProbe(true), TimeSpan.FromSeconds(30));

        var value = await cache.GetAsync<CacheProbe>("demo:hello");
        value.Should().NotBeNull();
        value!.Ok.Should().BeTrue();

        await cache.SetManyAsync(
            new Dictionary<string, CacheProbe>
            {
                ["demo:a"] = new(true),
                ["demo:b"] = new(false),
            },
            TimeSpan.FromSeconds(30));
        var many = await cache.GetManyAsync<CacheProbe>(["demo:a", "demo:b", "demo:missing"]);
        many.Should().HaveCount(2);
        many["demo:a"].Ok.Should().BeTrue();
        many["demo:b"].Ok.Should().BeFalse();
        many.Should().NotContainKey("demo:missing");

        var entry = await cache.GetEntryAsync("demo:hello");
        entry.Should().NotBeNull();
        entry!.Found.Should().BeTrue();
        entry.TtlSeconds.Should().BeInRange(1, 30);
        entry.SizeBytes.Should().BeGreaterThan(0);
    }

    [Fact]
    public async Task List_caps_and_prefix_delete_are_counted()
    {
        var cache = CreateCache();
        for (var i = 0; i < 5; i++)
        {
            await cache.SetAsync($"books:list:{i}", i, TimeSpan.FromMinutes(1));
        }

        await cache.SetAsync("author:1", 1, TimeSpan.FromMinutes(1));

        var page = await cache.ListKeysPageAsync("books:*", take: 3);
        page.Keys.Should().HaveCount(3);
        page.Truncated.Should().BeTrue();

        var removed = await cache.RemoveByPrefixCountedAsync("books:list:");
        removed.Should().Be(5);
        (await cache.ListKeysPageAsync("books:*")).Keys.Should().BeEmpty();
        (await cache.GetAsync<int>("author:1")).Should().Be(1);
    }

    [Fact]
    public async Task Invalidate_catalog_drops_book_and_author_keys()
    {
        var cache = CreateCache();
        await cache.SetAsync("books:list:p:1", 1, TimeSpan.FromMinutes(1));
        await cache.SetAsync("author:abc", 1, TimeSpan.FromMinutes(1));
        await cache.SetAsync("booking:1", 1, TimeSpan.FromMinutes(1));

        var removed = await cache.InvalidateScopesAsync(["catalog"]);
        removed.Should().Be(2);
        (await cache.GetAsync<int>("booking:1")).Should().Be(1);
    }

    [Fact]
    public async Task Expired_keys_disappear_from_listing()
    {
        var cache = CreateCache();
        await cache.SetAsync("demo:short", "x", TimeSpan.FromMilliseconds(40));
        await Task.Delay(80);
        var page = await cache.ListKeysPageAsync("demo:*");
        page.Keys.Should().BeEmpty();
        (await cache.GetEntryAsync("demo:short")).Should().BeNull();
    }

    [Fact]
    public async Task GetOrSet_runs_factory_once_under_contention()
    {
        var cache = CreateCache();
        var calls = 0;
        var tasks = Enumerable.Range(0, 20).Select(_ =>
            cache.GetOrSetAsync(
                "books:list:demo",
                async ct =>
                {
                    Interlocked.Increment(ref calls);
                    await Task.Delay(40, ct);
                    return new { n = 1 };
                },
                TimeSpan.FromSeconds(20)));

        var results = await Task.WhenAll(tasks);
        results.Should().OnlyContain(r => r.n == 1);
        calls.Should().Be(1);
    }

    [Fact]
    public async Task Cancelled_waiter_does_not_abort_shared_fill()
    {
        var cache = CreateCache();
        var started = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var calls = 0;

        using var cts = new CancellationTokenSource();
        var first = cache.GetOrSetAsync(
            "books:list:slow",
            async _ =>
            {
                Interlocked.Increment(ref calls);
                started.SetResult();
                await release.Task;
                return new { n = 7 };
            },
            TimeSpan.FromSeconds(20),
            cts.Token);

        await started.Task;
        var second = cache.GetOrSetAsync(
            "books:list:slow",
            _ => Task.FromResult(new { n = 7 }),
            TimeSpan.FromSeconds(20));

        cts.Cancel();
        var firstAct = async () => await first;
        await firstAct.Should().ThrowAsync<OperationCanceledException>();

        release.SetResult();
        var result = await second;
        result.n.Should().Be(7);
        calls.Should().Be(1);
    }

    [Fact]
    public async Task Stats_count_prefixes_and_hits()
    {
        var cache = CreateCache();
        await cache.SetAsync("books:list:p:1", 1, TimeSpan.FromMinutes(1));
        await cache.GetAsync<int>("books:list:p:1");
        await cache.GetAsync<int>("missing");

        var stats = await cache.GetStatsAsync();
        stats.Backend.Should().Be("memory");
        stats.KeyCount.Should().Be(1);
        stats.Hits.Should().BeGreaterThan(0);
        stats.Misses.Should().BeGreaterThan(0);
        stats.Prefixes.Should().Contain(item => item.Prefix == CacheKeys.BookListPrefix && item.Count == 1);
    }

    private sealed record CacheProbe(bool Ok);

    private static MemoryAppCache CreateCache() =>
        new(
            new MemoryCache(new MemoryCacheOptions()),
            Options.Create(new CacheOptions { InstanceName = "t:", DefaultTtlSeconds = 60 }),
            NullLogger<MemoryAppCache>.Instance);
}
