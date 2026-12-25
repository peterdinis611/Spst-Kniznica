using LogService.DTOs;
using LogService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Errors;

namespace LogService.Controllers;

[ApiController]
[Route("api/internal/logs")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.InternalService)]
public class InternalLogsController(
    ApplicationLogService logs,
    ErrorAlertNotifier errorAlerts) : ControllerBase
{
    [HttpGet("stats")]
    [ProducesResponseType(typeof(ApplicationLogStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApplicationLogStatsDto>> Stats(CancellationToken cancellationToken)
        => Ok(await logs.GetStatsAsync(cancellationToken));

    [HttpGet]
    [ProducesResponseType(typeof(SpstKniznica.Common.Pagination.PagedResult<ApplicationLogDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<SpstKniznica.Common.Pagination.PagedResult<ApplicationLogDto>>> List(
        [FromQuery] ApplicationLogQuery query,
        CancellationToken cancellationToken)
        => Ok(await logs.SearchAsync(query, cancellationToken));

    [HttpPost]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Ingest(
        [FromBody] IngestLogBatchRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Entries is null || request.Entries.Count == 0)
        {
            throw AppValidationException.ForField("entries", "entries is required.");
        }

        foreach (var entry in request.Entries.Take(200))
        {
            ValidationGuard.AgainstNullOrWhiteSpace(entry.Level, "level");
            ValidationGuard.AgainstNullOrWhiteSpace(entry.Message, "message");
        }

        await logs.IngestBatchAsync(request, cancellationToken);
        errorAlerts.RequestEvaluateIfNeeded(request.Entries.Select(entry => entry.Level));
        return NoContent();
    }
}
