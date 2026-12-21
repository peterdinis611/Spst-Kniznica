using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Caching;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Errors;
using SpstKniznica.Common.Hosting;

namespace CacheService.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class CacheController(IAppCache cache, ICacheAdmin admin, IAuditLogger audit) : ControllerBase
{
    [HttpGet("status")]
    [Authorize(Policy = AuthPolicies.AdminOnly)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    public async Task<ActionResult<object>> Status(
        [FromServices] IConfiguration configuration,
        CancellationToken cancellationToken)
    {
        var stats = await admin.GetStatsAsync(cancellationToken);
        return Ok(new
        {
            application = "CacheService",
            enabled = cache.IsEnabled,
            backend = admin.Backend,
            instanceName = configuration["Cache:InstanceName"] ?? stats.InstanceName,
            defaultTtlSeconds = configuration.GetValue("Cache:DefaultTtlSeconds", stats.DefaultTtlSeconds),
            keyCount = stats.KeyCount,
            keyCountTruncated = stats.KeyCountTruncated,
            pingMs = stats.PingMs,
            hitRate = stats.HitRate,
            processLocal = admin.Backend == "memory"
        });
    }

    [HttpGet("stats")]
    [Authorize(Policy = AuthPolicies.AdminOnly)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    public async Task<ActionResult<CacheStats>> Stats(CancellationToken cancellationToken)
    {
        return Ok(await admin.GetStatsAsync(cancellationToken));
    }

    [HttpGet("keys")]
    [Authorize(Policy = AuthPolicies.AdminOnly)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    public async Task<ActionResult<CacheKeyPage>> ListKeys(
        [FromQuery] string? pattern,
        [FromQuery] int take = 250,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var normalized = CacheKeyRules.NormalizePattern(pattern);
            return Ok(await admin.ListKeysPageAsync(normalized, take, cancellationToken));
        }
        catch (ArgumentException ex)
        {
            throw AppValidationException.ForField("pattern", ex.Message);
        }
    }

    [HttpPost("invalidate")]
    [Authorize(Policy = AuthPolicies.AdminOnly)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Invalidate(
        [FromBody] CacheInvalidateRequest request,
        CancellationToken cancellationToken)
    {
        IReadOnlyList<string> prefixes;
        try
        {
            prefixes = CacheInvalidationScopes.Resolve(request.Scopes);
        }
        catch (ArgumentException ex)
        {
            throw AppValidationException.ForField("scopes", ex.Message);
        }

        var removed = await admin.InvalidateScopesAsync(request.Scopes ?? [], cancellationToken);
        audit.StaffAction(User, "cache.invalidate", "CacheScope", string.Join(',', request.Scopes ?? []), new
        {
            prefixes,
            removed
        });
        return Ok(new { scopes = request.Scopes, prefixes, removed });
    }

    [HttpGet("{*key}")]
    [Authorize(Policy = AuthPolicies.AdminOnly)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    public async Task<IActionResult> Get(string key, CancellationToken cancellationToken)
    {
        var normalized = NormalizeKey(key);
        var entry = await admin.GetEntryAsync(normalized, cancellationToken);
        if (entry is null)
        {
            return NotFound(new { key = normalized, found = false });
        }

        return Ok(new
        {
            key = entry.Key,
            found = true,
            value = entry.Value,
            ttlSeconds = entry.TtlSeconds,
            sizeBytes = entry.SizeBytes,
            backend = admin.Backend
        });
    }

    [HttpPut("{*key}")]
    [Authorize(Policy = AuthPolicies.AdminOnly)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Set(
        string key,
        [FromBody] SetCacheRequest request,
        CancellationToken cancellationToken)
    {
        var normalized = NormalizeKey(key);
        TimeSpan? ttl;
        try
        {
            ttl = CacheKeyRules.NormalizeTtl(request.TtlSeconds, 300);
        }
        catch (ArgumentOutOfRangeException ex)
        {
            throw AppValidationException.ForField("ttlSeconds", ex.Message);
        }

        var raw = request.Value.GetRawText();
        if (raw.Length > CacheKeyRules.MaxPayloadChars)
        {
            throw AppValidationException.ForField(
                "value",
                $"Value must be at most {CacheKeyRules.MaxPayloadChars} characters.");
        }

        await cache.SetAsync(normalized, request.Value, ttl, cancellationToken);
        audit.StaffAction(User, "cache.set", "CacheKey", normalized, new { request.TtlSeconds });
        return Accepted(new { key = normalized, stored = true, ttlSeconds = (int)ttl!.Value.TotalSeconds });
    }

    [HttpDelete("{*key}")]
    [Authorize(Policy = AuthPolicies.AdminOnly)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Remove(string key, CancellationToken cancellationToken)
    {
        var normalized = NormalizeKey(key);
        await cache.RemoveAsync(normalized, cancellationToken);
        audit.StaffAction(User, "cache.remove", "CacheKey", normalized);
        return NoContent();
    }

    [HttpDelete]
    [Authorize(Policy = AuthPolicies.AdminOnly)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> RemoveByPrefix(
        [FromQuery] string prefix,
        CancellationToken cancellationToken)
    {
        string normalized;
        try
        {
            normalized = CacheKeyRules.NormalizePrefix(prefix);
        }
        catch (ArgumentException ex)
        {
            throw AppValidationException.ForField("prefix", ex.Message);
        }

        var removed = await admin.RemoveByPrefixCountedAsync(normalized, cancellationToken);
        audit.StaffAction(User, "cache.remove.prefix", "CacheKey", normalized, new { removed });
        return Ok(new { prefix = normalized, removed });
    }

    private static string NormalizeKey(string key)
    {
        try
        {
            return CacheKeyRules.NormalizeKey(Uri.UnescapeDataString(key));
        }
        catch (ArgumentException ex)
        {
            throw AppValidationException.ForField("key", ex.Message);
        }
    }
}

public class SetCacheRequest
{
    public required JsonElement Value { get; set; }
    public int? TtlSeconds { get; set; }
}

public class CacheInvalidateRequest
{
    public string[]? Scopes { get; set; }
}
