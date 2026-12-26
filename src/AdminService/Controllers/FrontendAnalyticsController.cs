using AdminService.DTOs;
using AdminService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;

namespace AdminService.Controllers;

[ApiController]
[Route("api/admin/analytics")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.Staff)]
public class FrontendAnalyticsController(FrontendAnalyticsService analytics) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(FrontendAnalyticsSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<FrontendAnalyticsSummaryDto>> Summary(
        [FromQuery] int days = 14,
        CancellationToken cancellationToken = default)
        => Ok(await analytics.SummarizeAsync(days, cancellationToken));
}
