using System.Globalization;
using System.Text;
using AdminService.DTOs;

namespace AdminService.Services;

public static class AdminAlertMailComposer
{
    private static readonly CultureInfo Slovak = CultureInfo.GetCultureInfo("sk-SK");

    public static (string Subject, string Body) Compose(
        AdminAlertsDto snapshot,
        string reason,
        string publicSiteUrl)
    {
        var critical = snapshot.Alerts.Count(a => a.Severity == "critical");
        var subject = snapshot.Alerts.Count == 0
            ? "[SPST] Prevádzkové alerty sú vyriešené"
            : critical > 0
                ? $"[SPST] Kritický alert: {snapshot.AlertCount} prevádzkových problémov"
                : $"[SPST] Prevádzkový alert: {snapshot.AlertCount} upozornení";

        var site = publicSiteUrl.TrimEnd('/');
        var body = new StringBuilder();
        body.AppendLine("Ahoj admin,");
        body.AppendLine();
        body.AppendLine(reason);
        body.AppendLine($"Stav k {FormatTime(snapshot.GeneratedAt)}.");
        body.AppendLine();
        body.AppendLine("Prehľad");
        body.AppendLine($"- Služby: {snapshot.Overview.HealthyCount} zdravých, {snapshot.Overview.UnhealthyCount} mimo prevádzky");
        if (snapshot.Overview.ErrorsLast24Hours is { } errors)
        {
            body.AppendLine($"- Logy za 24 h: {errors} chýb z {snapshot.Overview.LogLast24Hours ?? 0} záznamov");
        }

        if (snapshot.Overview.FailedEmailCount is { } failed)
        {
            body.AppendLine($"- E-maily Failed: {failed}");
        }

        if (snapshot.Overview.DiskFreeRatio is { } free)
        {
            var bytes = snapshot.Overview.DiskFreeBytes is { } freeBytes && snapshot.Overview.DiskTotalBytes is { } total
                ? $", {FormatBytes(freeBytes)} z {FormatBytes(total)}"
                : "";
            body.AppendLine($"- Disk {snapshot.Overview.DiskName ?? "/"}: {FormatPercent(free)} voľných{bytes}");
        }

        foreach (var alert in snapshot.Alerts)
        {
            body.AppendLine();
            body.AppendLine($"=== {alert.Severity.ToUpperInvariant()} · {alert.Title} ===");
            body.AppendLine($"Zdroj: {alert.Source}");
            body.AppendLine($"Kód: {alert.Code}");
            body.AppendLine(alert.Message);
            foreach (var fact in alert.Facts)
            {
                body.AppendLine($"- {fact.Label}: {fact.Value}");
            }

            if (alert.Incidents.Count > 0)
            {
                body.AppendLine();
                body.AppendLine("Incidenty:");
                foreach (var incident in alert.Incidents)
                {
                    body.AppendLine($"* {incident.Title} ({incident.Count}×, naposledy {FormatTime(incident.LastOccurredAt)})");
                    body.AppendLine($"  {incident.Summary}");
                    if (!string.IsNullOrWhiteSpace(incident.Source))
                    {
                        body.AppendLine($"  Služby: {incident.Source}");
                    }

                    foreach (var sample in incident.Samples.Take(4))
                    {
                        AppendSample(body, sample, indent: "  ");
                    }
                }
            }
            else if (alert.Samples.Count > 0)
            {
                body.AppendLine();
                body.AppendLine("Posledné záznamy:");
                foreach (var sample in alert.Samples.Take(6))
                {
                    AppendSample(body, sample, indent: "");
                }
            }
        }

        body.AppendLine();
        body.AppendLine($"Panel alertov: {site}/admin#/tools/alerts");
        body.AppendLine("SPST Knižnica");

        var text = body.ToString();
        if (text.Length > 45_000)
        {
            text = text[..45_000] + "\n…\nDetail je skrátený. Plný panel: " + site + "/admin#/tools/alerts\n";
        }

        return (subject, text);
    }

    private static void AppendSample(StringBuilder body, AdminAlertSampleDto sample, string indent)
    {
        body.AppendLine($"{indent}- {FormatTime(sample.OccurredAt)} · {sample.Source ?? "?"} · {sample.Level}");
        body.AppendLine($"{indent}  {sample.Message}");
        if (!string.IsNullOrWhiteSpace(sample.TraceId))
        {
            body.AppendLine($"{indent}  Trace: {sample.TraceId}");
        }

        if (!string.IsNullOrWhiteSpace(sample.Exception))
        {
            body.AppendLine($"{indent}  {sample.Exception}");
        }

        body.AppendLine($"{indent}  Id: {sample.Id}");
    }

    private static string FormatTime(string value) =>
        DateTimeOffset.TryParse(value, Slovak, DateTimeStyles.RoundtripKind, out var parsed)
            ? parsed.ToLocalTime().ToString("d. M. yyyy HH:mm:ss", Slovak)
            : value;

    private static string FormatPercent(double ratio) =>
        string.Create(Slovak, $"{ratio:P0}");

    private static string FormatBytes(long bytes)
    {
        string[] units = ["B", "kB", "MB", "GB", "TB"];
        double value = bytes;
        var unit = 0;
        while (value >= 1024 && unit < units.Length - 1)
        {
            value /= 1024;
            unit++;
        }

        return string.Create(Slovak, $"{value:0.#} {units[unit]}");
    }
}
