using FluentAssertions;
using Microsoft.AspNetCore.Http;
using SpstKniznica.Common.Hosting;

namespace SpstKniznica.Common.Tests.Hosting;

public class RateLimitRulesTests
{
    [Fact]
    public void Partition_key_includes_the_service_name()
    {
        RateLimitRules.PartitionKey("r", "BookService", "u:student-1")
            .Should().Be("r:BookService:u:student-1");
    }

    [Fact]
    public void Internal_and_user_lanes_do_not_share_a_key()
    {
        var user = RateLimitRules.PartitionKey("g", "BookingService", "ip:127.0.0.1");
        var internalCall = RateLimitRules.PartitionKey("i", "BookingService", "ip:127.0.0.1");

        user.Should().NotBe(internalCall);
        internalCall.Should().Be("i:BookingService:ip:127.0.0.1");
    }

    [Theory]
    [InlineData("GET", "/api/books", "r")]
    [InlineData("GET", "/api/books/export", "x")]
    [InlineData("GET", "/api/bookings/desk/daily.csv", "x")]
    [InlineData("POST", "/api/books", "w")]
    [InlineData("PUT", "/api/auth/settings", "w")]
    [InlineData("GET", "/api/bookings/favorites", "r")]
    public void Edge_lane_follows_method_and_path(string method, string path, string lane)
    {
        RateLimitRules.EdgeLane(method, new PathString(path)).Should().Be(lane);
    }

    [Theory]
    [InlineData("OPTIONS", "/api/books")]
    [InlineData("GET", "/health")]
    [InlineData("GET", "/api/auth/config")]
    [InlineData("GET", "/books/swagger/index.html")]
    [InlineData("POST", "/api/internal/audit")]
    public void Edge_lane_skips_exempt_and_internal_paths(string method, string path)
    {
        RateLimitRules.EdgeLane(method, new PathString(path)).Should().BeNull();
    }

    [Fact]
    public void Production_redis_loss_fails_closed_unless_memory_fallback_is_allowed()
    {
        var production = new RateLimitingOptions
        {
            UseRedis = true,
            RequireRedis = true,
            AllowMemoryFallback = false,
        };
        var softened = new RateLimitingOptions
        {
            UseRedis = true,
            RequireRedis = true,
            AllowMemoryFallback = true,
        };

        production.FailClosedOnRedisLoss.Should().BeTrue();
        softened.FailClosedOnRedisLoss.Should().BeFalse();
        new RateLimitingOptions().FailClosedOnRedisLoss.Should().BeFalse();
    }
}
