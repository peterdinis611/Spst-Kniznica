using AdminService.DTOs;
using AdminService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SpstKniznica.Common.Auth;

namespace AdminService.Controllers;

[ApiController]
[Route("api/admin/appearance")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.AdminOnly)]
public class AdminAppearanceController(
    SiteAppearanceService appearance,
    IAuditLogger audit) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(SiteAppearanceDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SiteAppearanceDto>> Get(CancellationToken cancellationToken)
        => Ok(await appearance.GetAsync(cancellationToken));

    [HttpPut]
    [ProducesResponseType(typeof(SiteAppearanceDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SiteAppearanceDto>> Update(
        [FromBody] UpdateSiteAppearanceRequest request,
        CancellationToken cancellationToken)
    {
        var saved = await appearance.SaveAsync(request, cancellationToken);
        audit.StaffAction(User, "site.appearance.update", "SiteAppearance", "singleton", new
        {
            saved.ChristmasThemeEnabled,
        });
        return Ok(saved);
    }
}
