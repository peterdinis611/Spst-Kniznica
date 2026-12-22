using System.Security.Cryptography;
using System.Text;

namespace SpstKniznica.Common.Auth;

public static class InternalApiKeyResolver
{
    public const string InsecureDefaultKey = "spst-dev-internal-key-change-me";

    public static string? ResolveOutbound(InternalApiOptions options, string targetService)
    {
        if (options.OutboundKeys.TryGetValue(targetService, out var specific)
            && !string.IsNullOrWhiteSpace(specific))
        {
            return specific.Trim();
        }

        if (options.RequirePerServiceKeys)
        {
            return null;
        }

        var shared = options.SharedKey?.Trim();
        return string.IsNullOrEmpty(shared) ? null : shared;
    }

    public static IReadOnlyList<string> AcceptedIncomingKeys(InternalApiOptions options)
    {
        var keys = new List<string>(2);
        var incoming = options.IncomingKey?.Trim();
        if (!string.IsNullOrEmpty(incoming))
        {
            keys.Add(incoming);
        }

        if (!options.RequirePerServiceKeys)
        {
            var shared = options.SharedKey?.Trim();
            if (!string.IsNullOrEmpty(shared)
                && !keys.Contains(shared, StringComparer.Ordinal))
            {
                keys.Add(shared);
            }
        }

        return keys;
    }

    public static bool MatchesAny(string provided, IReadOnlyList<string> accepted)
    {
        if (accepted.Count == 0 || string.IsNullOrWhiteSpace(provided))
        {
            return false;
        }

        var providedBytes = Encoding.UTF8.GetBytes(provided.Trim());
        var matched = false;
        foreach (var expected in accepted)
        {
            var expectedBytes = Encoding.UTF8.GetBytes(expected);
            if (providedBytes.Length == expectedBytes.Length
                && CryptographicOperations.FixedTimeEquals(providedBytes, expectedBytes))
            {
                matched = true;
            }
        }

        return matched;
    }

    public static void Apply(HttpRequestMessage request, InternalApiOptions options, string targetService)
    {
        var key = ResolveOutbound(options, targetService);
        if (!string.IsNullOrEmpty(key))
        {
            request.Headers.TryAddWithoutValidation(InternalApiOptions.HeaderName, key);
        }
    }

    public static bool IsStrongSecret(string? value)
    {
        var key = value?.Trim() ?? string.Empty;
        return key.Length >= 32
            && !string.Equals(key, InsecureDefaultKey, StringComparison.Ordinal);
    }
}
