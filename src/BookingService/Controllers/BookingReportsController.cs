using BookingService.DTOs;
using BookingService.Interfaces;
using BookingService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Hosting;
using SpstKniznica.Common.Text;

namespace BookingService.Controllers;

[ApiController]
[Route("api/bookings")]
[Produces("application/json")]
public class BookingReportsController(
    BookingReportService reports,
    IRoleDirectory roles) : ControllerBase
{
    [HttpGet("reports/summary")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(BookingReportSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BookingReportSummaryDto>> Summary(
        [FromQuery] DateTimeOffset? from,
        [FromQuery] DateTimeOffset? to,
        CancellationToken cancellationToken)
        => Ok(await reports.GetSummaryAsync(from, to, cancellationToken));

    [HttpGet("reports/monthly")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(BookingMonthlyReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BookingMonthlyReportDto>> Monthly(
        [FromQuery] int? year,
        CancellationToken cancellationToken)
        => Ok(await reports.GetMonthlyAsync(year, cancellationToken));

    [HttpGet("history")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(BookingHistoryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BookingHistoryDto>> History(
        [FromQuery] string? email,
        CancellationToken cancellationToken)
    {
        var requested = string.IsNullOrWhiteSpace(email)
            ? User.GetEmail()
            : StringNormalize.EmailOrNull(email);
        if (string.IsNullOrWhiteSpace(requested))
        {
            return Unauthorized();
        }

        if (!User.IsStaff() &&
            !StringNormalize.EmailEquals(requested, User.GetEmail()))
        {
            return Forbid();
        }

        return Ok(await reports.GetReaderHistoryAsync(requested, cancellationToken));
    }

    [HttpGet("history/class")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(BookingHistoryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BookingHistoryDto>> ClassHistory(
        [FromQuery] string? className,
        CancellationToken cancellationToken)
    {
        if (!User.IsStaff() && !User.IsTeacher())
        {
            return Forbid();
        }

        var requested = string.IsNullOrWhiteSpace(className) ? null : className.Trim();
        if (User.IsTeacher() && !User.IsStaff())
        {
            var oid = User.GetObjectId();
            var teacherClass = string.IsNullOrWhiteSpace(oid)
                ? null
                : await roles.GetClassNameAsync(oid, cancellationToken);
            if (string.IsNullOrWhiteSpace(teacherClass))
            {
                return BadRequest(new { title = "Class not assigned", detail = "Učiteľ nemá priradenú triedu." });
            }

            if (requested is not null &&
                !string.Equals(requested, teacherClass, StringComparison.OrdinalIgnoreCase))
            {
                return Forbid();
            }

            requested = teacherClass;
        }

        if (string.IsNullOrWhiteSpace(requested))
        {
            return BadRequest(new { title = "className required", detail = "Zadajte triedu." });
        }

        return Ok(await reports.GetClassHistoryAsync(requested, cancellationToken));
    }

    [HttpGet("reports/class")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(ClassReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ClassReportDto>> ClassReport(
        [FromQuery] string? className,
        CancellationToken cancellationToken)
    {
        if (!User.IsStaff() && !User.IsTeacher())
        {
            return Forbid();
        }

        var requested = string.IsNullOrWhiteSpace(className) ? null : className.Trim();
        if (User.IsTeacher() && !User.IsStaff())
        {
            var oid = User.GetObjectId();
            var teacherClass = string.IsNullOrWhiteSpace(oid)
                ? null
                : await roles.GetClassNameAsync(oid, cancellationToken);
            if (string.IsNullOrWhiteSpace(teacherClass))
            {
                return BadRequest(new { title = "Class not assigned", detail = "Učiteľ nemá priradenú triedu." });
            }

            if (requested is not null &&
                !string.Equals(requested, teacherClass, StringComparison.OrdinalIgnoreCase))
            {
                return Forbid();
            }

            requested = teacherClass;
        }

        if (string.IsNullOrWhiteSpace(requested))
        {
            return BadRequest(new { title = "className required", detail = "Zadajte triedu." });
        }

        return Ok(await reports.GetClassReportAsync(requested, cancellationToken));
    }
}
