using BookingService.DTOs;
using BookingService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Export;
using SpstKniznica.Common.Hosting;
using SpstKniznica.Common.Integrations;
using SpstKniznica.Common.Text;

namespace BookingService.Controllers;

[ApiController]
[Route("api/bookings")]
[Produces("application/json")]
public class LibraryOpsController(
    LoanLifecycleService lifecycle,
    ILoanPolicyProvider loanPolicy,
    WaitlistService waitlist,
    FavoritesService favorites,
    Interfaces.IBookingService bookings,
    TurnstileVerifier turnstile,
    IAuditLogger audit) : ControllerBase
{
    [HttpGet("policy")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(LoanPolicyDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LoanPolicyDto>> GetPolicy(CancellationToken cancellationToken)
        => Ok(await lifecycle.GetPolicyAsync(cancellationToken));

    [HttpPut("policy")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(LoanPolicyDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LoanPolicyDto>> UpdatePolicy(
        [FromBody] UpdateLoanPolicyRequest request,
        CancellationToken cancellationToken)
    {
        var updated = await loanPolicy.SaveOverridesAsync(request, cancellationToken);
        audit.StaffAction(User, "booking.policy.update", "LoanPolicy", "singleton", new
        {
            updated.DefaultLoanDays,
            updated.MaxActiveLoansPerReader,
            updated.FreezeNewLoans,
        });
        return Ok(updated);
    }

    [HttpGet("desk/daily")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(DeskDailyDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DeskDailyDto>> DailyBoard(CancellationToken cancellationToken)
        => Ok(await lifecycle.GetDailyBoardAsync(cancellationToken));

    [HttpGet("desk/daily.csv")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.DataExportPolicy)]
    [Produces("text/csv")]
    public async Task<IActionResult> DailyBoardCsv(CancellationToken cancellationToken)
    {
        var board = await lifecycle.GetDailyBoardAsync(cancellationToken);
        string[] headers =
        [
            "section", "id", "bookId", "borrowerName", "borrowerEmail", "status", "dueDate",
        ];

        var rows = new List<IReadOnlyList<string?>>();

        void Add(string section, IEnumerable<BookingDto> items)
        {
            foreach (var item in items)
            {
                rows.Add(
                [
                    section,
                    SecureTabularExport.Cell(item.Id),
                    SecureTabularExport.Cell(item.BookId),
                    SecureTabularExport.Cell(item.BorrowerName),
                    SecureTabularExport.Cell(item.BorrowerEmail),
                    SecureTabularExport.Cell(item.Status),
                    SecureTabularExport.Cell(item.DueDate),
                ]);
            }
        }

        Add("overdue", board.Overdue);
        Add("dueSoon", board.DueSoon);
        Add("pickup", board.PickupReady);

        audit.StaffAction(User, "booking.desk.export", "Booking", "daily.csv", new
        {
            Format = "csv",
            Count = rows.Count,
            ContainsPii = true,
        });

        return ExportFileResult.Create(
            this,
            ExportFormat.Csv,
            "desk-daily",
            headers,
            rows,
            "deskDaily",
            "row");
    }

    [HttpPost("lifecycle/mark-overdue")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(LifecycleBatchResult), StatusCodes.Status200OK)]
    public async Task<ActionResult<LifecycleBatchResult>> MarkOverdue(CancellationToken cancellationToken)
    {
        var result = await lifecycle.MarkOverdueAsync(cancellationToken);
        audit.StaffAction(User, "booking.lifecycle.mark-overdue", "Booking", "batch", new
        {
            result.MarkedOverdue,
            Count = result.OverdueIds.Count,
        });
        return Ok(result);
    }

    [HttpPost("lifecycle/expire-reservations")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(LifecycleBatchResult), StatusCodes.Status200OK)]
    public async Task<ActionResult<LifecycleBatchResult>> ExpireReservations(CancellationToken cancellationToken)
    {
        var result = await lifecycle.ExpireUncollectedReservationsAsync(cancellationToken);
        audit.StaffAction(User, "booking.lifecycle.expire-reservations", "Booking", "batch", new
        {
            result.ExpiredReservations,
            Count = result.ExpiredReservationIds.Count,
        });
        return Ok(result);
    }

    [HttpPost("desk/bulk")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(DeskBulkResult), StatusCodes.Status200OK)]
    public async Task<ActionResult<DeskBulkResult>> DeskBulk(
        [FromBody] DeskBulkRequest request,
        CancellationToken cancellationToken)
    {
        var action = (request.Action ?? string.Empty).Trim().ToLowerInvariant();
        var ids = (request.Ids ?? []).Where(id => id != Guid.Empty).Distinct().Take(40).ToList();
        var errors = new List<string>();
        var ok = 0;

        foreach (var id in ids)
        {
            try
            {
                if (action is "checkout")
                {
                    await bookings.CheckoutAsync(id, null, cancellationToken);
                }
                else if (action is "return")
                {
                    await bookings.ReturnAsync(id, cancellationToken);
                }
                else
                {
                    return BadRequest(new { title = "Neznáma akcia", detail = "Použi checkout alebo return." });
                }

                ok++;
            }
            catch (Exception ex)
            {
                errors.Add($"{id}: {ex.Message}");
            }
        }

        audit.StaffAction(User, "booking.desk.bulk", "Booking", action, new
        {
            Succeeded = ok,
            Failed = errors.Count,
        });
        return Ok(new DeskBulkResult
        {
            Succeeded = ok,
            Failed = errors.Count,
            Errors = errors,
        });
    }

    [HttpPost("lifecycle/due-reminders")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(LifecycleBatchResult), StatusCodes.Status200OK)]
    public async Task<ActionResult<LifecycleBatchResult>> DueReminders(CancellationToken cancellationToken)
    {
        var result = await lifecycle.QueueDueRemindersAsync(cancellationToken);
        audit.StaffAction(User, "booking.lifecycle.due-reminders", "Booking", "batch", new
        {
            result.RemindersQueued,
            Count = result.ReminderBookingIds.Count,
        });
        return Ok(result);
    }

    [HttpPost("lifecycle/staff-overdue-digest")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(LifecycleBatchResult), StatusCodes.Status200OK)]
    public async Task<ActionResult<LifecycleBatchResult>> StaffOverdueDigest(CancellationToken cancellationToken)
    {
        var result = await lifecycle.QueueStaffOverdueDigestAsync(cancellationToken);
        audit.StaffAction(User, "booking.lifecycle.staff-overdue-digest", "Booking", "batch", new
        {
            result.DigestsQueued,
            Count = result.OverdueIds.Count,
        });
        return Ok(result);
    }

    [HttpPost("waitlist/book/{bookId:guid}/promote")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(PromoteWaitlistResult), StatusCodes.Status200OK)]
    public async Task<ActionResult<PromoteWaitlistResult>> PromoteWaitlist(
        Guid bookId,
        CancellationToken cancellationToken)
    {
        var booking = await lifecycle.PromoteWaitlistAsync(bookId, cancellationToken);
        audit.StaffAction(User, "booking.waitlist.promote", "WaitlistEntry", bookId.ToString(), new
        {
            Promoted = booking is not null,
            BookingId = booking?.Id,
        });
        return Ok(new PromoteWaitlistResult
        {
            Promoted = booking is not null,
            Booking = booking,
        });
    }

    [HttpPost("{id:guid}/checkout")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(BookingDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BookingDto>> Checkout(
        Guid id,
        [FromBody] CheckoutBookingRequest? request,
        CancellationToken cancellationToken)
    {
        var updated = await bookings.CheckoutAsync(id, request?.BookCopyId, cancellationToken);
        audit.StaffAction(User, "booking.checkout", "Booking", id.ToString(), new
        {
            updated.Status,
            updated.BookCopyId,
        });
        return Ok(updated);
    }

    [HttpPost("{id:guid}/return")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(BookingDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BookingDto>> Return(Guid id, CancellationToken cancellationToken)
    {
        var updated = await bookings.ReturnAsync(id, cancellationToken);
        audit.StaffAction(User, "booking.return", "Booking", id.ToString(), new { updated.Status });
        return Ok(updated);
    }

    [HttpPost("{id:guid}/cancel")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(BookingDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BookingDto>> Cancel(Guid id, CancellationToken cancellationToken)
    {
        var existing = await bookings.GetByIdAsync(id, cancellationToken);
        if (!User.IsStaff())
        {
            var email = User.GetEmail();
            if (string.IsNullOrWhiteSpace(email)
                || !StringNormalize.EmailEquals(existing.BorrowerEmail, email))
            {
                return NotFound();
            }
        }

        var updated = await bookings.CancelAsync(id, cancellationToken);
        audit.StaffAction(User, "booking.cancel", "Booking", id.ToString(), new { updated.Status });
        return Ok(updated);
    }

    [HttpPost("{id:guid}/renew")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(BookingDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BookingDto>> Renew(
        Guid id,
        [FromBody] RenewBookingRequest? request,
        CancellationToken cancellationToken)
    {
        var existing = await bookings.GetByIdAsync(id, cancellationToken);
        if (!User.IsStaff())
        {
            var email = User.GetEmail();
            if (string.IsNullOrWhiteSpace(email)
                || !StringNormalize.EmailEquals(existing.BorrowerEmail, email))
            {
                return NotFound();
            }
        }

        var updated = await bookings.RenewAsync(id, request?.ExtraDays, cancellationToken);
        audit.StaffAction(User, "booking.renew", "Booking", id.ToString(), new { updated.DueDate, updated.RenewalCount });
        return Ok(updated);
    }

    [HttpPost("waitlist")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(WaitlistEntryDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<WaitlistEntryDto>> JoinWaitlist(
        [FromBody] JoinWaitlistRequest request,
        CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        request.BorrowerEmail = email;
        var displayName = User.GetDisplayName()?.Trim();
        request.BorrowerName = !string.IsNullOrEmpty(displayName) ? displayName : email;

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

        var entry = await waitlist.JoinAsync(request, cancellationToken);
        audit.StaffAction(User, "booking.waitlist.join", "WaitlistEntry", entry.Id.ToString(), new
        {
            entry.BookId,
        });
        return Created($"/api/bookings/waitlist/{entry.Id}", entry);
    }

    [HttpGet("waitlist")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(IReadOnlyList<WaitlistEntryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<WaitlistEntryDto>>> StaffWaitlist(
        [FromQuery] int? limit,
        CancellationToken cancellationToken)
        => Ok(await waitlist.ListAllForStaffAsync(limit ?? 200, cancellationToken));

    [HttpGet("waitlist/mine")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(IReadOnlyList<WaitlistEntryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<WaitlistEntryDto>>> MyWaitlist(
        CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        return Ok(await waitlist.ListForBorrowerAsync(email, cancellationToken));
    }

    [HttpGet("waitlist/book/{bookId:guid}")]
    [Authorize(Policy = AuthPolicies.Staff)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(IReadOnlyList<WaitlistEntryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<WaitlistEntryDto>>> WaitlistForBook(
        Guid bookId,
        CancellationToken cancellationToken)
        => Ok(await waitlist.ListForBookAsync(bookId, cancellationToken));

    [HttpDelete("waitlist/{id:guid}")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> LeaveWaitlist(Guid id, CancellationToken cancellationToken)
    {
        await waitlist.LeaveAsync(id, User.GetEmail(), User.IsStaff(), cancellationToken);
        audit.StaffAction(User, "booking.waitlist.leave", "WaitlistEntry", id.ToString());
        return NoContent();
    }

    [HttpGet("favorites")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.PublicReadPolicy)]
    [ProducesResponseType(typeof(IReadOnlyList<FavoriteBookDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<FavoriteBookDto>>> ListFavorites(
        [FromQuery] string? listName,
        CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        return Ok(await favorites.ListAsync(email, listName, cancellationToken));
    }

    [HttpPost("favorites")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(typeof(FavoriteBookDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<FavoriteBookDto>> AddFavorite(
        [FromBody] AddFavoriteRequest request,
        CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        var created = await favorites.AddAsync(email, request, cancellationToken);
        audit.StaffAction(User, "booking.favorite.add", "FavoriteBook", created.Id.ToString(), new
        {
            created.BookId,
            created.ListName,
        });
        return Created($"/api/bookings/favorites/{created.Id}", created);
    }

    [HttpDelete("favorites/{id:guid}")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> RemoveFavorite(Guid id, CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        await favorites.RemoveAsync(id, email, cancellationToken);
        audit.StaffAction(User, "booking.favorite.remove", "FavoriteBook", id.ToString());
        return NoContent();
    }

    [HttpDelete("favorites/book/{bookId:guid}")]
    [Authorize(Policy = AuthPolicies.Authenticated)]
    [EnableRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> RemoveFavoriteByBook(
        Guid bookId,
        [FromQuery] string? listName,
        CancellationToken cancellationToken)
    {
        var email = User.GetEmail();
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        await favorites.RemoveByBookAsync(bookId, email, listName, cancellationToken);
        audit.StaffAction(User, "booking.favorite.remove", "FavoriteBook", bookId.ToString(), new
        {
            BookId = bookId,
            ListName = listName,
        });
        return NoContent();
    }

}
