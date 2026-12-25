using System.Net.Http.Json;
using AdminService.DTOs;
using Microsoft.Extensions.Options;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Errors;
using SpstKniznica.Common.Text;

namespace AdminService.Services;

public sealed class AdminClientErrorService(
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration,
    IOptions<InternalApiOptions> internalApi,
    AdminAlertNotifyService alertNotify,
    ILogger<AdminClientErrorService> logger)
{
    public async Task ReportAsync(
        ClientErrorReportRequest request,
        CancellationToken cancellationToken)
    {
        var message = Sanitize(request.Message, 500);
        if (string.IsNullOrWhiteSpace(message))
        {
            throw AppValidationException.ForField("message", "message is required.");
        }

        var source = string.Equals(request.Source, "admin", StringComparison.OrdinalIgnoreCase)
            ? "AdminPanel"
            : "WebApp";
        var path = Sanitize(request.Path, 240);
        var digest = Sanitize(request.Digest, 80);
        var name = Sanitize(request.Name, 40);

        var logMessage = string.IsNullOrWhiteSpace(path)
            ? $"{source}: {message}"
            : $"{source} {path}: {message}";

        await IngestAsync(
            logMessage,
            source,
            digest,
            name,
            cancellationToken);

        try
        {
            await alertNotify.EvaluateAndNotifyAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogDebug(ex, "Alert evaluate after client error failed");
        }
    }

    private async Task IngestAsync(
        string message,
        string source,
        string? digest,
        string? name,
        CancellationToken cancellationToken)
    {
        var baseUrl = ServiceTargets.BaseUrl(
            configuration,
            "Services:LogService",
            "http://127.0.0.1:5214");
        var url = $"{baseUrl.TrimEnd('/')}/api/internal/logs";

        try
        {
            var client = httpClientFactory.CreateClient("admin-downstream");
            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, url)
            {
                Content = JsonContent.Create(new
                {
                    entries = new[]
                    {
                        new
                        {
                            occurredAt = DateTimeOffset.UtcNow,
                            level = "Error",
                            message,
                            sourceService = source,
                            category = "client-error",
                            traceId = digest,
                            exception = name,
                        },
                    },
                }),
            };
            InternalApiKeyResolver.Apply(httpRequest, internalApi.Value, "LogService");
            using var response = await client.SendAsync(httpRequest, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogDebug(
                    "Client error ingest returned {Status}",
                    (int)response.StatusCode);
            }
        }
        catch (Exception ex)
        {
            logger.LogDebug(ex, "Client error ingest failed");
        }
    }

    public static string? Sanitize(string? value, int max)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        if (!HtmlSafety.IsPlainText(trimmed))
        {
            trimmed = trimmed
                .Replace("<", string.Empty, StringComparison.Ordinal)
                .Replace(">", string.Empty, StringComparison.Ordinal);
        }

        return trimmed.Length <= max ? trimmed : trimmed[..max];
    }
}
