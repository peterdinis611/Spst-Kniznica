using AdminService.Data;
using AdminService.DTOs;
using AdminService.Models;
using AdminService.Options;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace AdminService.Services;

public sealed class AdminAlertNotifyService(
    IServiceScopeFactory scopes,
    AdminAlertService alerts,
    AdminDownstreamClient downstream,
    IOptions<AlertNotifyOptions> options,
    IConfiguration configuration,
    IHostEnvironment environment,
    ILogger<AdminAlertNotifyService> logger)
{
    public async Task<AdminAlertNotifyDto> GetStatusAsync(CancellationToken cancellationToken)
    {
        var opts = options.Value;
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AdminDbContext>();
        var state = await db.AlertNotifyStates.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == 1, cancellationToken);

        return new AdminAlertNotifyDto
        {
            Enabled = opts.NotifyEnabled && Recipients(opts).Count > 0,
            Recipients = Recipients(opts),
            LastStatus = state?.LastStatus ?? "idle",
            LastReason = state?.LastReason,
            LastRecipient = state?.LastRecipient,
            LastError = state?.LastError,
            LastSentAt = state?.LastSentAt?.ToString("O"),
            IntervalSeconds = Math.Clamp(opts.NotifyIntervalSeconds, 15, 3600),
        };
    }

    public async Task EvaluateAndNotifyAsync(CancellationToken cancellationToken)
    {
        var opts = options.Value;
        var recipients = Recipients(opts);
        if (!opts.NotifyEnabled || recipients.Count == 0)
        {
            await SaveStateAsync(
                fingerprint: null,
                snapshotJson: null,
                status: "disabled",
                reason: "Odosielanie alertov adminovi je vypnuté.",
                recipient: null,
                error: null,
                sent: false,
                cancellationToken);
            return;
        }

        var snapshot = await alerts.GetAlertsAsync("alert-watcher", cancellationToken);
        var canonical = AdminAlertFingerprint.Canonical(snapshot);
        var fingerprint = AdminAlertFingerprint.Compute(snapshot);

        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AdminDbContext>();
        var state = await db.AlertNotifyStates.FirstOrDefaultAsync(x => x.Id == 1, cancellationToken);
        if (state is not null && state.Fingerprint == fingerprint)
        {
            return;
        }

        if (snapshot.Alerts.Count == 0)
        {
            await SaveStateAsync(
                fingerprint,
                canonical,
                "cleared",
                "Prevádzkové alerty sú vyriešené.",
                recipient: null,
                error: null,
                sent: false,
                cancellationToken);
            return;
        }

        var reason = AdminAlertFingerprint.DescribeChange(state?.SnapshotJson, snapshot);
        var (subject, body) = AdminAlertMailComposer.Compose(snapshot, reason, opts.PublicSiteUrl);
        var sentTo = await SendOpsAlertEmailsAsync(
            recipients,
            opts,
            snapshot,
            subject,
            body,
            reason,
            $"ops-alert-{fingerprint[..12]}",
            cancellationToken);

        if (sentTo.Count == 0)
        {
            await SaveStateAsync(
                fingerprint: state?.Fingerprint,
                snapshotJson: state?.SnapshotJson,
                status: "failed",
                reason,
                recipient: string.Join(", ", recipients),
                error: "Odoslanie alertu zlyhalo.",
                sent: false,
                cancellationToken);
            return;
        }

        await SaveStateAsync(
            fingerprint,
            canonical,
            "sent",
            reason,
            string.Join(", ", sentTo),
            error: null,
            sent: true,
            cancellationToken);
        logger.LogInformation(
            "Sent ops alert mail to {Recipients}: {Reason}",
            string.Join(", ", sentTo),
            reason);
    }

    public async Task NotifyWatchdogRestartFailedAsync(
        WatchdogRestartReportDto report,
        CancellationToken cancellationToken)
    {
        if (report.StillUnhealthy.Count == 0)
        {
            return;
        }

        var opts = options.Value;
        var recipients = Recipients(opts);
        if (!opts.NotifyEnabled || recipients.Count == 0)
        {
            return;
        }

        var cooldown = TimeSpan.FromMinutes(Math.Clamp(opts.WatchdogNotifyCooldownMinutes, 5, 1440));
        const string watchdogPrefix = "Automatický reštart watchdog";

        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AdminDbContext>();
        var state = await db.AlertNotifyStates.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == 1, cancellationToken);
        if (state?.LastSentAt is { } lastSent
            && state.LastReason?.Contains(watchdogPrefix, StringComparison.Ordinal) == true
            && DateTimeOffset.UtcNow - lastSent < cooldown)
        {
            return;
        }

        var snapshot = await alerts.GetAlertsAsync("watchdog", cancellationToken);
        var attempted = string.Join(", ", report.AttemptedRestarts);
        var stillDown = string.Join(", ", report.StillUnhealthy);
        var reason =
            $"{watchdogPrefix}: po pokuse o reštart ({attempted}) stále nedostupné: {stillDown}. Skontroluj logy v .run/logs a systemd journal.";

        var fingerprint =
            $"watchdog:{string.Join(",", report.StillUnhealthy.Order(StringComparer.OrdinalIgnoreCase))}";
        var canonical = AdminAlertFingerprint.Canonical(snapshot);
        var (subject, body) = AdminAlertMailComposer.Compose(snapshot, reason, opts.PublicSiteUrl);
        var (manualUrl, manualLabel, shellCommand) =
            WatchdogManualRestart.Build(opts.PublicSiteUrl, report.StillUnhealthy);
        body = WatchdogManualRestart.AppendPlainTextInstructions(
            body,
            manualUrl,
            shellCommand,
            manualLabel);
        var correlationId = $"ops-watchdog-{DateTimeOffset.UtcNow:yyyyMMddHHmmss}";

        var sentTo = await SendOpsAlertEmailsAsync(
            recipients,
            opts,
            snapshot,
            subject,
            body,
            reason,
            correlationId,
            cancellationToken,
            manualRestartUrl: manualUrl,
            manualRestartServices: manualLabel);

        if (sentTo.Count == 0)
        {
            await SaveStateAsync(
                fingerprint: state?.Fingerprint,
                snapshotJson: state?.SnapshotJson,
                status: "failed",
                reason,
                recipient: string.Join(", ", recipients),
                error: "Watchdog: odoslanie alertu zlyhalo.",
                sent: false,
                cancellationToken);
            return;
        }

        await SaveStateAsync(
            fingerprint,
            canonical,
            "sent",
            reason,
            string.Join(", ", sentTo),
            error: null,
            sent: true,
            cancellationToken);
        logger.LogWarning(
            "Watchdog restart failure notified {Recipients}: {Reason}",
            string.Join(", ", sentTo),
            reason);
    }

    private async Task<IReadOnlyList<string>> SendOpsAlertEmailsAsync(
        IReadOnlyList<string> recipients,
        AlertNotifyOptions opts,
        AdminAlertsDto snapshot,
        string subject,
        string body,
        string reason,
        string correlationId,
        CancellationToken cancellationToken,
        string? manualRestartUrl = null,
        string? manualRestartServices = null)
    {
        var sentTo = new List<string>();
        foreach (var recipient in recipients)
        {
            var result = await downstream.PostJsonAsync<AlertEmailRequest, AlertEmailResponse>(
                "Services:EmailService",
                "http://127.0.0.1:5212",
                "/api/internal/emails/templates/ops-alert",
                new AlertEmailRequest
                {
                    To = recipient,
                    ToName = opts.NotifyName,
                    Subject = subject,
                    BodyText = body,
                    Reason = reason,
                    SummaryText = TruncateSummary(snapshot),
                    CorrelationId = correlationId,
                    ManualRestartUrl = manualRestartUrl,
                    ManualRestartServices = manualRestartServices,
                },
                cancellationToken,
                internalAuth: true);

            if (result is null)
            {
                logger.LogWarning("Failed to send ops alert email to {Recipient}", recipient);
                continue;
            }

            sentTo.Add(recipient);
        }

        return sentTo;
    }

    private async Task SaveStateAsync(
        string? fingerprint,
        string? snapshotJson,
        string status,
        string? reason,
        string? recipient,
        string? error,
        bool sent,
        CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AdminDbContext>();
        var state = await db.AlertNotifyStates.FirstOrDefaultAsync(x => x.Id == 1, cancellationToken);
        if (state is null)
        {
            state = new AlertNotifyState { Id = 1 };
            db.AlertNotifyStates.Add(state);
        }

        if (fingerprint is not null)
        {
            state.Fingerprint = fingerprint;
        }

        if (snapshotJson is not null)
        {
            state.SnapshotJson = snapshotJson;
        }

        state.LastStatus = status;
        state.LastReason = reason;
        state.LastRecipient = recipient;
        state.LastError = error;
        if (sent)
        {
            state.LastSentAt = DateTimeOffset.UtcNow;
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private IReadOnlyList<string> Recipients(AlertNotifyOptions opts) =>
        AlertRecipientGuard.Filter(
            opts.NotifyEmails,
            configuration.GetSection("EmailDispatch:AllowedRecipientDomains").Get<string[]>(),
            requireAllowlist: !environment.IsDevelopment());

    private static string TruncateSummary(AdminAlertsDto snapshot)
    {
        var lines = snapshot.Alerts
            .Take(6)
            .Select(alert => $"{alert.Severity}: {alert.Title} — {alert.Message}");
        var text = string.Join("\n", lines);
        return text.Length <= 4000 ? text : text[..4000];
    }

    private sealed class AlertEmailRequest
    {
        public string To { get; set; } = string.Empty;
        public string? ToName { get; set; }
        public string Subject { get; set; } = string.Empty;
        public string BodyText { get; set; } = string.Empty;
        public string? Reason { get; set; }
        public string? SummaryText { get; set; }
        public string? CorrelationId { get; set; }
        public string? ManualRestartUrl { get; set; }
        public string? ManualRestartServices { get; set; }
    }

    private sealed class AlertEmailResponse
    {
        public Guid Id { get; set; }
    }
}
