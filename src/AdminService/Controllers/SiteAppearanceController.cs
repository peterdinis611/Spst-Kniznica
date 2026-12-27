using AdminService.DTOs;
using AdminService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AdminService.Controllers;

[ApiController]
[Route("api/site/appearance")]
[Produces("application/json")]
[AllowAnonymous]
public class SiteAppearanceController(SiteAppearanceService appearance) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(SiteAppearanceDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SiteAppearanceDto>> Get(CancellationToken cancellationToken)
        => Ok(await appearance.GetAsync(cancellationToken));
}
