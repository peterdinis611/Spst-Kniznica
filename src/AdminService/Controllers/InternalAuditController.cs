using AdminService.DTOs;
using AdminService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Errors;

namespace AdminService.Controllers;

[ApiController]
[Route("api/internal/audit")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.InternalService)]
public class InternalAuditController(AuditLogService auditLogs) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Ingest(
        [FromBody] IngestAuditRequest request,
        CancellationToken cancellationToken)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrWhiteSpace(request.Action))
        {
            errors["action"] = ["action is required."];
        }

        if (string.IsNullOrWhiteSpace(request.EntityType))
        {
            errors["entityType"] = ["entityType is required."];
        }

        if (string.IsNullOrWhiteSpace(request.EntityId))
        {
            errors["entityId"] = ["entityId is required."];
        }

        ValidationGuard.Ensure(errors);

        await auditLogs.IngestAsync(request, cancellationToken);
        return NoContent();
    }
}
