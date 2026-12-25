namespace AdminService.Services;

/// <summary>
/// Ops-alert mail carries operational state. Recipients must sit on the same
/// allowlist EmailService uses for outbound dispatch.
/// </summary>
public static class AlertRecipientGuard
{
    public static IReadOnlyList<string> Filter(
        IEnumerable<string>? emails,
        IEnumerable<string>? allowedDomains,
        bool requireAllowlist)
    {
        var allowed = (allowedDomains ?? [])
            .Select(d => d.Trim().TrimStart('@'))
            .Where(d => d.Length > 0)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        if (requireAllowlist && allowed.Count == 0)
        {
            return [];
        }

        return (emails ?? [])
            .Select(x => x.Trim())
            .Where(x => x.Contains('@', StringComparison.Ordinal))
            .Where(x => DomainAllowed(x, allowed, requireAllowlist))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    public static bool DomainAllowed(
        string email,
        IReadOnlySet<string> allowedDomains,
        bool requireAllowlist)
    {
        var at = email.LastIndexOf('@');
        if (at < 0 || at >= email.Length - 1)
        {
            return false;
        }

        var domain = email[(at + 1)..];
        if (allowedDomains.Count == 0)
        {
            return !requireAllowlist;
        }

        return allowedDomains.Contains(domain);
    }
}
