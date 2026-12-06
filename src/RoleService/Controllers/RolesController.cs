using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RoleService.DTOs;
using RoleService.Services;
using SpstKniznica.Common.Auth;

namespace RoleService.Controllers;

[ApiController]
[Route("api/roles")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.AdminOnly)]
public class RolesController(IRoleAssignmentService roles, IAuditLogger audit) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<string>), StatusCodes.Status200OK)]
    public ActionResult<IReadOnlyList<string>> Catalog()
        => Ok(roles.Catalog);

    [HttpGet("assignments")]
    [ProducesResponseType(typeof(IReadOnlyList<UserAssignmentDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<UserAssignmentDto>>> List(
        [FromQuery] string? q,
        [FromQuery] string? role,
        CancellationToken cancellationToken)
        => Ok(await roles.ListAsync(q, role, cancellationToken));

    [HttpGet("assignments/{objectId}")]
    [ProducesResponseType(typeof(UserAssignmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserAssignmentDto>> Get(
        string objectId,
        CancellationToken cancellationToken)
    {
        var assignment = await roles.GetAsync(objectId, cancellationToken);
        return assignment is null ? NotFound() : Ok(assignment);
    }

    [HttpPut("assignments/{objectId}")]
    [ProducesResponseType(typeof(UserAssignmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<UserAssignmentDto>> Replace(
        string objectId,
        [FromBody] ReplaceAssignmentsRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var actor = User.GetObjectId() ?? "unknown";
            var saved = await roles.ReplaceAsync(objectId, request, actor, cancellationToken);
            audit.StaffAction(User, "role.assignment.upsert", "UserRoleAssignment", objectId, new
            {
                saved.ObjectId,
                saved.Roles,
                saved.Email,
                saved.DisplayName,
                saved.ClassName,
            });
            return Ok(saved);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { detail = ex.Message });
        }
    }

    [HttpDelete("assignments/{objectId}/{role}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> DeleteRole(
        string objectId,
        string role,
        CancellationToken cancellationToken)
    {
        try
        {
            var deleted = await roles.DeleteRoleAsync(objectId, role, cancellationToken);
            if (!deleted)
            {
                return NotFound();
            }

            audit.StaffAction(User, "role.assignment.delete", "UserRoleAssignment", objectId, new
            {
                ObjectId = objectId,
                Role = role,
            });
            return NoContent();
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { detail = ex.Message });
        }
    }
}
