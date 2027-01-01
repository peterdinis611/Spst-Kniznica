using AdminService.DTOs;
using AdminService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;

namespace AdminService.Controllers;

[ApiController]
[Route("api/internal/admin/alerts")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.InternalService)]
public class InternalAlertsController(AdminAlertNotifyService alertNotify) : ControllerBase
{
    [HttpPost("evaluate")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Evaluate(CancellationToken cancellationToken)
    {
        await alertNotify.EvaluateAndNotifyAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost("watchdog-restart")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> WatchdogRestart(
        [FromBody] WatchdogRestartReportDto body,
        CancellationToken cancellationToken)
    {
        await alertNotify.NotifyWatchdogRestartFailedAsync(body, cancellationToken);
        return NoContent();
    }
}
