using AnalyticsService.DTOs;
using Microsoft.Extensions.Options;
using SpstKniznica.Common.Auth;

namespace AnalyticsService.Services;

public sealed class ApplicationProbeClient(
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration,
    IOptions<InternalApiOptions> internalApi,
    ILogger<ApplicationProbeClient> logger)
{
    public const string HttpClientName = "analytics-health";

    public async Task<AnalyticsServiceHealthDto> ProbeAsync(
        string name,
        string configKey,
        string fallback,
        CancellationToken cancellationToken)
    {
        var baseUrl = ServiceTargets.BaseUrl(configuration, configKey, fallback);
        var healthUrl = $"{baseUrl}/health";
        var metricsUrl = $"{baseUrl}/metrics";

        var liveTask = GetProbeAsync(healthUrl, cancellationToken, internalAuth: false, target: null);
        var metricsTask = GetProbeAsync(metricsUrl, cancellationToken, internalAuth: true, target: name);
        await Task.WhenAll(liveTask, metricsTask);

        var live = await liveTask;
        var metrics = await metricsTask;
        var status = HealthProbeParser.Classify(live.HttpStatus, live.Body, live.Unreachable);
        var liveOk = HealthProbeParser.IsSuccess(live.HttpStatus, status);
        var degraded = liveOk && HealthProbeParser.IsDegraded(status);

        MetricsSnapshot? snapshot = null;
        if (!metrics.Unreachable && metrics.HttpStatus is >= 200 and < 300)
        {
            snapshot = HealthProbeParser.ParseMetrics(metrics.Body);
        }

        return new AnalyticsServiceHealthDto
        {
            Name = name,
            Url = healthUrl,
            Healthy = liveOk && !degraded,
            Degraded = degraded,
            Status = liveOk ? (degraded ? "Degraded" : "Healthy") : status,
            LatencyMs = live.LatencyMs,
            HttpTotal = snapshot?.HttpTotal,
            Http5xx = snapshot?.Http5xx,
            HttpAvgDurationMs = snapshot?.HttpAvgDurationMs,
            WorkingSetBytes = snapshot?.WorkingSetBytes,
            UptimeSeconds = snapshot?.UptimeSeconds,
        };
    }

    private async Task<ProbeHop> GetProbeAsync(
        string url,
        CancellationToken cancellationToken,
        bool internalAuth,
        string? target)
    {
        var started = DateTimeOffset.UtcNow;
        try
        {
            var client = httpClientFactory.CreateClient(HttpClientName);
            using var request = new HttpRequestMessage(HttpMethod.Get, url);
            if (internalAuth && !string.IsNullOrWhiteSpace(target))
            {
                InternalApiKeyResolver.Apply(request, internalApi.Value, target);
            }

            using var response = await client.SendAsync(request, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            var ms = (int)(DateTimeOffset.UtcNow - started).TotalMilliseconds;
            return new ProbeHop((int)response.StatusCode, body, ms, false);
        }
        catch (Exception ex)
        {
            logger.LogDebug(ex, "Probe failed for {Url}", url);
            var ms = (int)(DateTimeOffset.UtcNow - started).TotalMilliseconds;
            return new ProbeHop(null, null, ms, true);
        }
    }

    private readonly record struct ProbeHop(int? HttpStatus, string? Body, int LatencyMs, bool Unreachable);
}
