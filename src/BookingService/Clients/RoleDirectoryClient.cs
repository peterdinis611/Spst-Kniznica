using System.Net.Http.Json;
using BookingService.Interfaces;
using Microsoft.Extensions.Options;
using SpstKniznica.Common.Auth;

namespace BookingService.Clients;

public sealed class RoleDirectoryOptions
{
    public const string SectionName = "Services";

    public string RoleService { get; set; } = "http://127.0.0.1:5213";
}

internal sealed class RoleDirectoryClient(
    HttpClient httpClient,
    IOptions<InternalApiOptions> internalApi,
    ILogger<RoleDirectoryClient> logger) : IRoleDirectory
{
    private sealed class AssignmentResponse
    {
        public string? ClassName { get; set; }
    }

    public async Task<string?> GetClassNameAsync(
        string objectId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(objectId))
        {
            return null;
        }

        try
        {
            using var request = new HttpRequestMessage(
                HttpMethod.Get,
                $"api/internal/roles/{Uri.EscapeDataString(objectId.Trim())}/assignment");
            AttachInternalKey(request);

            using var response = await httpClient.SendAsync(request, cancellationToken);
            if (response.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                return null;
            }

            if (response.StatusCode is System.Net.HttpStatusCode.Unauthorized
                or System.Net.HttpStatusCode.Forbidden)
            {
                logger.LogWarning(
                    "RoleService assignment lookup unauthorized for {ObjectId} — check InternalApi:SharedKey",
                    objectId);
                return null;
            }

            response.EnsureSuccessStatusCode();
            var body = await response.Content.ReadFromJsonAsync<AssignmentResponse>(
                cancellationToken: cancellationToken);
            var className = body?.ClassName?.Trim();
            return string.IsNullOrEmpty(className) ? null : className;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            logger.LogWarning(ex, "RoleService class lookup failed for {ObjectId}", objectId);
            return null;
        }
    }

    public async Task<IReadOnlyList<string>> GetEmailsByClassAsync(
        string className,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(className))
        {
            return [];
        }

        try
        {
            using var request = new HttpRequestMessage(
                HttpMethod.Get,
                $"api/internal/roles/by-class?className={Uri.EscapeDataString(className.Trim())}");
            AttachInternalKey(request);

            using var response = await httpClient.SendAsync(request, cancellationToken);
            if (response.StatusCode is System.Net.HttpStatusCode.Unauthorized
                or System.Net.HttpStatusCode.Forbidden)
            {
                logger.LogWarning(
                    "RoleService by-class unauthorized for {ClassName} — check InternalApi:SharedKey",
                    className);
                return [];
            }

            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning(
                    "RoleService by-class returned {Status} for {ClassName}",
                    (int)response.StatusCode,
                    className);
                return [];
            }

            var emails = await response.Content.ReadFromJsonAsync<List<string>>(
                cancellationToken: cancellationToken);
            return emails ?? [];
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            logger.LogWarning(ex, "RoleService by-class lookup failed for {ClassName}", className);
            return [];
        }
    }

    private void AttachInternalKey(HttpRequestMessage request)
    {
        var key = internalApi.Value.SharedKey?.Trim();
        if (!string.IsNullOrEmpty(key))
        {
            request.Headers.TryAddWithoutValidation(InternalApiOptions.HeaderName, key);
        }
    }
}
