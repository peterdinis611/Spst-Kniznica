using Microsoft.Extensions.Options;
using SpstKniznica.Common.Hosting;

namespace AnalyticsService.Services;

public sealed class AnalyticsRetentionHostedService(
    IServiceScopeFactory scopes,
    IOptions<RetentionOptions> options,
    ILogger<AnalyticsRetentionHostedService> logger) : BackgroundService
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
                var analytics = scope.ServiceProvider.GetRequiredService<WebAnalyticsService>();
                var deleted = await analytics.PurgeOlderThanAsync(opts.ClampKeepDays(), stoppingToken);
                if (deleted > 0)
                {
                    logger.LogInformation("Purged {Count} analytics events older than {Days} days", deleted, opts.KeepDays);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Analytics retention cycle failed");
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
