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
        var sentTo = new List<string>();
        string? lastError = null;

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
                    CorrelationId = $"ops-alert-{fingerprint[..12]}",
                },
                cancellationToken,
                internalAuth: true);

            if (result is null)
            {
                lastError = $"EmailService neprijal alert pre {recipient}.";
                logger.LogWarning("Failed to send ops alert email to {Recipient}", recipient);
                continue;
            }

            sentTo.Add(recipient);
        }

        if (sentTo.Count == 0)
        {
            await SaveStateAsync(
                fingerprint: state?.Fingerprint,
                snapshotJson: state?.SnapshotJson,
                status: "failed",
                reason,
                recipient: string.Join(", ", recipients),
                error: lastError ?? "Odoslanie alertu zlyhalo.",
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
            lastError,
            sent: true,
            cancellationToken);
        logger.LogInformation(
            "Sent ops alert mail to {Recipients}: {Reason}",
            string.Join(", ", sentTo),
            reason);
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
    }

    private sealed class AlertEmailResponse
    {
        public Guid Id { get; set; }
    }
}
