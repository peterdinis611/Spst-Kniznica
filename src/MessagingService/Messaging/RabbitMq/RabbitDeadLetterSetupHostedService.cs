using MessagingService.Options;
using MessagingService.Services;
using Microsoft.Extensions.Options;

namespace MessagingService.Messaging.RabbitMq;

public sealed class RabbitDeadLetterSetupHostedService(
    RabbitDeadLetterTopology topology,
    IOptions<RabbitMqOptions> options,
    ILogger<RabbitDeadLetterSetupHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Value.Enabled)
        {
            return;
        }

        try
        {
            await Task.Delay(TimeSpan.FromSeconds(2), stoppingToken);
            await topology.EnsureAsync(stoppingToken);
        }
        catch (OperationCanceledException)
        {
            // shutdown
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "RabbitMQ DLQ setup failed");
        }
    }
}
