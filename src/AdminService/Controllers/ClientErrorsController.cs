using AdminService.DTOs;
using AdminService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;

namespace AdminService.Controllers;

/// <summary>
/// UI error reports ingested by Next.js. Internal API key only — browsers post to
/// same-origin <c>/api/ops/client-errors</c>, which forwards with the Admin key.
/// </summary>
[ApiController]
[Route("api/admin/client-errors")]
[Authorize(Policy = AuthPolicies.InternalService)]
public class ClientErrorsController(AdminClientErrorService errors) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Report(
        [FromBody] ClientErrorReportRequest request,
        CancellationToken cancellationToken)
    {
        await errors.ReportAsync(request, cancellationToken);
        return NoContent();
    }
}
