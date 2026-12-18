using System.Net.Http.Json;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SpstKniznica.Common.Auth;

namespace SpstKniznica.Common.Logging;

public sealed class CentralLogHttpClient(
    HttpClient httpClient,
    IOptions<CentralLogOptions> options,
    IOptions<InternalApiOptions> internalApi,
    ILogger<CentralLogHttpClient> logger)
{
    public async Task SendBatchAsync(
        IReadOnlyList<CentralLogEvent> entries,
        CancellationToken cancellationToken = default)
    {
        var opts = options.Value;
        if (!opts.Enabled || string.IsNullOrWhiteSpace(opts.BaseUrl) || entries.Count == 0)
        {
            return;
        }

        var baseUrl = opts.BaseUrl.TrimEnd('/');
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{baseUrl}/api/internal/logs");
        request.Content = JsonContent.Create(new
        {
            entries = entries.Select(e => new
            {
                id = e.Id,
                occurredAt = e.OccurredAt,
                level = e.Level,
                message = e.Message,
                sourceService = e.SourceService,
                category = e.Category,
                traceId = e.TraceId,
                exception = e.Exception,
                propertiesJson = e.PropertiesJson,
            }),
        });

        var key = internalApi.Value.SharedKey;
        if (!string.IsNullOrWhiteSpace(key))
        {
            request.Headers.TryAddWithoutValidation(InternalApiOptions.HeaderName, key);
        }

        using var response = await httpClient.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            logger.LogDebug(
                "Central log ingest returned {Status}: {Body}",
                (int)response.StatusCode,
                body);
            throw new HttpRequestException(
                $"Central log ingest returned {(int)response.StatusCode}");
        }
    }
}
