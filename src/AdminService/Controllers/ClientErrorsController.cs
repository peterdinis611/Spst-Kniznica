using AdminService.DTOs;
using AdminService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;

namespace AdminService.Controllers;

/// <summary>
/// UI error reports from Next. Internal key only — browsers post to Next, not Admin.
/// </summary>
[ApiController]
[Route("api/internal/admin/client-errors")]
[Authorize(Policy = AuthPolicies.InternalService)]
public class ClientErrorsController(AdminClientErrorService errors) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Report(
        [FromBody] ClientErrorReportRequest request,
        CancellationToken cancellationToken)
    {
        await errors.ReportAsync(request, cancellationToken);
        return NoContent();
    }
}
