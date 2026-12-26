using AdminService.DTOs;
using AdminService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;

namespace AdminService.Controllers;

/// <summary>
/// Public frontend analytics ingest from Next. Internal key only.
/// </summary>
[ApiController]
[Route("api/internal/admin/analytics")]
[Authorize(Policy = AuthPolicies.InternalService)]
public class InternalFrontendAnalyticsController(FrontendAnalyticsService analytics) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Ingest(
        [FromBody] FrontendAnalyticsIngestRequest request,
        CancellationToken cancellationToken)
    {
        await analytics.IngestAsync(request, cancellationToken);
        return NoContent();
    }
}
