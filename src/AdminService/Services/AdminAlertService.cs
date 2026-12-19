using AdminService.DTOs;

namespace AdminService.Services;

public sealed class AdminAlertService(
    AdminDashboardService dashboard,
    AdminDownstreamClient downstream,
    IConfiguration configuration)
{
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
                Message = $"{service.Name} is {service.Status}",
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
                Severity = email.FailedCount >= 10 ? "critical" : "warning",
                Source = "EmailService",
                Code = "email.failed",
                Message = $"{email.FailedCount} email(s) in Failed state",
            });
        }

        var logs = await downstream.GetJsonAsync<LogStatsSnapshot>(
            "Services:LogService",
            "http://127.0.0.1:5214",
            "/api/logs/stats",
            cancellationToken,
            forwardAuth: true);
        if (logs is { ErrorsLast24Hours: > 0 })
        {
            alerts.Add(new AdminAlertDto
            {
                Severity = logs.ErrorsLast24Hours >= 20 ? "critical" : "warning",
                Source = "LogService",
                Code = "logs.errors",
                Message = $"{logs.ErrorsLast24Hours} error log(s) in the last 24 hours",
            });
        }

        TryAddDiskAlert(alerts);

        return new AdminAlertsDto
        {
            GeneratedAt = DateTimeOffset.UtcNow.ToString("O"),
            Actor = user.Identity?.Name ?? "staff",
            AlertCount = alerts.Count,
            Alerts = alerts,
        };
    }

    private void TryAddDiskAlert(List<AdminAlertDto> alerts)
    {
        try
        {
            var root = Path.GetPathRoot(AppContext.BaseDirectory);
            if (string.IsNullOrWhiteSpace(root))
            {
                return;
            }

            var drive = new DriveInfo(root);
            if (!drive.IsReady || drive.TotalSize <= 0)
            {
                return;
            }

            var freeRatio = (double)drive.AvailableFreeSpace / drive.TotalSize;
            var minFree = configuration.GetValue("Alerts:MinFreeDiskRatio", 0.08);
            if (freeRatio < minFree)
            {
                alerts.Add(new AdminAlertDto
                {
                    Severity = freeRatio < minFree / 2 ? "critical" : "warning",
                    Source = "host",
                    Code = "disk.low",
                    Message = $"Free disk {freeRatio:P0} on {drive.Name}",
                });
            }
        }
        catch
        {
            // Disk probe is best-effort.
        }
    }

    private sealed class EmailStatusSnapshot
    {
        public int FailedCount { get; set; }
    }

    private sealed class LogStatsSnapshot
    {
        public int ErrorsLast24Hours { get; set; }
    }

}
