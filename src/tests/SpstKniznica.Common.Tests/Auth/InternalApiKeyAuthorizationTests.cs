using FluentAssertions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using SpstKniznica.Common.Auth;

namespace SpstKniznica.Common.Tests.Auth;

public class InternalApiKeyAuthorizationTests
{
    [Fact]
    public async Task Succeeds_when_header_matches_shared_key()
    {
        var http = new DefaultHttpContext();
        http.Request.Headers[InternalApiOptions.HeaderName] = "secret-key";
        var accessor = new HttpContextAccessor { HttpContext = http };
        var handler = new InternalApiKeyAuthorizationHandler(
            Options.Create(new InternalApiOptions { SharedKey = "secret-key" }),
            accessor);

        var authContext = new AuthorizationHandlerContext(
            [new InternalApiKeyRequirement()],
            new System.Security.Claims.ClaimsPrincipal(),
            resource: null);

        await handler.HandleAsync(authContext);
        authContext.HasSucceeded.Should().BeTrue();
    }

    [Fact]
    public async Task Fails_when_header_missing_or_wrong()
    {
        var http = new DefaultHttpContext();
        http.Request.Headers[InternalApiOptions.HeaderName] = "wrong";
        var accessor = new HttpContextAccessor { HttpContext = http };
        var handler = new InternalApiKeyAuthorizationHandler(
            Options.Create(new InternalApiOptions { SharedKey = "secret-key" }),
            accessor);

        var authContext = new AuthorizationHandlerContext(
            [new InternalApiKeyRequirement()],
            new System.Security.Claims.ClaimsPrincipal(),
            resource: null);

        await handler.HandleAsync(authContext);
        authContext.HasSucceeded.Should().BeFalse();
        authContext.HasFailed.Should().BeTrue();
    }

    [Fact]
    public async Task Succeeds_with_incoming_key_when_per_service_keys_required()
    {
        var http = new DefaultHttpContext();
        http.Request.Headers[InternalApiOptions.HeaderName] = "incoming-secret";
        var accessor = new HttpContextAccessor { HttpContext = http };
        var handler = new InternalApiKeyAuthorizationHandler(
            Options.Create(new InternalApiOptions
            {
                IncomingKey = "incoming-secret",
                SharedKey = "shared-legacy",
                RequirePerServiceKeys = true,
            }),
            accessor);

        var authContext = new AuthorizationHandlerContext(
            [new InternalApiKeyRequirement()],
            new System.Security.Claims.ClaimsPrincipal(),
            resource: null);

        await handler.HandleAsync(authContext);
        authContext.HasSucceeded.Should().BeTrue();
    }

    [Fact]
    public async Task Rejects_shared_key_when_per_service_keys_required()
    {
        var http = new DefaultHttpContext();
        http.Request.Headers[InternalApiOptions.HeaderName] = "shared-legacy";
        var accessor = new HttpContextAccessor { HttpContext = http };
        var handler = new InternalApiKeyAuthorizationHandler(
            Options.Create(new InternalApiOptions
            {
                IncomingKey = "incoming-secret",
                SharedKey = "shared-legacy",
                RequirePerServiceKeys = true,
            }),
            accessor);

        var authContext = new AuthorizationHandlerContext(
            [new InternalApiKeyRequirement()],
            new System.Security.Claims.ClaimsPrincipal(),
            resource: null);

        await handler.HandleAsync(authContext);
        authContext.HasSucceeded.Should().BeFalse();
        authContext.HasFailed.Should().BeTrue();
    }

    [Fact]
    public async Task Fails_closed_when_shared_key_empty()
    {
        var http = new DefaultHttpContext();
        http.Request.Headers[InternalApiOptions.HeaderName] = "anything";
        var accessor = new HttpContextAccessor { HttpContext = http };
        var handler = new InternalApiKeyAuthorizationHandler(
            Options.Create(new InternalApiOptions { SharedKey = "" }),
            accessor);

        var authContext = new AuthorizationHandlerContext(
            [new InternalApiKeyRequirement()],
            new System.Security.Claims.ClaimsPrincipal(),
            resource: null);

        await handler.HandleAsync(authContext);
        authContext.HasSucceeded.Should().BeFalse();
        authContext.HasFailed.Should().BeTrue();
    }
}
