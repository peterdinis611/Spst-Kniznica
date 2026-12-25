using AdminService.DTOs;
using AdminService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdminService.Controllers;

/// <summary>
/// Browser/admin UI error reports. Anonymous, rate-limited, no stack traces.
/// </summary>
[ApiController]
[Route("api/admin/client-errors")]
[AllowAnonymous]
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
