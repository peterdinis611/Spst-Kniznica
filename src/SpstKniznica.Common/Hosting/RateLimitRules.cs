using Microsoft.AspNetCore.Http;

namespace SpstKniznica.Common.Hosting;

/// <summary>
/// Path and method classification shared by the global limiter and named policies.
/// </summary>
public static class RateLimitRules
{
    public const string GlobalLane = "g";
    public const string PublicReadLane = "r";
    public const string SensitiveWriteLane = "w";
    public const string DataExportLane = "x";
    public const string InternalLane = "i";

    public static bool IsExemptPath(PathString path)
    {
        if (path.StartsWithSegments("/health")
            || path.StartsWithSegments("/metrics")
            || path.StartsWithSegments("/swagger")
            || path.StartsWithSegments("/api/auth/config"))
        {
            return true;
        }

        var value = path.Value;
        return value is not null
            && (value.Contains("/swagger/", StringComparison.OrdinalIgnoreCase)
                || value.EndsWith("/swagger", StringComparison.OrdinalIgnoreCase));
    }

    public static bool IsInternalPath(PathString path)
        => path.StartsWithSegments("/api/internal");

    public static bool SkipLimiter(HttpRequest request)
        => HttpMethods.IsOptions(request.Method) || IsExemptPath(request.Path);

    /// <summary>
    /// Lane for the gateway reverse-proxy policy.
    /// Null means the edge policy does not count this request (exempt, CORS preflight, or internal).
    /// </summary>
    public static string? EdgeLane(string method, PathString path)
    {
        if (HttpMethods.IsOptions(method) || IsExemptPath(path) || IsInternalPath(path))
        {
            return null;
        }

        if (HttpMethods.IsPost(method)
            || HttpMethods.IsPut(method)
            || HttpMethods.IsPatch(method)
            || HttpMethods.IsDelete(method))
        {
            return SensitiveWriteLane;
        }

        if (IsDataExport(path))
        {
            return DataExportLane;
        }

        return PublicReadLane;
    }

    public static string PartitionKey(string lane, string service, string clientKey)
    {
        var safeService = service.Trim().Replace(':', '_');
        if (safeService.Length == 0)
        {
            safeService = "app";
        }

        return $"{lane}:{safeService}:{clientKey}";
    }

    private static bool IsDataExport(PathString path)
    {
        var value = path.Value;
        if (string.IsNullOrEmpty(value))
        {
            return false;
        }

        return value.Contains("/export", StringComparison.OrdinalIgnoreCase)
            || value.EndsWith(".csv", StringComparison.OrdinalIgnoreCase);
    }
}
