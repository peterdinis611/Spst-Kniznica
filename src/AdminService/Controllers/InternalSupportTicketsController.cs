using AdminService.DTOs;
using AdminService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;

namespace AdminService.Controllers;

/// <summary>
/// Public ticket ingest from Next. Internal key only — browsers post to Next, not Admin.
/// </summary>
[ApiController]
[Route("api/internal/admin/tickets")]
[Authorize(Policy = AuthPolicies.InternalService)]
public class InternalSupportTicketsController(SupportTicketService tickets) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType(typeof(SupportTicketCreatedDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<SupportTicketCreatedDto>> Create(
        [FromBody] CreateSupportTicketRequest request,
        CancellationToken cancellationToken)
    {
        var created = await tickets.CreateAsync(request, cancellationToken);
        return Created($"/api/admin/tickets/{created.Id}", created);
    }
}
