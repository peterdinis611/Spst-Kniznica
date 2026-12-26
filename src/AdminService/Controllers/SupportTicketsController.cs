using AdminService.DTOs;
using AdminService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;

namespace AdminService.Controllers;

[ApiController]
[Route("api/admin/tickets")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.Staff)]
public class SupportTicketsController(SupportTicketService tickets) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(SupportTicketListDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SupportTicketListDto>> List(
        [FromQuery] string? status,
        CancellationToken cancellationToken)
        => Ok(await tickets.ListAsync(status, cancellationToken));

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(SupportTicketDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SupportTicketDto>> Get(
        Guid id,
        CancellationToken cancellationToken)
        => Ok(await tickets.GetAsync(id, cancellationToken));

    [HttpPatch("{id:guid}")]
    [ProducesResponseType(typeof(SupportTicketDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SupportTicketDto>> Update(
        Guid id,
        [FromBody] UpdateSupportTicketRequest request,
        CancellationToken cancellationToken)
        => Ok(await tickets.UpdateAsync(id, request, cancellationToken));
}
