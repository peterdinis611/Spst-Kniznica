using BookingService.DTOs;
using BookingService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Hosting;

namespace BookingService.Controllers;

[ApiController]
[Route("api/bookings")]
[Produces("application/json")]
public class FinesNotificationsController(
    FineService fines,
    ReaderNotificationService notifications,
    IAuditLogger audit) : ControllerBase
{
    [HttpGet("fines/mine")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    public async Task<ActionResult<IReadOnlyList<FineDto>>> MyFines(CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        return Ok(await fines.ListMineAsync(email, cancellationToken));
    }

    [HttpGet("fines")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    public async Task<ActionResult<IReadOnlyList<FineDto>>> StaffFines(CancellationToken cancellationToken)
        => Ok(await fines.ListStaffAsync(cancellationToken));

    [HttpPost("{id:guid}/fine/pay")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    public async Task<ActionResult<FineDto>> Pay(
        Guid id,
        [FromBody] FineActionRequest? request,
        CancellationToken cancellationToken)
    {
        var dto = await fines.PayAsync(id, request?.Note, cancellationToken);
        audit.StaffAction(User, "booking.fine.pay", "Booking", id.ToString(), new { dto.Amount });
        return Ok(dto);
    }

    [HttpPost("{id:guid}/fine/waive")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    public async Task<ActionResult<FineDto>> Waive(
        Guid id,
        [FromBody] FineActionRequest? request,
        CancellationToken cancellationToken)
    {
        var dto = await fines.WaiveAsync(id, request?.Note, cancellationToken);
        audit.StaffAction(User, "booking.fine.waive", "Booking", id.ToString(), new { dto.Amount });
        return Ok(dto);
    }

    [HttpGet("notifications/mine")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    public async Task<ActionResult<IReadOnlyList<ReaderNotificationDto>>> MyNotifications(
        CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        var rows = await notifications.ListMineAsync(email, cancellationToken);
        return Ok(rows.Select(n => new ReaderNotificationDto
        {
            Id = n.Id,
            Kind = n.Kind,
            Title = n.Title,
            Body = n.Body,
            BookingId = n.BookingId,
            BookId = n.BookId,
            CreatedAt = n.CreatedAt,
            ReadAt = n.ReadAt,
        }).ToList());
    }

    [HttpPost("notifications/{id:guid}/read")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    public async Task<IActionResult> MarkRead(Guid id, CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        await notifications.MarkReadAsync(id, email, cancellationToken);
        return NoContent();
    }
}
