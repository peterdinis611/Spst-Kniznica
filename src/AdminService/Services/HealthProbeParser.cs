using System.Globalization;
using System.Text.Json;

namespace AdminService.Services;

/// <summary>
/// Parses ASP.NET health bodies (plain text or <c>{"status":"..."}</c>) and optional /metrics JSON.
/// </summary>
public static class HealthProbeParser
{
    public const int DetailLimit = 240;

    public static string Classify(int? httpStatus, string? body, bool unreachable)
    {
        if (unreachable || httpStatus is null)
        {
            return "Unreachable";
        }

        var parsed = ParseStatus(body);
        if (parsed is not null)
        {
            if (httpStatus is < 200 or >= 300
                && parsed is "Healthy" or "Degraded")
            {
                return $"HTTP {httpStatus}";
            }

            return parsed;
        }

        if (httpStatus is >= 200 and < 300)
        {
            return "Healthy";
        }

        return $"HTTP {httpStatus}";
    }

    public static string? ParseStatus(string? body)
    {
        if (string.IsNullOrWhiteSpace(body))
        {
            return null;
        }

        var trimmed = body.Trim();
        if (trimmed.StartsWith('{'))
        {
            try
            {
                using var doc = JsonDocument.Parse(trimmed);
                if (doc.RootElement.ValueKind == JsonValueKind.Object
                    && doc.RootElement.TryGetProperty("status", out var status)
                    && status.ValueKind == JsonValueKind.String)
                {
                    return Canonical(status.GetString());
                }
            }
            catch (JsonException)
            {
                return Truncate(trimmed);
            }
        }

        return Canonical(trimmed);
    }

    public static bool IsSuccess(int? httpStatus, string status)
        => httpStatus is >= 200 and < 300
           && status is "Healthy" or "Degraded";

    public static bool IsDegraded(string status)
        => string.Equals(status, "Degraded", StringComparison.OrdinalIgnoreCase);

    public static string? DetailFrom(string? body, string status)
    {
        if (string.IsNullOrWhiteSpace(body))
        {
            return status is "Healthy" ? null : status;
        }

        var trimmed = body.Trim();
        if (trimmed.Equals("Healthy", StringComparison.OrdinalIgnoreCase)
            || trimmed.Equals("""{"status":"Healthy"}""", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        return Truncate(trimmed);
    }

    public static MetricsSnapshot? ParseMetrics(string? json)
    {
        if (string.IsNullOrWhiteSpace(json) || !json.TrimStart().StartsWith('{'))
        {
            return null;
        }

        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object)
            {
                return null;
            }

            Dictionary<string, double>? gauges = null;
            if (root.TryGetProperty("gauges", out var gaugesEl)
                && gaugesEl.ValueKind == JsonValueKind.Object)
            {
                gauges = [];
                foreach (var prop in gaugesEl.EnumerateObject())
                {
                    if (TryNumber(prop.Value, out var number))
                    {
                        gauges[prop.Name] = number;
                    }
                }

                if (gauges.Count == 0)
                {
                    gauges = null;
                }
            }

            JsonElement process = default;
            var hasProcess = root.TryGetProperty("process", out process)
                && process.ValueKind == JsonValueKind.Object;
            JsonElement http = default;
            var hasHttp = root.TryGetProperty("http", out http)
                && http.ValueKind == JsonValueKind.Object;

            return new MetricsSnapshot(
                ReadInt(root, "uptimeSeconds"),
                hasProcess ? ReadLong(process, "workingSetBytes") : null,
                hasProcess ? ReadInt(process, "threadCount") : null,
                hasHttp ? ReadInt(http, "total") : null,
                hasHttp ? ReadInt(http, "status5xx") : null,
                hasHttp ? ReadDouble(http, "avgDurationMs") : null,
                gauges);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    public static string Truncate(string value, int max = DetailLimit)
        => value.Length <= max ? value : value[..max] + "…";

    private static string? Canonical(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        if (trimmed.Equals("Healthy", StringComparison.OrdinalIgnoreCase)
            || trimmed.Equals("OK", StringComparison.OrdinalIgnoreCase)
            || trimmed.Equals("UP", StringComparison.OrdinalIgnoreCase))
        {
            return "Healthy";
        }

        if (trimmed.Equals("Degraded", StringComparison.OrdinalIgnoreCase))
        {
            return "Degraded";
        }

        if (trimmed.Equals("Unhealthy", StringComparison.OrdinalIgnoreCase)
            || trimmed.Equals("DOWN", StringComparison.OrdinalIgnoreCase))
        {
            return "Unhealthy";
        }

        return Truncate(trimmed, 48);
    }

    private static int? ReadInt(JsonElement parent, string name)
        => parent.TryGetProperty(name, out var el) && el.TryGetInt32(out var value) ? value : null;

    private static long? ReadLong(JsonElement parent, string name)
        => parent.TryGetProperty(name, out var el) && el.TryGetInt64(out var value) ? value : null;

    private static double? ReadDouble(JsonElement parent, string name)
        => parent.TryGetProperty(name, out var el) && TryNumber(el, out var value) ? value : null;

    private static bool TryNumber(JsonElement el, out double value)
    {
        if (el.ValueKind == JsonValueKind.Number && el.TryGetDouble(out value))
        {
            return true;
        }

        if (el.ValueKind == JsonValueKind.String
            && double.TryParse(el.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out value))
        {
            return true;
        }

        value = 0;
        return false;
    }
}

public readonly record struct MetricsSnapshot(
    int? UptimeSeconds,
    long? WorkingSetBytes,
    int? ThreadCount,
    int? HttpTotal,
    int? Http5xx,
    double? HttpAvgDurationMs,
    IReadOnlyDictionary<string, double>? Gauges);
