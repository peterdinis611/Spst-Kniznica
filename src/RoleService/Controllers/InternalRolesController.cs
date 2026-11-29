using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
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
