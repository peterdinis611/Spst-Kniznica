using BookingService.DTOs;
using BookingService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Hosting;

namespace BookingService.Controllers;

[ApiController]
[Route("api/bookings/outbox")]
[Produces("application/json")]
[Authorize(Policy = AuthPolicies.Staff)]
public class OutboxController(OutboxAdminService outbox, IAuditLogger audit) : ControllerBase
{
    [HttpGet]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(OutboxBoardDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<OutboxBoardDto>> Board(CancellationToken cancellationToken)
        => Ok(await outbox.GetBoardAsync(cancellationToken));

    [HttpPost("retry")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(OutboxRetryResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<OutboxRetryResultDto>> RetryAll(CancellationToken cancellationToken)
    {
        var result = await outbox.RetryDeadLetterAsync(null, cancellationToken);
        audit.StaffAction(User, "booking.outbox.retry", "OutboxMessage", "dead-letter", new
        {
            result.Reset,
        });
        return Ok(result);
    }

    [HttpPost("{id:guid}/retry")]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(OutboxRetryResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<OutboxRetryResultDto>> RetryOne(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await outbox.RetryDeadLetterAsync(id, cancellationToken);
        audit.StaffAction(User, "booking.outbox.retry", "OutboxMessage", id.ToString(), new
        {
            result.Reset,
        });
        return Ok(result);
    }
}
