namespace SpstKniznica.Common.Auth;

public sealed class InternalApiOptions
{
    public const string SectionName = "InternalApi";
    public const string HeaderName = "X-Internal-Api-Key";

    /// <summary>
    /// Cluster-wide secret used in Development / LoadTest. Empty = unused.
    /// Production with <see cref="RequirePerServiceKeys"/> ignores this value.
    /// </summary>
    public string SharedKey { get; set; } = string.Empty;

    /// <summary>
    /// Secret this process accepts on <c>/api/internal</c>. Unique per service in Production.
    /// </summary>
    public string IncomingKey { get; set; } = string.Empty;

    /// <summary>
    /// Keys this process presents when calling sibling internals, keyed by target service name.
    /// </summary>
    public Dictionary<string, string> OutboundKeys { get; set; } =
        new(StringComparer.OrdinalIgnoreCase);

    /// <summary>
    /// When true, authorization accepts only <see cref="IncomingKey"/> and callers must use
    /// <see cref="OutboundKeys"/>. Production overlays set this.
    /// </summary>
    public bool RequirePerServiceKeys { get; set; }

    /// <summary>
    /// Development only. Must be explicitly true to allow the well-known local placeholder key.
    /// </summary>
    public bool AllowInsecureDefaultKey { get; set; }
}
