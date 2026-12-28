using FluentAssertions;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using SpstKniznica.Common.Auth;

namespace SpstKniznica.Common.Tests.Auth;

public class EntraAuthRegistrationTests
{
    [Fact]
    public void Disallows_development_auth_outside_Development()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Entra:Enabled"] = "false",
                ["InternalApi:SharedKey"] = "production-grade-internal-api-key-32",
            })
            .Build();

        var act = () => services.AddSpstEntraAuthentication(
            config,
            new FakeHostEnvironment(Environments.Production));

        act.Should()
            .Throw<InvalidOperationException>()
            .WithMessage("*DevelopmentAuthHandler*");
    }

    [Fact]
    public void Allows_development_auth_in_Development()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Entra:Enabled"] = "false",
            })
            .Build();

        var act = () => services.AddSpstEntraAuthentication(
            config,
            new FakeHostEnvironment(Environments.Development));

        act.Should().NotThrow();
    }

    [Fact]
    public void Rejects_insecure_default_internal_key_without_explicit_opt_in()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Entra:Enabled"] = "false",
                ["InternalApi:SharedKey"] = "spst-dev-internal-key-change-me",
                ["InternalApi:AllowInsecureDefaultKey"] = "false",
            })
            .Build();

        var act = () => services.AddSpstEntraAuthentication(
            config,
            new FakeHostEnvironment(Environments.Development));

        act.Should()
            .Throw<InvalidOperationException>()
            .WithMessage("*AllowInsecureDefaultKey*");
    }

    [Fact]
    public void Rejects_default_internal_key_outside_Development()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Entra:Enabled"] = "true",
                ["Entra:TenantId"] = "tenant",
                ["Entra:ClientId"] = "client",
                ["Entra:Audience"] = "api://client",
                ["InternalApi:SharedKey"] = "spst-dev-internal-key-change-me",
                ["InternalApi:AllowInsecureDefaultKey"] = "true",
            })
            .Build();

        var act = () => services.AddSpstEntraAuthentication(
            config,
            new FakeHostEnvironment(Environments.Production));

        act.Should()
            .Throw<InvalidOperationException>()
            .WithMessage("*InternalApi:SharedKey*");
    }

    [Fact]
    public void Rejects_grant_staff_in_development_outside_Development()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Entra:Enabled"] = "true",
                ["Entra:TenantId"] = "tenant",
                ["Entra:ClientId"] = "client",
                ["Entra:Audience"] = "api://client",
                ["Entra:GrantStaffInDevelopment"] = "true",
                ["InternalApi:SharedKey"] = "production-grade-internal-api-key-32",
            })
            .Build();

        var act = () => services.AddSpstEntraAuthentication(
            config,
            new FakeHostEnvironment(Environments.Production));

        act.Should()
            .Throw<InvalidOperationException>()
            .WithMessage("*GrantStaffInDevelopment*");
    }

    [Fact]
    public void Pins_rs256_and_requires_signed_tokens()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Entra:Enabled"] = "true",
                ["Entra:TenantId"] = "tenant",
                ["Entra:ClientId"] = "client",
                ["Entra:Audience"] = "api://client",
                ["InternalApi:RequirePerServiceKeys"] = "true",
                ["InternalApi:IncomingKey"] = "production-grade-incoming-key-32ch",
            })
            .Build();

        services.AddSpstEntraAuthentication(
            config,
            new FakeHostEnvironment(Environments.Production));

        using var provider = services.BuildServiceProvider();
        var jwt = provider.GetRequiredService<IOptionsMonitor<JwtBearerOptions>>()
            .Get(JwtBearerDefaults.AuthenticationScheme);

        jwt.TokenValidationParameters.RequireSignedTokens.Should().BeTrue();
        jwt.TokenValidationParameters.ValidateIssuerSigningKey.Should().BeTrue();
        jwt.TokenValidationParameters.ValidAlgorithms.Should().Equal(SecurityAlgorithms.RsaSha256);
    }

    [Fact]
    public void Accepts_per_service_incoming_key_in_Production()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Entra:Enabled"] = "true",
                ["Entra:TenantId"] = "tenant",
                ["Entra:ClientId"] = "client",
                ["Entra:Audience"] = "api://client",
                ["InternalApi:RequirePerServiceKeys"] = "true",
                ["InternalApi:IncomingKey"] = "production-grade-incoming-key-32ch",
            })
            .Build();

        var act = () => services.AddSpstEntraAuthentication(
            config,
            new FakeHostEnvironment(Environments.Production));

        act.Should().NotThrow();
    }

    [Fact]
    public void Rejects_missing_incoming_key_when_per_service_keys_required()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Entra:Enabled"] = "true",
                ["Entra:TenantId"] = "tenant",
                ["Entra:ClientId"] = "client",
                ["Entra:Audience"] = "api://client",
                ["InternalApi:RequirePerServiceKeys"] = "true",
                ["InternalApi:SharedKey"] = "production-grade-internal-api-key-32",
            })
            .Build();

        var act = () => services.AddSpstEntraAuthentication(
            config,
            new FakeHostEnvironment(Environments.Production));

        act.Should()
            .Throw<InvalidOperationException>()
            .WithMessage("*IncomingKey*");
    }

    [Fact]
    public void Rejects_short_internal_key_outside_Development()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Entra:Enabled"] = "true",
                ["Entra:TenantId"] = "tenant",
                ["Entra:ClientId"] = "client",
                ["Entra:Audience"] = "api://client",
                ["InternalApi:SharedKey"] = "too-short-key",
            })
            .Build();

        var act = () => services.AddSpstEntraAuthentication(
            config,
            new FakeHostEnvironment(Environments.Production));

        act.Should()
            .Throw<InvalidOperationException>()
            .WithMessage("*32 characters*");
    }

    private sealed class FakeHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "tests";
        public string ContentRootPath { get; set; } = ".";
        public IFileProvider ContentRootFileProvider { get; set; } =
            new NullFileProvider();
    }
}
