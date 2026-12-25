using System.Net.Http.Json;
using Microsoft.Extensions.Options;
using SpstKniznica.Common.Auth;

namespace LogService.Services;

/// <summary>
/// After Error/Fatal ingest, ask AdminService to evaluate ops alerts immediately.
/// Debounced so a burst of the same failure does not stampede AdminService.
/// </summary>
public sealed class ErrorAlertNotifier(
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration,
    IOptions<InternalApiOptions> internalApi,
    ILogger<ErrorAlertNotifier> logger)
{
    public const string HttpClientName = "admin-alerts";
    private static readonly TimeSpan Debounce = TimeSpan.FromSeconds(8);
    private long _lastRequestTicks;

    public void RequestEvaluateIfNeeded(IEnumerable<string> levels)
    {
        if (!levels.Any(IsErrorLevel))
        {
            return;
        }

        var now = DateTime.UtcNow.Ticks;
        var previous = Interlocked.Read(ref _lastRequestTicks);
        if (now - previous < Debounce.Ticks)
        {
            return;
        }

        if (Interlocked.CompareExchange(ref _lastRequestTicks, now, previous) != previous)
        {
            return;
        }

        _ = NotifyAsync();
    }

    public static bool IsErrorLevel(string? level) =>
        string.Equals(level, "Error", StringComparison.OrdinalIgnoreCase)
        || string.Equals(level, "Fatal", StringComparison.OrdinalIgnoreCase);

    private async Task NotifyAsync()
    {
        var baseUrl = configuration["Services:AdminService"]
            ?? configuration["AdminAudit:BaseUrl"]
            ?? "http://127.0.0.1:5211";
        var url = $"{baseUrl.TrimEnd('/')}/api/internal/admin/alerts/evaluate";

        try
        {
            var client = httpClientFactory.CreateClient(HttpClientName);
            using var request = new HttpRequestMessage(HttpMethod.Post, url)
            {
                Content = JsonContent.Create(new { reason = "error-log" }),
            };
            InternalApiKeyResolver.Apply(request, internalApi.Value, "AdminService");
            using var response = await client.SendAsync(request);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogDebug(
                    "Admin alert evaluate returned {Status}",
                    (int)response.StatusCode);
            }
        }
        catch (Exception ex)
        {
            logger.LogDebug(ex, "Admin alert evaluate failed");
        }
    }
}
