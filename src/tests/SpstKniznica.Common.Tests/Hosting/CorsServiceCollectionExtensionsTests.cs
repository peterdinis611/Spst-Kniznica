using FluentAssertions;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Hosting.Internal;
using SpstKniznica.Common.Hosting;
using SpstCorsOptions = SpstKniznica.Common.Hosting.CorsOptions;

namespace SpstKniznica.Common.Tests.Hosting;

public class CorsServiceCollectionExtensionsTests
{
    [Fact]
    public void AddSpstCors_registers_named_policy_with_merged_site_url()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Cors:AllowAnyOrigin"] = "false",
                ["Cors:AllowedOrigins:0"] = "http://localhost:3000",
                ["Cors:SiteUrl"] = "https://kniznica.skola.sk/",
            })
            .Build();
        var env = new HostingEnvironment { EnvironmentName = Environments.Production };

        services.AddLogging();
        services.AddSpstCors(config, env);
        using var sp = services.BuildServiceProvider();

        var policyProvider = sp.GetRequiredService<ICorsPolicyProvider>();
        var policy = policyProvider
            .GetPolicyAsync(new DefaultHttpContext(), SpstCorsOptions.PolicyName)
            .GetAwaiter()
            .GetResult();

        policy.Should().NotBeNull();
        policy!.Origins.Should().Contain("http://localhost:3000");
        policy.Origins.Should().Contain("https://kniznica.skola.sk");
    }

    [Fact]
    public void AddSpstCors_ignores_AllowAnyOrigin_outside_Development()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Cors:AllowAnyOrigin"] = "true",
                ["Cors:AllowedOrigins:0"] = "https://kniznica.skola.sk",
            })
            .Build();
        var env = new HostingEnvironment { EnvironmentName = Environments.Production };

        services.AddLogging();
        services.AddSpstCors(config, env);
        using var sp = services.BuildServiceProvider();

        var policyProvider = sp.GetRequiredService<ICorsPolicyProvider>();
        var policy = policyProvider
            .GetPolicyAsync(new DefaultHttpContext(), SpstCorsOptions.PolicyName)
            .GetAwaiter()
            .GetResult();

        policy.Should().NotBeNull();
        policy!.Origins.Should().Contain("https://kniznica.skola.sk");
        policy.Origins.Should().NotBeEmpty();
    }
}
