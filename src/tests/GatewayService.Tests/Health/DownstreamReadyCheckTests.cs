using System.Net;
using FluentAssertions;
using GatewayService.Health;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using NSubstitute;

namespace GatewayService.Tests.Health;

public class DownstreamReadyCheckTests
{
    [Fact]
    public async Task CheckHealthAsync_returns_healthy_on_success()
    {
        var factory = Substitute.For<IHttpClientFactory>();
        factory.CreateClient("gateway-ready")
            .Returns(new HttpClient(new FixedStatusHandler(HttpStatusCode.OK))
            {
                BaseAddress = new Uri("http://127.0.0.1"),
            });

        var sut = new DownstreamReadyCheck("BookService", "http://127.0.0.1/health", factory);
        var result = await sut.CheckHealthAsync(new HealthCheckContext());

        result.Status.Should().Be(HealthStatus.Healthy);
        result.Description.Should().Contain("BookService");
    }

    [Fact]
    public async Task CheckHealthAsync_returns_unhealthy_on_non_success()
    {
        var factory = Substitute.For<IHttpClientFactory>();
        factory.CreateClient("gateway-ready")
            .Returns(new HttpClient(new FixedStatusHandler(HttpStatusCode.ServiceUnavailable))
            {
                BaseAddress = new Uri("http://127.0.0.1"),
            });

        var sut = new DownstreamReadyCheck("AuthService", "http://127.0.0.1/health", factory);
        var result = await sut.CheckHealthAsync(new HealthCheckContext());

        result.Status.Should().Be(HealthStatus.Unhealthy);
        result.Description.Should().Contain("503");
    }

    [Fact]
    public async Task CheckHealthAsync_returns_unhealthy_on_exception()
    {
        var factory = Substitute.For<IHttpClientFactory>();
        factory.CreateClient("gateway-ready")
            .Returns(new HttpClient(new ThrowingHandler())
            {
                BaseAddress = new Uri("http://127.0.0.1"),
            });

        var sut = new DownstreamReadyCheck("RoleService", "http://127.0.0.1/health", factory);
        var result = await sut.CheckHealthAsync(new HealthCheckContext());

        result.Status.Should().Be(HealthStatus.Unhealthy);
        result.Description.Should().Contain("unreachable");
    }

    [Fact]
    public async Task CheckHealthAsync_returns_configured_failure_status()
    {
        var factory = Substitute.For<IHttpClientFactory>();
        factory.CreateClient("gateway-ready")
            .Returns(new HttpClient(new ThrowingHandler())
            {
                BaseAddress = new Uri("http://127.0.0.1"),
            });

        var sut = new DownstreamReadyCheck(
            "AuthorService",
            "http://127.0.0.1/health",
            factory,
            HealthStatus.Degraded);
        var result = await sut.CheckHealthAsync(new HealthCheckContext());

        result.Status.Should().Be(HealthStatus.Degraded);
        result.Description.Should().Contain("unreachable");
    }

    private sealed class FixedStatusHandler(HttpStatusCode status) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(status));
    }

    private sealed class ThrowingHandler : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
            => throw new HttpRequestException("connection refused");
    }
}
