using Microsoft.Extensions.Options;
using SpstKniznica.Common.Hosting;

namespace LogService.Services;

public sealed class LogRetentionHostedService(
    IServiceScopeFactory scopes,
    IOptions<RetentionOptions> options,
    ILogger<LogRetentionHostedService> logger) : BackgroundService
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
                var logs = scope.ServiceProvider.GetRequiredService<ApplicationLogService>();
                var deleted = await logs.PurgeOlderThanAsync(opts.ClampKeepDays(), stoppingToken);
                if (deleted > 0)
                {
                    logger.LogInformation("Purged {Count} application logs older than {Days} days", deleted, opts.KeepDays);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Log retention cycle failed");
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
