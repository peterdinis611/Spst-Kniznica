using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;

namespace SpstKniznica.Common.Auth;

public sealed class InternalApiKeyRequirement : IAuthorizationRequirement;

public sealed class InternalApiKeyAuthorizationHandler(
    IOptions<InternalApiOptions> options,
    IHttpContextAccessor httpContextAccessor) : AuthorizationHandler<InternalApiKeyRequirement>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        InternalApiKeyRequirement requirement)
    {
        var accepted = InternalApiKeyResolver.AcceptedIncomingKeys(options.Value);
        if (accepted.Count == 0)
        {
            context.Fail();
            return Task.CompletedTask;
        }

        var http = httpContextAccessor.HttpContext;
        if (http is null)
        {
            context.Fail();
            return Task.CompletedTask;
        }

        if (!http.Request.Headers.TryGetValue(InternalApiOptions.HeaderName, out var provided)
            || string.IsNullOrWhiteSpace(provided))
        {
            context.Fail();
            return Task.CompletedTask;
        }

        if (InternalApiKeyResolver.MatchesAny(provided.ToString(), accepted))
        {
            context.Succeed(requirement);
        }
        else
        {
            context.Fail();
        }

        return Task.CompletedTask;
    }
}
