using AnalyticsService.DTOs;
using AnalyticsService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;

namespace AnalyticsService.Controllers;

/// <summary>
/// Public frontend analytics ingest from Next. Internal key only.
/// </summary>
[ApiController]
[Route("api/internal/analytics")]
[Authorize(Policy = AuthPolicies.InternalService)]
public class InternalAnalyticsController(WebAnalyticsService analytics) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Ingest(
        [FromBody] AnalyticsIngestRequest request,
        CancellationToken cancellationToken)
    {
        await analytics.IngestAsync(request, cancellationToken);
        return NoContent();
    }
}

/// <summary>
/// Compatibility ingest path used by older Next BFF builds.
/// </summary>
[ApiController]
[Route("api/internal/admin/analytics")]
[Authorize(Policy = AuthPolicies.InternalService)]
public class LegacyInternalAnalyticsController(WebAnalyticsService analytics) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Ingest(
        [FromBody] AnalyticsIngestRequest request,
        CancellationToken cancellationToken)
    {
        await analytics.IngestAsync(request, cancellationToken);
        return NoContent();
    }
}
