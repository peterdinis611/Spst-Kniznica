using System.Net.Http.Json;
using System.Text.Json;
using AdminService.DTOs;
using Microsoft.Extensions.Options;
using SpstKniznica.Common.Auth;

namespace AdminService.Services;

/// <summary>
/// Outbound calls to sibling microservices. Forwards the caller's Authorization when present.
/// </summary>
public sealed class AdminDownstreamClient(
    IHttpClientFactory httpClientFactory,
    IHttpContextAccessor httpContextAccessor,
    IConfiguration configuration,
    IOptions<InternalApiOptions> internalApi,
    ILogger<AdminDownstreamClient> logger)
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
    };

    public string ResolveBaseUrl(string configKey, string fallback)
        => ServiceTargets.BaseUrl(configuration, configKey, fallback);

    public async Task<ServiceHealthDto> ProbeHealthAsync(
        string name,
        string configKey,
        string fallback,
        CancellationToken cancellationToken)
    {
        var baseUrl = ResolveBaseUrl(configKey, fallback);
        var healthUrl = $"{baseUrl}/health";
        var readyUrl = $"{baseUrl}/health/ready";
        var metricsUrl = $"{baseUrl}/metrics";
        var checkedAt = DateTimeOffset.UtcNow.ToString("O");

        var liveTask = GetProbeAsync(healthUrl, cancellationToken, internalAuth: false, target: null);
        var readyTask = GetProbeAsync(readyUrl, cancellationToken, internalAuth: false, target: null);
        var metricsTask = GetProbeAsync(
            metricsUrl,
            cancellationToken,
            internalAuth: true,
            target: TargetFromConfigKey(configKey));

        await Task.WhenAll(liveTask, readyTask, metricsTask);

        var live = await liveTask;
        var ready = await readyTask;
        var metrics = await metricsTask;

        var liveStatus = HealthProbeParser.Classify(live.HttpStatus, live.Body, live.Unreachable);
        var liveOk = HealthProbeParser.IsSuccess(live.HttpStatus, liveStatus);
        var readyAvailable = !ready.Unreachable && ready.HttpStatus is not 404 and not 405;
        string? readyStatus = null;
        if (readyAvailable)
        {
            readyStatus = HealthProbeParser.Classify(ready.HttpStatus, ready.Body, ready.Unreachable);
        }
        else if (ready.Unreachable)
        {
            readyAvailable = true;
            readyStatus = "Unreachable";
        }

        var readyOk = !readyAvailable
            || HealthProbeParser.IsSuccess(ready.HttpStatus, readyStatus ?? "Unreachable");
        var degraded = liveOk && (
            HealthProbeParser.IsDegraded(liveStatus)
            || (readyAvailable && HealthProbeParser.IsDegraded(readyStatus ?? string.Empty)));
        var healthy = liveOk && readyOk && !degraded;

        var status = !liveOk
            ? liveStatus
            : degraded
                ? "Degraded"
                : readyAvailable && !readyOk
                    ? readyStatus ?? "Unhealthy"
                    : "Healthy";

        var detailParts = new List<string>();
        if (live.Unreachable && !string.IsNullOrWhiteSpace(live.Error))
        {
            detailParts.Add(live.Error);
        }
        else
        {
            var liveDetail = HealthProbeParser.DetailFrom(live.Body, liveStatus);
            if (liveDetail is not null)
            {
                detailParts.Add(liveDetail);
            }
        }

        if (readyAvailable)
        {
            if (ready.Unreachable && !string.IsNullOrWhiteSpace(ready.Error))
            {
                detailParts.Add($"Pripravenosť: {ready.Error}");
            }
            else if (readyStatus is not "Healthy")
            {
                var readyDetail = HealthProbeParser.DetailFrom(ready.Body, readyStatus ?? "Unhealthy");
                detailParts.Add($"Pripravenosť: {readyDetail ?? readyStatus}");
            }
        }

        MetricsSnapshot? snapshot = null;
        if (!metrics.Unreachable && metrics.HttpStatus is >= 200 and < 300)
        {
            snapshot = HealthProbeParser.ParseMetrics(metrics.Body);
        }

        return new ServiceHealthDto
        {
            Name = name,
            Url = healthUrl,
            Healthy = healthy,
            Degraded = degraded,
            Status = status,
            LatencyMs = live.LatencyMs,
            LiveStatus = liveStatus,
            LiveHttpStatus = live.HttpStatus,
            ReadyUrl = readyUrl,
            ReadyAvailable = readyAvailable,
            ReadyStatus = readyStatus,
            ReadyHttpStatus = ready.HttpStatus,
            ReadyLatencyMs = readyAvailable ? ready.LatencyMs : null,
            Detail = detailParts.Count == 0 ? null : HealthProbeParser.Truncate(string.Join(" · ", detailParts)),
            UptimeSeconds = snapshot?.UptimeSeconds,
            WorkingSetBytes = snapshot?.WorkingSetBytes,
            ThreadCount = snapshot?.ThreadCount,
            HttpTotal = snapshot?.HttpTotal,
            Http5xx = snapshot?.Http5xx,
            HttpAvgDurationMs = snapshot?.HttpAvgDurationMs,
            Gauges = snapshot?.Gauges,
            CheckedAt = checkedAt,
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
            var client = httpClientFactory.CreateClient("admin-health");
            using var request = new HttpRequestMessage(HttpMethod.Get, url);
            if (internalAuth && !string.IsNullOrWhiteSpace(target))
            {
                InternalApiKeyResolver.Apply(request, internalApi.Value, target);
            }

            using var response = await client.SendAsync(request, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            var ms = (int)(DateTimeOffset.UtcNow - started).TotalMilliseconds;
            return new ProbeHop((int)response.StatusCode, body, ms, false, null);
        }
        catch (Exception ex)
        {
            logger.LogDebug(ex, "Probe failed for {Url}", url);
            var ms = (int)(DateTimeOffset.UtcNow - started).TotalMilliseconds;
            var error = ex is TaskCanceledException or TimeoutException
                ? "časový limit"
                : "nedostupné";
            return new ProbeHop(null, null, ms, true, error);
        }
    }

    public async Task<T?> GetJsonAsync<T>(
        string configKey,
        string fallback,
        string relativePath,
        CancellationToken cancellationToken,
        bool forwardAuth = false,
        bool internalAuth = false)
    {
        var baseUrl = ResolveBaseUrl(configKey, fallback);
        var url = $"{baseUrl}{relativePath}";
        try
        {
            var client = httpClientFactory.CreateClient("admin-downstream");
            using var request = new HttpRequestMessage(HttpMethod.Get, url);
            ApplyAuth(request, forwardAuth, internalAuth, TargetFromConfigKey(configKey));

            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogDebug(
                    "Downstream {Url} returned {Status}",
                    url,
                    (int)response.StatusCode);
                return default;
            }

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            return await JsonSerializer.DeserializeAsync<T>(stream, JsonOptions, cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogDebug(ex, "Downstream GET failed for {Url}", url);
            return default;
        }
    }

    public async Task<TResponse?> PostJsonAsync<TRequest, TResponse>(
        string configKey,
        string fallback,
        string relativePath,
        TRequest body,
        CancellationToken cancellationToken,
        bool internalAuth = true)
    {
        var baseUrl = ResolveBaseUrl(configKey, fallback);
        var url = $"{baseUrl}{relativePath}";
        try
        {
            var client = httpClientFactory.CreateClient("admin-downstream");
            using var request = new HttpRequestMessage(HttpMethod.Post, url)
            {
                Content = JsonContent.Create(body),
            };
            ApplyAuth(request, forwardAuth: false, internalAuth, TargetFromConfigKey(configKey));

            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                var detail = await response.Content.ReadAsStringAsync(cancellationToken);
                logger.LogWarning(
                    "Downstream POST {Url} returned {Status}: {Detail}",
                    url,
                    (int)response.StatusCode,
                    detail.Length > 400 ? detail[..400] : detail);
                return default;
            }

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            return await JsonSerializer.DeserializeAsync<TResponse>(stream, JsonOptions, cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Downstream POST failed for {Url}", url);
            return default;
        }
    }

    private void ApplyAuth(
        HttpRequestMessage request,
        bool forwardAuth,
        bool internalAuth,
        string targetService)
    {
        if (forwardAuth)
        {
            var auth = httpContextAccessor.HttpContext?.Request.Headers.Authorization.ToString();
            if (!string.IsNullOrWhiteSpace(auth))
            {
                request.Headers.TryAddWithoutValidation("Authorization", auth);
            }
        }

        if (internalAuth)
        {
            InternalApiKeyResolver.Apply(request, internalApi.Value, targetService);
        }
    }

    private static string TargetFromConfigKey(string configKey)
    {
        const string prefix = "Services:";
        return configKey.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)
            ? configKey[prefix.Length..]
            : configKey;
    }
}

internal readonly record struct ProbeHop(
    int? HttpStatus,
    string? Body,
    int LatencyMs,
    bool Unreachable,
    string? Error);
