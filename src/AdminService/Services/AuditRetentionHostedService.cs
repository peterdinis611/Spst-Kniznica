using Microsoft.Extensions.Options;
using SpstKniznica.Common.Hosting;

namespace AdminService.Services;

public sealed class AuditRetentionHostedService(
    IServiceScopeFactory scopes,
    IOptions<RetentionOptions> options,
    ILogger<AuditRetentionHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var opts = options.Value;
        if (!opts.Enabled)
        {
            return;
        }

        var delay = TimeSpan.FromHours(Math.Clamp(opts.IntervalHours, 1, 168));
        try
        {
            await Task.Delay(TimeSpan.FromMinutes(2), stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var audit = scope.ServiceProvider.GetRequiredService<AuditLogService>();
                var deleted = await audit.PurgeOlderThanAsync(opts.ClampKeepDays(), stoppingToken);
                if (deleted > 0)
                {
                    logger.LogInformation("Purged {Count} audit rows older than {Days} days", deleted, opts.KeepDays);
                }

                var analytics = scope.ServiceProvider.GetRequiredService<FrontendAnalyticsService>();
                var analyticsDeleted = await analytics.PurgeOlderThanAsync(90, stoppingToken);
                if (analyticsDeleted > 0)
                {
                    logger.LogInformation("Purged {Count} frontend analytics rows older than 90 days", analyticsDeleted);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Audit retention cycle failed");
            }

            try
            {
                await Task.Delay(delay, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }
}
