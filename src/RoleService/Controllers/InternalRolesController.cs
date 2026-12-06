using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RoleService.DTOs;
using RoleService.Services;
using SpstKniznica.Common.Auth;

namespace RoleService.Controllers;

/// <summary>
/// Service-to-service role lookup — requires <c>X-Internal-Api-Key</c>.
/// </summary>
[ApiController]
[Route("api/internal/roles")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.InternalService)]
public class InternalRolesController(IRoleAssignmentService roles) : ControllerBase
{
    [HttpGet("by-class")]
    [ProducesResponseType(typeof(IReadOnlyList<string>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<IReadOnlyList<string>>> EmailsByClass(
        [FromQuery] string className,
        CancellationToken cancellationToken)
    {
        try
        {
            return Ok(await roles.GetEmailsByClassAsync(className, cancellationToken));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { detail = ex.Message });
        }
    }

    [HttpGet("{objectId}/assignment")]
    [ProducesResponseType(typeof(UserAssignmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<UserAssignmentDto>> GetAssignment(
        string objectId,
        CancellationToken cancellationToken)
    {
        try
        {
            var assignment = await roles.GetAsync(objectId, cancellationToken);
            return assignment is null ? NotFound() : Ok(assignment);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { detail = ex.Message });
        }
    }

    [HttpGet("{objectId}")]
    [ProducesResponseType(typeof(IReadOnlyList<string>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<IReadOnlyList<string>>> Get(
        string objectId,
        CancellationToken cancellationToken)
    {
        try
        {
            return Ok(await roles.GetRolesAsync(objectId, cancellationToken));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { detail = ex.Message });
        }
    }
}
