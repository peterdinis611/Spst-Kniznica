using FluentAssertions;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using SpstKniznica.Common.Hosting;

namespace SpstKniznica.Common.Tests.Hosting;

public class NetworkIsolationExtensionsTests
{
    [Fact]
    public void UseSpstNetworkIsolation_is_noop_when_bind_loopback_disabled()
    {
        var previous = Environment.GetEnvironmentVariable("ASPNETCORE_URLS");
        try
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_URLS", null);
            var builder = WebApplication.CreateBuilder(new WebApplicationOptions
            {
                EnvironmentName = "Production",
            });
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Network:BindLoopbackOnly"] = "false",
                ["Network:ListenUrl"] = "http://127.0.0.1:5200",
            });

            var returned = builder.UseSpstNetworkIsolation();
            returned.Should().BeSameAs(builder);
        }
        finally
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_URLS", previous);
        }
    }

    [Fact]
    public void UseSpstNetworkIsolation_honours_existing_ASPNETCORE_URLS()
    {
        var previous = Environment.GetEnvironmentVariable("ASPNETCORE_URLS");
        try
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_URLS", "http://0.0.0.0:5200");
            var builder = WebApplication.CreateBuilder(new WebApplicationOptions
            {
                EnvironmentName = "Production",
            });
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Network:BindLoopbackOnly"] = "true",
                ["Network:ListenUrl"] = "http://127.0.0.1:5200",
            });

            var act = () => builder.UseSpstNetworkIsolation();
            act.Should().Throw<InvalidOperationException>()
                .WithMessage("*non-loopback*");
        }
        finally
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_URLS", previous);
        }
    }

    [Fact]
    public void UseSpstNetworkIsolation_allows_loopback_ASPNETCORE_URLS_in_production()
    {
        var previous = Environment.GetEnvironmentVariable("ASPNETCORE_URLS");
        try
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_URLS", "http://127.0.0.1:5200");
            var builder = WebApplication.CreateBuilder(new WebApplicationOptions
            {
                EnvironmentName = "Production",
            });
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Network:BindLoopbackOnly"] = "true",
                ["Network:ListenUrl"] = "http://127.0.0.1:5200",
            });

            var act = () => builder.UseSpstNetworkIsolation();
            act.Should().NotThrow();
        }
        finally
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_URLS", previous);
        }
    }

    [Fact]
    public void UseSpstNetworkIsolation_applies_listen_url_when_env_unset()
    {
        var previous = Environment.GetEnvironmentVariable("ASPNETCORE_URLS");
        try
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_URLS", null);
            var builder = WebApplication.CreateBuilder(new WebApplicationOptions
            {
                EnvironmentName = "Production",
            });
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Network:BindLoopbackOnly"] = "true",
                ["Network:ListenUrl"] = "http://127.0.0.1:5213",
            });

            var act = () => builder.UseSpstNetworkIsolation();
            act.Should().NotThrow();
        }
        finally
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_URLS", previous);
        }
    }
}
