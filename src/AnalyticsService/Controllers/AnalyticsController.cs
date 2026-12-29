using AnalyticsService.DTOs;
using AnalyticsService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Hosting;

namespace AnalyticsService.Controllers;

[ApiController]
[Route("api/analytics")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.Staff)]
public class AnalyticsController(
    WebAnalyticsService web,
    ApplicationAnalyticsService application,
    IOptions<RetentionOptions> retention) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(AnalyticsApplicationDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AnalyticsApplicationDto>> Overview(
        [FromQuery] int days = 14,
        CancellationToken cancellationToken = default)
        => Ok(await application.AnalyzeAsync(days, cancellationToken));

    [HttpGet("web")]
    [ProducesResponseType(typeof(AnalyticsSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AnalyticsSummaryDto>> Web(
        [FromQuery] int days = 14,
        CancellationToken cancellationToken = default)
        => Ok(await web.SummarizeAsync(days, cancellationToken));

    [HttpGet("application")]
    [ProducesResponseType(typeof(AnalyticsApplicationDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AnalyticsApplicationDto>> Application(
        [FromQuery] int days = 14,
        CancellationToken cancellationToken = default)
        => Ok(await application.AnalyzeAsync(days, cancellationToken));

    [HttpGet("usage")]
    [ProducesResponseType(typeof(AnalyticsUsageDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AnalyticsUsageDto>> Usage(
        [FromQuery] int days = 14,
        CancellationToken cancellationToken = default)
        => Ok(await web.UsageAsync(days, cancellationToken));

    [HttpGet("catalog")]
    [ProducesResponseType(typeof(AnalyticsCatalogDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AnalyticsCatalogDto>> Catalog(
        [FromQuery] int days = 14,
        CancellationToken cancellationToken = default)
        => Ok(await web.CatalogAsync(days, cancellationToken));

    [HttpPost("purge")]
    [ProducesResponseType(typeof(PurgeResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PurgeResultDto>> Purge(
        [FromQuery] int? keepDays,
        CancellationToken cancellationToken = default)
    {
        var days = retention.Value.ClampKeepDays(keepDays);
        var deleted = await web.PurgeOlderThanAsync(days, cancellationToken);
        return Ok(new PurgeResultDto { Deleted = deleted, KeepDays = days });
    }
}

/// <summary>
/// Backward-compatible staff summary previously served by AdminService.
/// </summary>
[ApiController]
[Route("api/admin/analytics")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.Staff)]
public class LegacyAdminAnalyticsController(WebAnalyticsService web) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(AnalyticsSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AnalyticsSummaryDto>> Summary(
        [FromQuery] int days = 14,
        CancellationToken cancellationToken = default)
        => Ok(await web.SummarizeAsync(days, cancellationToken));
}
