using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using AdminService.DTOs;

namespace AdminService.Services;

public static class AdminAlertFingerprint
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    public static string Compute(AdminAlertsDto snapshot)
    {
        var canonical = Canonical(snapshot);
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(canonical));
        return Convert.ToHexString(bytes);
    }

    public static string Canonical(AdminAlertsDto snapshot)
    {
        var rows = snapshot.Alerts
            .OrderBy(a => a.Code, StringComparer.Ordinal)
            .ThenBy(a => a.Source, StringComparer.Ordinal)
            .Select(alert => new
            {
                alert.Code,
                alert.Source,
                alert.Severity,
                Metric = Metric(alert, snapshot.Overview),
                Incidents = (alert.Incidents ?? [])
                    .OrderBy(i => i.Key, StringComparer.Ordinal)
                    .Select(i => $"{i.Key}:{i.Count}")
                    .ToArray(),
            });
        return JsonSerializer.Serialize(rows, JsonOptions);
    }

    public static string DescribeChange(string? previousCanonical, AdminAlertsDto current)
    {
        if (current.Alerts.Count == 0)
        {
            return "Prevádzkové alerty sú vyriešené.";
        }

        if (string.IsNullOrWhiteSpace(previousCanonical) || previousCanonical == "[]")
        {
            return current.Alerts.Count == 1
                ? "Objavil sa nový prevádzkový alert."
                : $"Objavili sa {current.Alerts.Count} prevádzkové alerty.";
        }

        var previous = Parse(previousCanonical);
        var previousKeys = previous.Select(Key).ToHashSet(StringComparer.Ordinal);
        var currentRows = current.Alerts
            .Select(alert => new AlertSnap(alert.Code, alert.Source, alert.Severity, Metric(alert, current.Overview)))
            .ToList();
        var currentKeys = currentRows.Select(Key).ToHashSet(StringComparer.Ordinal);

        var added = currentRows.Where(row => !previousKeys.Contains(Key(row))).ToList();
        if (added.Count > 0)
        {
            return added.Count == 1
                ? $"Pribudol alert {added[0].Code} ({added[0].Source})."
                : $"Pribudlo {added.Count} nových alertov.";
        }

        var worsened = currentRows.Where(row =>
        {
            var before = previous.FirstOrDefault(p => Key(p) == Key(row));
            return before is not null
                && SeverityRank(row.Severity) > SeverityRank(before.Severity);
        }).ToList();
        if (worsened.Count > 0)
        {
            return $"Alert {worsened[0].Code} sa zhoršil na {worsened[0].Severity}.";
        }

        return "Prevádzkový alert sa rozvinul — zmenil sa rozsah alebo detail.";
    }

    private static string Metric(AdminAlertDto alert, AdminAlertOverviewDto overview) =>
        alert.Code switch
        {
            "logs.errors" =>
                $"{overview.ErrorsLast24Hours}|{string.Join(",", (alert.Incidents ?? []).OrderBy(i => i.Key, StringComparer.Ordinal).Select(i => $"{i.Key}:{i.Count}"))}",
            "disk.low" =>
                overview.DiskFreeRatio is { } ratio
                    ? Math.Round(ratio * 1000).ToString()
                    : alert.Message,
            "email.failed" => overview.FailedEmailCount?.ToString() ?? alert.Message,
            "service.unhealthy" => $"{alert.Source}|{alert.Severity}|{Fact(alert, "Stav")}",
            _ => $"{alert.Severity}|{alert.Message}",
        };

    private static string? Fact(AdminAlertDto alert, string label) =>
        alert.Facts.FirstOrDefault(f => f.Label == label)?.Value;

    private static string Key(AlertSnap row) => $"{row.Code}|{row.Source}";

    private static int SeverityRank(string severity) => severity switch
    {
        "critical" => 3,
        "warning" => 2,
        "info" => 1,
        _ => 0,
    };

    private static IReadOnlyList<AlertSnap> Parse(string canonical)
    {
        try
        {
            using var doc = JsonDocument.Parse(canonical);
            if (doc.RootElement.ValueKind != JsonValueKind.Array)
            {
                return [];
            }

            return doc.RootElement.EnumerateArray()
                .Select(row => new AlertSnap(
                    row.TryGetProperty("code", out var code) ? code.GetString() ?? "" : "",
                    row.TryGetProperty("source", out var source) ? source.GetString() ?? "" : "",
                    row.TryGetProperty("severity", out var severity) ? severity.GetString() ?? "" : "",
                    row.TryGetProperty("metric", out var metric) ? metric.GetString() ?? "" : ""))
                .ToList();
        }
        catch (JsonException)
        {
            return [];
        }
    }

    private sealed record AlertSnap(string Code, string Source, string Severity, string Metric);
}
