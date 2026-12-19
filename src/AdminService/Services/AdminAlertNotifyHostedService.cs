using AdminService.Options;
using Microsoft.Extensions.Options;

namespace AdminService.Services;

public sealed class AdminAlertNotifyHostedService(
    IServiceScopeFactory scopes,
    IOptions<AlertNotifyOptions> options,
    ILogger<AdminAlertNotifyHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(20), stoppingToken);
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
                var notify = scope.ServiceProvider.GetRequiredService<AdminAlertNotifyService>();
                await notify.EvaluateAndNotifyAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Ops alert notify cycle failed");
            }

            var delay = TimeSpan.FromSeconds(Math.Clamp(options.Value.NotifyIntervalSeconds, 15, 3600));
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
