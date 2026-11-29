using System.Security.Claims;
using Microsoft.Extensions.Logging;

namespace SpstKniznica.Common.Auth;

public static class LocalRoleClaimsEnricher
{
    public static async Task EnrichAsync(
        ClaimsPrincipal? principal,
        ILocalRoleLookup lookup,
        ILogger? logger = null,
        CancellationToken cancellationToken = default)
    {
        if (principal?.Identity is not ClaimsIdentity identity)
        {
            return;
        }

        var objectId = principal.GetObjectId();
        if (string.IsNullOrWhiteSpace(objectId))
        {
            return;
        }

        IReadOnlyList<string> localRoles;
        try
        {
            localRoles = await lookup.GetRolesAsync(objectId, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger?.LogWarning(ex, "Failed to enrich local roles for {ObjectId}", objectId);
            return;
        }

        foreach (var role in localRoles)
        {
            if (string.IsNullOrWhiteSpace(role))
            {
                continue;
            }

            if (!identity.HasClaim(ClaimTypes.Role, role))
            {
                identity.AddClaim(new Claim(ClaimTypes.Role, role));
            }
        }
    }
}
