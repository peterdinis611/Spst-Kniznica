using BookingService.DTOs;
using BookingService.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Export;
using SpstKniznica.Common.Hosting;
using SpstKniznica.Common.Integrations;
using SpstKniznica.Common.Pagination;
using SpstKniznica.Common.Text;

namespace BookingService.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class BookingsController(
    IBookingService bookings,
    IRoleDirectory roles,
    IAuditLogger audit,
    TurnstileVerifier turnstile,
    ILogger<BookingsController> logger) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(PagedResult<BookingDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResult<BookingDto>>> Get(
        [FromQuery] BookingQueryFilter filter,
        [FromQuery] List<Guid>? ids,
        CancellationToken cancellationToken)
    {
        var classScoped = await TryApplyClassFilterAsync(filter, cancellationToken);
        if (classScoped is not null)
        {
            return classScoped;
        }

        if (ids is { Count: > 0 })
        {
            var batch = await bookings.GetByIdsAsync(ids, cancellationToken);
            if (filter.BorrowerEmails is not null)
            {
                var allowed = filter.BorrowerEmails
                    .Select(email => StringNormalize.Email(email))
                    .ToHashSet(StringComparer.Ordinal);
                batch = batch
                    .Where(item => allowed.Contains(StringNormalize.Email(item.BorrowerEmail)))
                    .ToList();
            }
            else if (!User.IsStaff())
            {
                var email = User.GetEmail();
                if (string.IsNullOrWhiteSpace(email))
                {
                    return Unauthorized(new
                    {
                        title = "Unauthorized",
                        detail = "Token neobsahuje email používateľa.",
                    });
                }

                batch = batch
                    .Where(item => StringNormalize.EmailEquals(item.BorrowerEmail, email))
                    .ToList();
            }

            return Ok(new PagedResult<BookingDto>
            {
                Items = batch,
                Page = 1,
                PageSize = batch.Count,
                TotalCount = batch.Count,
            });
        }

        if (!User.IsStaff() && filter.BorrowerEmails is null)
        {
            var email = User.GetEmail();
            if (string.IsNullOrWhiteSpace(email))
            {
                return Unauthorized(new
                {
                    title = "Unauthorized",
                    detail = "Token neobsahuje email používateľa.",
                });
            }

            filter.BorrowerEmail = email;
        }

        logger.LogInformation(
            "Searching bookings. Page={Page}, PageSize={PageSize}, Search={Search}, Status={Status}, Class={Class}, Actor={Actor}",
            filter.Page,
            filter.PageSize,
            filter.Search,
            filter.Status,
            filter.ClassName,
            LogRedaction.HashForLog(User.GetObjectId() ?? User.GetEmail()));

        var result = await bookings.SearchAsync(filter, cancellationToken);
        return Ok(result);
    }

    /// <summary>
    /// Staff may filter any class via <c>className</c>. Teachers are scoped to their
    /// RoleService assignment class (optional query must match). Returns an error result
    /// when the caller is blocked; otherwise null and <see cref="BookingQueryFilter.BorrowerEmails"/> may be set.
    /// </summary>
    private async Task<ActionResult?> TryApplyClassFilterAsync(
        BookingQueryFilter filter,
        CancellationToken cancellationToken)
    {
        var requested = string.IsNullOrWhiteSpace(filter.ClassName)
            ? null
            : filter.ClassName.Trim();
        var isStaff = User.IsStaff();
        var isTeacher = User.IsTeacher();

        if (!isStaff && !isTeacher)
        {
            filter.ClassName = null;
            filter.BorrowerEmails = null;
            return null;
        }

        if (isTeacher && !isStaff)
        {
            var oid = User.GetObjectId();
            if (string.IsNullOrWhiteSpace(oid))
            {
                return Unauthorized(new
                {
                    title = "Unauthorized",
                    detail = "Token neobsahuje identifikátor používateľa.",
                });
            }

            var teacherClass = await roles.GetClassNameAsync(oid, cancellationToken);
            if (string.IsNullOrWhiteSpace(teacherClass))
            {
                return BadRequest(new
                {
                    title = "Class not assigned",
                    detail = "Učiteľ nemá v RoleService priradenú triedu.",
                });
            }

            if (requested is not null
                && !string.Equals(requested, teacherClass, StringComparison.OrdinalIgnoreCase))
            {
                return Forbid();
            }

            requested = teacherClass;
        }
        else if (requested is null)
        {
            filter.BorrowerEmails = null;
            return null;
        }

        filter.ClassName = requested;
        filter.BorrowerEmail = null;
        filter.BorrowerEmails = await roles.GetEmailsByClassAsync(requested, cancellationToken);
        // Empty list → repository returns zero rows (no accidental full dump).
        return null;
    }

    /// <summary>
    /// Staff export of bookings (includes borrower PII). Audited + rate-limited.
    /// </summary>
    [HttpGet("export")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.DataExportPolicy)]
    [Produces("text/csv", "application/xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/pdf")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Export(
        [FromQuery] BookingQueryFilter filter,
        [FromQuery] ExportQuery export,
        CancellationToken cancellationToken)
    {
        export.Normalize();
        // Staff export must not inherit a reader-scoped email filter from the query string.
        filter.BorrowerEmail = null;

        var items = await ExportPaging.CollectAsync(
            filter,
            bookings.SearchAsync,
            export.Take,
            cancellationToken);

        string[] headers =
        [
            "id", "bookId", "bookCopyId", "borrowerName", "borrowerEmail", "status",
            "reservedAt", "borrowedAt", "dueDate", "returnedAt", "notes", "renewalCount",
            "createdAt", "updatedAt",
        ];

        var rows = items.Select(b => (IReadOnlyList<string?>)
        [
            SecureTabularExport.Cell(b.Id),
            SecureTabularExport.Cell(b.BookId),
            SecureTabularExport.Cell(b.BookCopyId),
            SecureTabularExport.Cell(b.BorrowerName),
            SecureTabularExport.Cell(b.BorrowerEmail),
            SecureTabularExport.Cell(b.Status),
            SecureTabularExport.Cell(b.ReservedAt),
            SecureTabularExport.Cell(b.BorrowedAt),
            SecureTabularExport.Cell(b.DueDate),
            SecureTabularExport.Cell(b.ReturnedAt),
            SecureTabularExport.Cell(b.Notes),
            SecureTabularExport.Cell(b.RenewalCount),
            SecureTabularExport.Cell(b.CreatedAt),
            SecureTabularExport.Cell(b.UpdatedAt),
        ]);

        audit.StaffAction(User, "booking.export", "Booking", export.Format, new
        {
            export.Format,
            Count = items.Count,
            Cap = export.Take,
            ContainsPii = true,
            filter.Status,
        });

        return ExportFileResult.Create(
            this,
            export.ResolvedFormat,
            "bookings",
            headers,
            rows,
            "bookings",
            "booking");
    }

    [HttpGet("{id:guid}")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(BookingDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<BookingDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        var booking = await bookings.GetByIdAsync(id, cancellationToken);

        if (!User.IsStaff())
        {
            var email = User.GetEmail();
            if (string.IsNullOrWhiteSpace(email)
                || !StringNormalize.EmailEquals(booking.BorrowerEmail, email))
            {
                // Hide existence of foreign bookings from non-staff callers.
                return NotFound();
            }
        }

        return Ok(booking);
    }

    [HttpPost]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(BookingDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<BookingDto>> Create(
        [FromBody] CreateBookingRequest request,
        CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email))
        {
            return Unauthorized(new
            {
                title = "Unauthorized",
                detail = "Token neobsahuje email používateľa.",
            });
        }

        request.BorrowerEmail = email;
        var name = User.GetDisplayName();
        if (!string.IsNullOrWhiteSpace(name))
        {
            request.BorrowerName = name;
        }

        if (!await turnstile.VerifyAsync(
                request.TurnstileToken,
                HttpContext.Connection.RemoteIpAddress?.ToString(),
                cancellationToken))
        {
            return BadRequest(new ValidationProblemDetails(new Dictionary<string, string[]>
            {
                ["turnstileToken"] = ["Cloudflare Turnstile overenie zlyhalo."],
            }));
        }

        logger.LogInformation(
            "Creating booking for book {BookId} by actor {ActorHash}",
            request.BookId,
            LogRedaction.HashForLog(User.GetObjectId() ?? email));

        var created = await bookings.CreateAsync(request, cancellationToken);
        audit.StaffAction(User, "booking.create", "Booking", created.Id.ToString(), new
        {
            created.BookId,
            created.Status,
        });
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(BookingDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<BookingDto>> Update(
        Guid id,
        [FromBody] UpdateBookingRequest request,
        CancellationToken cancellationToken)
    {
        var updated = await bookings.UpdateAsync(id, request, cancellationToken);
        audit.StaffAction(User, "booking.update", "Booking", id.ToString(), new { updated.Status });
        return Ok(updated);
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await bookings.DeleteAsync(id, cancellationToken);
        audit.StaffAction(User, "booking.delete", "Booking", id.ToString());
        return NoContent();
    }
}
