using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace GatewayService.Health;

/// <summary>
/// Probes a downstream /health endpoint so gateway readiness reflects real deps.
/// </summary>
public sealed class DownstreamReadyCheck(
    string name,
    string healthUrl,
    IHttpClientFactory httpClientFactory,
    HealthStatus failureStatus = HealthStatus.Unhealthy) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var client = httpClientFactory.CreateClient("gateway-ready");
            using var response = await client.GetAsync(healthUrl, cancellationToken);
            if (response.IsSuccessStatusCode)
            {
                return HealthCheckResult.Healthy($"{name} OK");
            }

            return new HealthCheckResult(
                failureStatus,
                $"{name} returned {(int)response.StatusCode}");
        }
        catch (Exception ex)
        {
            return new HealthCheckResult(failureStatus, $"{name} unreachable", ex);
        }
    }
}
