using BookingService.DTOs;
using BookingService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Hosting;

namespace BookingService.Controllers;

[ApiController]
[Route("api/bookings/privacy")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.Authenticated)]
public class ReaderPrivacyController(ReaderPrivacyService privacy, IAuditLogger audit) : ControllerBase
{
    [HttpGet("export")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.DataExportPolicy)]
    [ProducesResponseType(typeof(ReaderPrivacyExportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ReaderPrivacyExportDto>> Export(CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        var payload = await privacy.ExportAsync(email, cancellationToken);
        audit.StaffAction(User, "booking.privacy.export", "Reader", "self", new { Count = payload.Bookings.Count });
        return Ok(payload);
    }

    [HttpPost("erase")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(ReaderPrivacyEraseResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ReaderPrivacyEraseResultDto>> Erase(CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        var result = await privacy.EraseAsync(email, cancellationToken);
        audit.StaffAction(User, "booking.privacy.erase", "Reader", "self", new
        {
            result.CancelledReservations,
            result.AnonymizedBookings,
        });
        return Ok(result);
    }
}
