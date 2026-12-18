using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace SpstKniznica.Common.Logging;

public sealed class CentralLogFlushHostedService(
    CentralLogBuffer buffer,
    CentralLogHttpClient client,
    IOptions<CentralLogOptions> options,
    ILogger<CentralLogFlushHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var opts = options.Value;
        if (!opts.Enabled)
        {
            return;
        }

        var interval = TimeSpan.FromSeconds(Math.Clamp(opts.FlushIntervalSeconds, 1, 30));
        var batchSize = Math.Clamp(opts.BatchSize, 1, 200);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(interval, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }

            await FlushOnceAsync(batchSize, stoppingToken);
        }

        // Final drain on shutdown.
        await FlushOnceAsync(batchSize, CancellationToken.None);
    }

    private async Task FlushOnceAsync(int batchSize, CancellationToken cancellationToken)
    {
        while (true)
        {
            var batch = buffer.Drain(batchSize);
            if (batch.Count == 0)
            {
                return;
            }

            try
            {
                await client.SendBatchAsync(batch, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogDebug(ex, "Failed to flush {Count} central log entries", batch.Count);
                // Drop batch on failure — avoid unbounded retry memory growth.
                return;
            }
        }
    }
}
