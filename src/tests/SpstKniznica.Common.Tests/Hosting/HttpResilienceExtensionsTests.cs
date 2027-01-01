using FluentAssertions;
using Microsoft.Extensions.DependencyInjection;
using SpstKniznica.Common.Hosting;

namespace SpstKniznica.Common.Tests.Hosting;

public class HttpResilienceExtensionsTests
{
    [Fact]
    public void AddSpstResilience_registers_named_client_without_throw()
    {
        var services = new ServiceCollection();
        services.AddHttpClient("probe").AddSpstResilienceTight();

        var provider = services.BuildServiceProvider();
        var factory = provider.GetRequiredService<IHttpClientFactory>();
        var client = factory.CreateClient("probe");
        client.Timeout.Should().Be(Timeout.InfiniteTimeSpan);
    }

    [Theory]
    [InlineData(0, 10, 1)]
    [InlineData(5, 3, 2)]
    public void AddSpstResilience_validates_timeouts(double attempt, double total, int retries)
    {
        var services = new ServiceCollection();
        var builder = services.AddHttpClient("x");
        var act = () => builder.AddSpstResilience(attempt, total, retries);
        act.Should().Throw<ArgumentOutOfRangeException>();
    }
}