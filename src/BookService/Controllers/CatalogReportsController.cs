using BookService.DTOs;
using BookService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Hosting;

namespace BookService.Controllers;

[ApiController]
[Route("api/books/reports")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.Staff)]
public class CatalogReportsController(CatalogReportService reports) : ControllerBase
{
    [HttpGet]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(CatalogOpsReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CatalogOpsReportDto>> Get(CancellationToken cancellationToken)
        => Ok(await reports.GetAsync(cancellationToken));
}
