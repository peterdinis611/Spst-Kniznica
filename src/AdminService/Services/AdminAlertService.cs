using System.Globalization;
using System.Text.RegularExpressions;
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

    public Task<AdminAlertsDto> GetAlertsAsync(
        System.Security.Claims.ClaimsPrincipal user,
        CancellationToken cancellationToken)
        => GetAlertsAsync(user.Identity?.Name ?? "staff", cancellationToken);

    public async Task<AdminAlertsDto> GetAlertsAsync(
        string actor,
        CancellationToken cancellationToken)
    {
        var probe = await dashboard.ProbeAsync(cancellationToken);
        var alerts = new List<AdminAlertDto>();

        foreach (var service in probe.Services.Where(s => !s.Healthy && !s.Degraded))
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
                    Fact("Živé", SlovakStatus(service.LiveStatus ?? service.Status)),
                    Fact("Pripravenosť", service.ReadyAvailable ? SlovakStatus(service.ReadyStatus ?? "—") : "bez /health/ready"),
                    Fact("Health URL", service.Url),
                    Fact("Odozva", service.LatencyMs is { } ms ? $"{ms} ms" : "—"),
                    Fact("Detail", string.IsNullOrWhiteSpace(service.Detail) ? "—" : service.Detail),
                ],
            });
        }

        foreach (var service in probe.Services.Where(s => s.Degraded))
        {
            alerts.Add(new AdminAlertDto
            {
                Severity = "warning",
                Source = service.Name,
                Code = "service.degraded",
                Title = "Služba je degradovaná",
                Message = $"{service.Name} beží, ale pripravenosť hlási {SlovakStatus(service.ReadyStatus ?? service.Status)}.",
                Href = "/tools/health",
                Facts =
                [
                    Fact("Služba", service.Name),
                    Fact("Živé", SlovakStatus(service.LiveStatus ?? "Healthy")),
                    Fact("Pripravenosť", SlovakStatus(service.ReadyStatus ?? service.Status)),
                    Fact("Odozva live", service.LatencyMs is { } liveMs ? $"{liveMs} ms" : "—"),
                    Fact("Odozva ready", service.ReadyLatencyMs is { } readyMs ? $"{readyMs} ms" : "—"),
                    Fact("Detail", string.IsNullOrWhiteSpace(service.Detail) ? "—" : service.Detail),
                ],
            });
        }

        var email = await downstream.GetJsonAsync<EmailStatusSnapshot>(
            "Services:EmailService",
            "http://127.0.0.1:5212",
            "/api/internal/emails/status",
            cancellationToken,
            internalAuth: true);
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
            "/api/internal/logs/stats",
            cancellationToken,
            internalAuth: true);

        IReadOnlyList<AdminAlertSampleDto> errorSamples = [];
        IReadOnlyList<AdminAlertIncidentDto> incidents = [];
        IReadOnlyList<AdminAlertSeriesPointDto> errorsBySource = [];
        IReadOnlyList<AdminAlertSeriesPointDto> errorsByHour = [];
        if (logs is { ErrorsLast24Hours: > 0 })
        {
            var details = await LoadErrorLogDetailsAsync(cancellationToken);
            errorSamples = details.Samples;
            incidents = details.Incidents;
            errorsBySource = details.ErrorsBySource;
            errorsByHour = details.ErrorsByHour;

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
                Facts =
                [
                    Fact("Chyby za 24 h", logs.ErrorsLast24Hours.ToString(Slovak)),
                    Fact("Incidenty", incidents.Count.ToString(Slovak)),
                    Fact("Záznamy za 24 h", logs.Last24Hours.ToString(Slovak)),
                    Fact("Celkom v úložisku", logs.Total.ToString(Slovak)),
                    Fact("Prah varovania", $"{LogErrorWarningThreshold} a viac"),
                    Fact("Prah kritický", $"{LogErrorCriticalThreshold} a viac"),
                ],
                Samples = errorSamples,
                Incidents = incidents,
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
            Actor = string.IsNullOrWhiteSpace(actor) ? "staff" : actor,
            AlertCount = alerts.Count,
            Overview = new AdminAlertOverviewDto
            {
                HealthyCount = probe.HealthyCount,
                DegradedCount = probe.DegradedCount,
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
                ErrorsBySource = errorsBySource,
                ErrorsByHour = errorsByHour,
            },
            Alerts = alerts,
        };
    }

    private async Task<ErrorLogDetails> LoadErrorLogDetailsAsync(CancellationToken cancellationToken)
    {
        var errors = await QueryLogsAsync("Error", cancellationToken);
        var fatals = await QueryLogsAsync("Fatal", cancellationToken);
        var combined = errors.Concat(fatals)
            .OrderByDescending(x => x.OccurredAt)
            .ToList();

        var samples = combined
            .Take(ErrorSampleLimit)
            .Select(MapSample)
            .ToList();

        var incidents = combined
            .GroupBy(x => Classify(x).Key)
            .Select(group =>
            {
                var latest = group.OrderByDescending(x => x.OccurredAt).First();
                var classified = Classify(latest);
                var sources = group
                    .Select(x => x.SourceService)
                    .Where(x => !string.IsNullOrWhiteSpace(x))
                    .Distinct(StringComparer.Ordinal)
                    .ToList();
                return new AdminAlertIncidentDto
                {
                    Key = classified.Key,
                    Kind = classified.Kind,
                    Title = classified.Title,
                    Summary = classified.Summary,
                    Source = sources.Count == 1 ? sources[0] : string.Join(" · ", sources),
                    Count = group.Count(),
                    LastOccurredAt = latest.OccurredAt.ToString("O"),
                    Samples = group
                        .OrderByDescending(x => x.OccurredAt)
                        .Take(6)
                        .Select(MapSample)
                        .ToList(),
                };
            })
            .OrderByDescending(x => x.LastOccurredAt)
            .ToList();

        var errorsBySource = combined
            .GroupBy(x => string.IsNullOrWhiteSpace(x.SourceService) ? "neznámy zdroj" : ShortService(x.SourceService!))
            .OrderByDescending(g => g.Count())
            .ThenBy(g => g.Key, StringComparer.Ordinal)
            .Select(g => new AdminAlertSeriesPointDto
            {
                Label = g.Key,
                Count = g.Count(),
            })
            .ToList();

        return new ErrorLogDetails(samples, incidents, errorsBySource, BuildHourlySeries(combined));
    }

    private async Task<IReadOnlyList<LogEntrySnapshot>> QueryLogsAsync(
        string level,
        CancellationToken cancellationToken)
    {
        var first = await QueryLogPageAsync(level, 1, cancellationToken);
        if (first.Count == 0)
        {
            return first;
        }

        if (first.Count < 100)
        {
            return first;
        }

        var second = await QueryLogPageAsync(level, 2, cancellationToken);
        return first.Concat(second).ToList();
    }

    private async Task<IReadOnlyList<LogEntrySnapshot>> QueryLogPageAsync(
        string level,
        int page,
        CancellationToken cancellationToken)
    {
        var result = await downstream.GetJsonAsync<LogPageSnapshot>(
            "Services:LogService",
            "http://127.0.0.1:5214",
            $"/api/internal/logs?level={Uri.EscapeDataString(level)}&page={page}&pageSize=100&sortBy=occurredAt&sortDir=desc",
            cancellationToken,
            internalAuth: true);
        return result?.Items ?? [];
    }

    private static IReadOnlyList<AdminAlertSeriesPointDto> BuildHourlySeries(
        IReadOnlyList<LogEntrySnapshot> rows)
    {
        var end = DateTimeOffset.UtcNow;
        var start = new DateTimeOffset(end.Year, end.Month, end.Day, end.Hour, 0, 0, TimeSpan.Zero)
            .AddHours(-23);
        var buckets = new int[24];
        foreach (var row in rows)
        {
            var hours = (int)Math.Floor((row.OccurredAt.ToUniversalTime() - start).TotalHours);
            if (hours is >= 0 and < 24)
            {
                buckets[hours]++;
            }
        }

        return buckets
            .Select((count, index) =>
            {
                var at = start.AddHours(index);
                return new AdminAlertSeriesPointDto
                {
                    Label = at.ToString("HH:mm", CultureInfo.InvariantCulture),
                    At = at.ToString("O"),
                    Count = count,
                };
            })
            .ToList();
    }

    private static AdminAlertSampleDto MapSample(LogEntrySnapshot x) =>
        new()
        {
            Id = x.Id,
            OccurredAt = x.OccurredAt.ToString("O"),
            Level = x.Level,
            Source = x.SourceService,
            Message = Truncate(x.Message, 280),
            TraceId = x.TraceId,
            Exception = string.IsNullOrWhiteSpace(x.Exception)
                ? null
                : Truncate(FirstLine(x.Exception), 220),
        };

    private static ClassifiedIncident Classify(LogEntrySnapshot entry)
    {
        var haystack = $"{entry.Message}\n{entry.Exception}";
        if (Contains(haystack, "waitlist/mine") ||
            (Contains(haystack, "DateTimeOffset") && Contains(haystack, "ORDER BY")))
        {
            return new ClassifiedIncident(
                "waitlist",
                "waitlist-mine",
                "Waitlist čitateľa padá",
                "GET /api/bookings/waitlist/mine končí chybou 500. SQLite nevie radiť stĺpce DateTimeOffset.");
        }

        var column = Regex.Match(
            haystack,
            @"ADD COLUMN\s+\\*""?(?<name>[A-Za-z0-9_]+)",
            RegexOptions.IgnoreCase);
        if (Contains(haystack, "ALTER TABLE") && column.Success)
        {
            var name = column.Groups["name"].Value;
            return new ClassifiedIncident(
                "schema",
                $"schema-{name}",
                $"Schéma: stĺpec {name}",
                "Štart služby skúšal pridať stĺpec, ktorý v SQLite už existuje.");
        }

        if (Contains(haystack, "address already in use") || Contains(haystack, "Failed to bind"))
        {
            return new ClassifiedIncident(
                "bind",
                "bind-in-use",
                "Port služby bol obsadený",
                "Druhý štart tej istej služby nenašiel voľný port.");
        }

        if (Contains(haystack, "127.0.0.1:5214") ||
            (Contains(haystack, "CentralLogHttpClient") && Contains(haystack, "Connection refused")))
        {
            return new ClassifiedIncident(
                "log-sink",
                "log-sink-down",
                "Centrálny log bol nedostupný",
                "Služby sa počas štartu nevedeli pripojiť na LogService :5214.");
        }

        if (Contains(haystack, "OnTimeout") && Contains(haystack, "CentralLogHttpClient"))
        {
            return new ClassifiedIncident(
                "log-sink",
                "log-sink-timeout",
                "Centrálny log neodpovedal včas",
                "Odoslanie záznamu do LogService vypršalo.");
        }

        var http = Regex.Match(
            entry.Message,
            @"HTTP\s+""(?<method>[A-Z]+)""\s+""(?<path>[^""]+)""\s+responded\s+(?<status>\d+)",
            RegexOptions.IgnoreCase);
        if (http.Success)
        {
            var method = http.Groups["method"].Value;
            var path = http.Groups["path"].Value;
            var status = http.Groups["status"].Value;
            return new ClassifiedIncident(
                "http",
                $"http-{method}-{path}-{status}",
                $"{method} {path} → {status}",
                $"{ShortService(entry.SourceService ?? "služba")} vrátila HTTP {status}.");
        }

        var first = FirstLine(entry.Message);
        return new ClassifiedIncident(
            "other",
            $"other-{first}",
            Truncate(first, 72),
            "Pozri technický detail záznamu.");
    }

    private static bool Contains(string haystack, string needle) =>
        haystack.Contains(needle, StringComparison.OrdinalIgnoreCase);

    private static string FirstLine(string value)
    {
        var trimmed = value.Trim();
        var breakAt = trimmed.IndexOfAny(['\r', '\n']);
        return breakAt < 0 ? trimmed : trimmed[..breakAt];
    }

    private static string ShortService(string name) =>
        name.EndsWith("Service", StringComparison.OrdinalIgnoreCase)
            ? name[..^"Service".Length]
            : name;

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
        "Healthy" => "v poriadku",
        "Degraded" => "degradovaná",
        "Unhealthy" => "mimo prevádzky",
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

    private sealed record ErrorLogDetails(
        IReadOnlyList<AdminAlertSampleDto> Samples,
        IReadOnlyList<AdminAlertIncidentDto> Incidents,
        IReadOnlyList<AdminAlertSeriesPointDto> ErrorsBySource,
        IReadOnlyList<AdminAlertSeriesPointDto> ErrorsByHour);

    private sealed record ClassifiedIncident(
        string Kind,
        string Key,
        string Title,
        string Summary);
}
