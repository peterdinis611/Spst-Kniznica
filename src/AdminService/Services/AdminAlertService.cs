using System.Globalization;
using AdminService.DTOs;

namespace AdminService.Services;

public sealed class AdminAlertService(
    AdminDashboardService dashboard,
    AdminDownstreamClient downstream,
    IConfiguration configuration)
{
    private const int LogErrorWarningThreshold = 1;
    private const int LogErrorCriticalThreshold = 20;
    private const int EmailFailedCriticalThreshold = 10;
    private const int ErrorSampleLimit = 8;
    private static readonly CultureInfo Slovak = CultureInfo.GetCultureInfo("sk-SK");

    public async Task<AdminAlertsDto> GetAlertsAsync(
        System.Security.Claims.ClaimsPrincipal user,
        CancellationToken cancellationToken)
    {
        var probe = await dashboard.ProbeAsync(cancellationToken);
        var alerts = new List<AdminAlertDto>();

        foreach (var service in probe.Services.Where(s => !s.Healthy))
        {
            alerts.Add(new AdminAlertDto
            {
                Severity = "critical",
                Source = service.Name,
                Code = "service.unhealthy",
                Title = "Služba nie je dostupná",
                Message = $"{service.Name} hlási stav {SlovakStatus(service.Status)}.",
                Href = "/tools/health",
                Facts =
                [
                    Fact("Služba", service.Name),
                    Fact("Stav", SlovakStatus(service.Status)),
                    Fact("Health URL", service.Url),
                    Fact("Odozva", service.LatencyMs is { } ms ? $"{ms} ms" : "—"),
                ],
            });
        }

        var email = await downstream.GetJsonAsync<EmailStatusSnapshot>(
            "Services:EmailService",
            "http://127.0.0.1:5212",
            "/api/emails/status",
            cancellationToken,
            forwardAuth: true);
        if (email is { FailedCount: > 0 })
        {
            alerts.Add(new AdminAlertDto
            {
                Severity = email.FailedCount >= EmailFailedCriticalThreshold ? "critical" : "warning",
                Source = "EmailService",
                Code = "email.failed",
                Title = "Zlyhané e-maily",
                Message = email.FailedCount == 1
                    ? "1 e-mail ostal v stave Failed."
                    : $"{email.FailedCount} e-mailov ostalo v stave Failed.",
                Href = "/tools/emails",
                Facts =
                [
                    Fact("Failed", email.FailedCount.ToString(Slovak)),
                    Fact("Nedávne správy", email.RecentCount.ToString(Slovak)),
                    Fact("SMTP", email.SmtpEnabled ? "zapnuté" : "vypnuté"),
                    Fact("Host", $"{email.Host}:{email.Port}"),
                    Fact("Prah kritický", $"{EmailFailedCriticalThreshold} a viac"),
                ],
            });
        }

        var logs = await downstream.GetJsonAsync<LogStatsSnapshot>(
            "Services:LogService",
            "http://127.0.0.1:5214",
            "/api/logs/stats",
            cancellationToken,
            forwardAuth: true);

        IReadOnlyList<AdminAlertSampleDto> errorSamples = [];
        if (logs is { ErrorsLast24Hours: > 0 })
        {
            var (samples, sourceFacts) = await LoadErrorLogDetailsAsync(cancellationToken);
            errorSamples = samples;

            var facts = new List<AdminAlertFactDto>
            {
                Fact("Chyby za 24 h", logs.ErrorsLast24Hours.ToString(Slovak)),
                Fact("Záznamy za 24 h", logs.Last24Hours.ToString(Slovak)),
                Fact("Celkom v úložisku", logs.Total.ToString(Slovak)),
                Fact("Prah varovania", $"{LogErrorWarningThreshold} a viac"),
                Fact("Prah kritický", $"{LogErrorCriticalThreshold} a viac"),
            };
            facts.AddRange(sourceFacts);

            alerts.Add(new AdminAlertDto
            {
                Severity = logs.ErrorsLast24Hours >= LogErrorCriticalThreshold ? "critical" : "warning",
                Source = "LogService",
                Code = "logs.errors",
                Title = "Chybové záznamy v logoch",
                Message = logs.ErrorsLast24Hours == 1
                    ? "Za posledných 24 hodín pribudol 1 chybový záznam (Error alebo Fatal)."
                    : $"Za posledných 24 hodín pribudlo {logs.ErrorsLast24Hours} chybových záznamov (Error alebo Fatal).",
                Href = "/logs",
                Facts = facts,
                Samples = errorSamples,
            });
        }

        var disk = ProbeDisk();
        if (disk is { } diskInfo && diskInfo.FreeRatio < diskInfo.MinFreeRatio)
        {
            alerts.Add(new AdminAlertDto
            {
                Severity = diskInfo.FreeRatio < diskInfo.CriticalRatio ? "critical" : "warning",
                Source = "host",
                Code = "disk.low",
                Title = "Málo voľného miesta na disku",
                Message =
                    $"Na {diskInfo.Name} ostáva {FormatPercent(diskInfo.FreeRatio)} voľného miesta. Prah varovania je {FormatPercent(diskInfo.MinFreeRatio)}.",
                Facts =
                [
                    Fact("Zväzok", diskInfo.Name),
                    Fact("Voľné miesto", FormatPercent(diskInfo.FreeRatio)),
                    Fact("Voľné bajty", FormatBytes(diskInfo.FreeBytes)),
                    Fact("Celková kapacita", FormatBytes(diskInfo.TotalBytes)),
                    Fact("Prah varovania", FormatPercent(diskInfo.MinFreeRatio)),
                    Fact("Prah kritický", FormatPercent(diskInfo.CriticalRatio)),
                ],
            });
        }

        var minFree = configuration.GetValue("Alerts:MinFreeDiskRatio", 0.08);
        return new AdminAlertsDto
        {
            GeneratedAt = DateTimeOffset.UtcNow.ToString("O"),
            Actor = user.Identity?.Name ?? "staff",
            AlertCount = alerts.Count,
            Overview = new AdminAlertOverviewDto
            {
                HealthyCount = probe.HealthyCount,
                UnhealthyCount = probe.UnhealthyCount,
                EmailsAvailable = email is not null,
                SmtpEnabled = email?.SmtpEnabled,
                EmailHost = email?.Host,
                EmailPort = email?.Port,
                EmailRecentCount = email?.RecentCount,
                FailedEmailCount = email?.FailedCount,
                LogsAvailable = logs is not null,
                LogTotal = logs?.Total,
                LogLast24Hours = logs?.Last24Hours,
                ErrorsLast24Hours = logs?.ErrorsLast24Hours,
                LogErrorWarningThreshold = LogErrorWarningThreshold,
                LogErrorCriticalThreshold = LogErrorCriticalThreshold,
                DiskName = disk?.Name,
                DiskFreeRatio = disk?.FreeRatio,
                DiskFreeBytes = disk?.FreeBytes,
                DiskTotalBytes = disk?.TotalBytes,
                MinFreeDiskRatio = disk?.MinFreeRatio ?? minFree,
                CriticalFreeDiskRatio = disk?.CriticalRatio ?? minFree / 2,
            },
            Alerts = alerts,
        };
    }

    private async Task<(IReadOnlyList<AdminAlertSampleDto> Samples, IReadOnlyList<AdminAlertFactDto> SourceFacts)>
        LoadErrorLogDetailsAsync(CancellationToken cancellationToken)
    {
        var errors = await QueryLogsAsync("Error", cancellationToken);
        var fatals = await QueryLogsAsync("Fatal", cancellationToken);
        var combined = errors.Concat(fatals)
            .OrderByDescending(x => x.OccurredAt)
            .ToList();

        var samples = combined
            .Take(ErrorSampleLimit)
            .Select(x => new AdminAlertSampleDto
            {
                Id = x.Id,
                OccurredAt = x.OccurredAt.ToString("O"),
                Level = x.Level,
                Source = x.SourceService,
                Message = Truncate(x.Message, 280),
                TraceId = x.TraceId,
                Exception = string.IsNullOrWhiteSpace(x.Exception)
                    ? null
                    : Truncate(x.Exception, 400),
            })
            .ToList();

        var sourceFacts = combined
            .GroupBy(x => string.IsNullOrWhiteSpace(x.SourceService) ? "neznámy zdroj" : x.SourceService!)
            .OrderByDescending(g => g.Count())
            .ThenBy(g => g.Key, StringComparer.Ordinal)
            .Select(g => Fact($"Zdroj · {g.Key}", g.Count().ToString(Slovak)))
            .ToList();

        return (samples, sourceFacts);
    }

    private async Task<IReadOnlyList<LogEntrySnapshot>> QueryLogsAsync(
        string level,
        CancellationToken cancellationToken)
    {
        var page = await downstream.GetJsonAsync<LogPageSnapshot>(
            "Services:LogService",
            "http://127.0.0.1:5214",
            $"/api/logs?level={Uri.EscapeDataString(level)}&page=1&pageSize=50&sortBy=occurredAt&sortDir=desc",
            cancellationToken,
            forwardAuth: true);
        return page?.Items ?? [];
    }

    private DiskSnapshot? ProbeDisk()
    {
        try
        {
            var root = Path.GetPathRoot(AppContext.BaseDirectory);
            if (string.IsNullOrWhiteSpace(root))
            {
                return null;
            }

            var drive = new DriveInfo(root);
            if (!drive.IsReady || drive.TotalSize <= 0)
            {
                return null;
            }

            var minFree = configuration.GetValue("Alerts:MinFreeDiskRatio", 0.08);
            return new DiskSnapshot(
                drive.Name,
                (double)drive.AvailableFreeSpace / drive.TotalSize,
                drive.AvailableFreeSpace,
                drive.TotalSize,
                minFree,
                minFree / 2);
        }
        catch
        {
            // Disk probe is best-effort.
            return null;
        }
    }

    private static AdminAlertFactDto Fact(string label, string value) =>
        new() { Label = label, Value = value };

    private static string SlovakStatus(string status) => status switch
    {
        "Unreachable" => "nedostupná",
        _ => status,
    };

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

    private static string Truncate(string value, int max) =>
        value.Length <= max ? value : value[..max] + "…";

    private sealed class EmailStatusSnapshot
    {
        public bool SmtpEnabled { get; set; }
        public string Host { get; set; } = string.Empty;
        public int Port { get; set; }
        public int RecentCount { get; set; }
        public int FailedCount { get; set; }
    }

    private sealed class LogStatsSnapshot
    {
        public int Total { get; set; }
        public int Last24Hours { get; set; }
        public int ErrorsLast24Hours { get; set; }
    }

    private sealed class LogPageSnapshot
    {
        public List<LogEntrySnapshot> Items { get; set; } = [];
    }

    private sealed class LogEntrySnapshot
    {
        public Guid Id { get; set; }
        public DateTimeOffset OccurredAt { get; set; }
        public string Level { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public string? SourceService { get; set; }
        public string? TraceId { get; set; }
        public string? Exception { get; set; }
    }

    private sealed record DiskSnapshot(
        string Name,
        double FreeRatio,
        long FreeBytes,
        long TotalBytes,
        double MinFreeRatio,
        double CriticalRatio);
}
