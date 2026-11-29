namespace SpstKniznica.Common.Auth;

public sealed class RoleLookupOptions
{
    public const string SectionName = "RoleLookup";

    /// <summary>
    /// When false, local RoleService assignments are not merged into claims.
    /// RoleService itself must keep this false to avoid self-calls.
    /// </summary>
    public bool Enabled { get; set; } = true;

    /// <summary>Base URL of RoleService (no trailing slash).</summary>
    public string BaseUrl { get; set; } = "http://127.0.0.1:5213";

    /// <summary>In-memory cache TTL for role lookups by object id.</summary>
    public int CacheSeconds { get; set; } = 60;
}
