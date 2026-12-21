using BookingService.DTOs;
using BookingService.Interfaces;
using BookingService.Models;
using BookingService.Options;
using Microsoft.Extensions.Options;
using SpstKniznica.Caching;
using SpstKniznica.Common.Messaging;

namespace BookingService.Services;

public sealed class LoanLifecycleService(
    IUnitOfWork unitOfWork,
    IAppCache cache,
    IIntegrationEventPublisher eventPublisher,
    ILoanNotificationSender notificationSender,
    ILoanPolicyProvider loanPolicy,
    WaitlistService waitlist,
    IBookCatalogLookup bookCatalog,
    BookingDtoEnricher enricher,
    SchoolCalendarService schoolCalendar,
    ReaderNotificationService readerNotifications,
    IOptions<StaffDigestOptions> staffDigest,
    ILogger<LoanLifecycleService> logger)
{
    public Task<LoanPolicyDto> GetPolicyAsync(CancellationToken cancellationToken = default)
        => loanPolicy.GetPolicyDtoAsync(cancellationToken);

    public async Task<LifecycleBatchResult> MarkOverdueAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var pastDue = await unitOfWork.Bookings.ListActivePastDueAsync(now, cancellationToken);
        var ids = new List<Guid>();

        foreach (var booking in pastDue)
        {
            var tracked = await unitOfWork.Bookings.GetTrackedByIdAsync(booking.Id, cancellationToken);
            if (tracked is null || tracked.Status != BookingStatus.Active) continue;

            tracked.Status = BookingStatus.Overdue;
            tracked.UpdatedAt = now;
            unitOfWork.Bookings.Update(tracked);
            await unitOfWork.SaveChangesAsync(cancellationToken);

            await eventPublisher.PublishAsync(
                new BookingUpdatedEvent(
                    tracked.Id,
                    tracked.BookId,
                    tracked.BookCopyId,
                    tracked.BorrowerName,
                    tracked.BorrowerEmail,
                    tracked.Status.ToString(),
                    tracked.DueDate),
                cancellationToken);

            await cache.RemoveAsync(CacheKeys.Booking(tracked.Id), cancellationToken);
            await readerNotifications.AddAsync(
                tracked.BorrowerEmail,
                "overdue",
                "Výpožička je po termíne",
                "Termín vrátenia už uplynul. V knižnici môže vzniknúť pokuta.",
                tracked.Id,
                tracked.BookId,
                cancellationToken);
            ids.Add(tracked.Id);
            logger.LogInformation("Marked booking {BookingId} overdue", tracked.Id);
        }

        return new LifecycleBatchResult
        {
            MarkedOverdue = ids.Count,
            OverdueIds = ids,
        };
    }

    public async Task<LifecycleBatchResult> ExpireUncollectedReservationsAsync(
        CancellationToken cancellationToken = default)
    {
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var pickupDays = policy.PickupDays > 0 ? policy.PickupDays : 3;
        var now = DateTimeOffset.UtcNow;
        var reserved = await unitOfWork.Bookings.ListReservedAsync(cancellationToken);
        var ids = new List<Guid>();

        foreach (var booking in reserved)
        {
            if (booking.ReservedAt.AddDays(pickupDays) > now)
            {
                continue;
            }

            var tracked = await unitOfWork.Bookings.GetTrackedByIdAsync(booking.Id, cancellationToken);
            if (tracked is null || tracked.Status != BookingStatus.Reserved) continue;

            tracked.Status = BookingStatus.Cancelled;
            tracked.UpdatedAt = now;
            tracked.Notes = string.IsNullOrWhiteSpace(tracked.Notes)
                ? "Rezervácia vypršala — nevyzdvihnuté v termíne."
                : tracked.Notes;
            unitOfWork.Bookings.Update(tracked);
            await unitOfWork.SaveChangesAsync(cancellationToken);

            await eventPublisher.PublishAsync(
                new BookingUpdatedEvent(
                    tracked.Id,
                    tracked.BookId,
                    tracked.BookCopyId,
                    tracked.BorrowerName,
                    tracked.BorrowerEmail,
                    tracked.Status.ToString(),
                    tracked.DueDate),
                cancellationToken);

            await cache.RemoveAsync(CacheKeys.Booking(tracked.Id), cancellationToken);
            await readerNotifications.AddAsync(
                tracked.BorrowerEmail,
                "pickup-expired",
                "Rezervácia vypršala",
                "Rezerváciu si nevyzdvihol v termíne, preto bola zrušená.",
                tracked.Id,
                tracked.BookId,
                cancellationToken);
            await TryPromoteWaitlistAsync(tracked.BookId, cancellationToken);
            ids.Add(tracked.Id);
            logger.LogInformation("Expired uncollected reservation {BookingId}", tracked.Id);
        }

        return new LifecycleBatchResult
        {
            ExpiredReservations = ids.Count,
            ExpiredReservationIds = ids,
        };
    }

    public async Task<LifecycleBatchResult> QueueDueRemindersAsync(CancellationToken cancellationToken = default)
    {
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var now = DateTimeOffset.UtcNow;
        var windowEnd = now.AddDays(policy.ReminderDaysBeforeDue);
        var dueSoon = await unitOfWork.Bookings.ListDueSoonAsync(now, windowEnd, cancellationToken);
        var reminded = new List<Guid>();

        foreach (var booking in dueSoon)
        {
            if (booking.LastReminderAt is { } last
                && last > now.AddHours(-20))
            {
                continue;
            }

            var tracked = await unitOfWork.Bookings.GetTrackedByIdAsync(booking.Id, cancellationToken);
            if (tracked is null) continue;

            tracked.LastReminderAt = now;
            tracked.UpdatedAt = now;
            unitOfWork.Bookings.Update(tracked);
            await unitOfWork.SaveChangesAsync(cancellationToken);
            await cache.RemoveAsync(CacheKeys.Booking(tracked.Id), cancellationToken);

            var titleSnap = await bookCatalog.GetBookAsync(tracked.BookId, cancellationToken);
            var message = new LoanNotificationMessage(
                tracked.Id,
                tracked.BookId,
                tracked.BorrowerEmail,
                tracked.BorrowerName,
                tracked.DueDate,
                BookTitle: titleSnap?.Title);

            await eventPublisher.PublishAsync(
                new LoanDueReminderEvent(
                    tracked.Id,
                    tracked.BookId,
                    tracked.BorrowerName,
                    tracked.BorrowerEmail,
                    tracked.DueDate),
                cancellationToken);
            await notificationSender.SendDueReminderAsync(message, cancellationToken);
            await readerNotifications.AddAsync(
                tracked.BorrowerEmail,
                "due-soon",
                "Blíži sa termín vrátenia",
                $"Výpožičku treba vrátiť do {tracked.DueDate:d. M. yyyy}.",
                tracked.Id,
                tracked.BookId,
                cancellationToken);

            reminded.Add(tracked.Id);
        }

        return new LifecycleBatchResult
        {
            RemindersQueued = reminded.Count,
            ReminderBookingIds = reminded,
        };
    }

    public async Task TryPromoteWaitlistAsync(Guid bookId, CancellationToken cancellationToken = default)
        => _ = await PromoteWaitlistAsync(bookId, cancellationToken);

    /// <summary>
    /// Staff/manual promote: dequeue next waiter into a Reserved booking, or null if none/capacity full.
    /// </summary>
    public async Task<BookingDto?> PromoteWaitlistAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var snapshot = await bookCatalog.GetBookAsync(bookId, cancellationToken);
        var activeCount = await unitOfWork.Bookings.CountActiveBookingsForBookAsync(
            bookId,
            excludeId: null,
            cancellationToken);
        var capacity = BookingAppService.ResolveLoanCapacity(snapshot, activeCount);
        if (activeCount >= capacity) return null;

        var next = await waitlist.DequeueNextAsync(bookId, cancellationToken);
        if (next is null) return null;

        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var due = await schoolCalendar.AdjustDueDateAsync(
            DateTimeOffset.UtcNow.AddDays(policy.DefaultLoanDays),
            cancellationToken);

        var now = DateTimeOffset.UtcNow;
        var booking = new Booking
        {
            Id = Guid.NewGuid(),
            BookId = bookId,
            BorrowerName = next.BorrowerName,
            BorrowerEmail = next.BorrowerEmail,
            Status = BookingStatus.Reserved,
            ReservedAt = now,
            DueDate = due,
            Notes = "Automaticky z čakacieho zoznamu",
            CreatedAt = now,
            UpdatedAt = now,
        };

        await unitOfWork.Bookings.AddAsync(booking, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        await eventPublisher.PublishAsync(
            new BookingCreatedEvent(
                booking.Id,
                booking.BookId,
                booking.BookCopyId,
                booking.BorrowerName,
                booking.BorrowerEmail,
                booking.Status.ToString(),
                booking.DueDate),
            cancellationToken);

        var notify = new LoanNotificationMessage(
            booking.Id,
            booking.BookId,
            booking.BorrowerEmail,
            booking.BorrowerName,
            booking.DueDate,
            BookTitle: snapshot?.Title);

        await eventPublisher.PublishAsync(
            new WaitlistPickupReadyEvent(
                booking.Id,
                booking.BookId,
                booking.BorrowerName,
                booking.BorrowerEmail,
                booking.DueDate),
            cancellationToken);
        await notificationSender.SendWaitlistPromotionAsync(notify, cancellationToken);
        await readerNotifications.AddAsync(
            booking.BorrowerEmail,
            "waitlist-ready",
            "Rezervácia z čakacieho zoznamu",
            "Titul je pripravený na vyzdvihnutie v knižnici.",
            booking.Id,
            booking.BookId,
            cancellationToken);

        logger.LogInformation(
            "Promoted waitlist for book {BookId} → {Email} as booking {BookingId}",
            bookId,
            next.BorrowerEmail,
            booking.Id);

        var dto = Map(booking);
        await enricher.EnrichAsync(dto, cancellationToken);
        return dto;
    }

    public async Task<DeskDailyDto> GetDailyBoardAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var soonEnd = now.AddDays(policy.ReminderDaysBeforeDue);

        var pastDueActive = await unitOfWork.Bookings.ListActivePastDueAsync(now, cancellationToken);
        var overduePage = await unitOfWork.Bookings.FindAsync(
            new BookingQueryFilter { Status = BookingStatus.Overdue, Page = 1, PageSize = 50 },
            cancellationToken);
        var dueSoon = await unitOfWork.Bookings.ListDueSoonAsync(now, soonEnd, cancellationToken);
        var reserved = await unitOfWork.Bookings.FindAsync(
            new BookingQueryFilter { Status = BookingStatus.Reserved, Page = 1, PageSize = 50, SortBy = "dueDate" },
            cancellationToken);
        var active = await unitOfWork.Bookings.FindAsync(
            new BookingQueryFilter { Status = BookingStatus.Active, Page = 1, PageSize = 1 },
            cancellationToken);

        var overdueDtos = overduePage.Items.Select(Map)
            .Concat(pastDueActive.Select(Map))
            .GroupBy(b => b.Id)
            .Select(g => g.First())
            .OrderBy(b => b.DueDate)
            .Take(40)
            .ToList();
        var dueSoonDtos = dueSoon.Take(40).Select(Map).ToList();
        var pickupDtos = reserved.Items.Select(Map).Take(40).ToList();

        await enricher.EnrichAsync(
            overdueDtos.Concat(dueSoonDtos).Concat(pickupDtos).ToList(),
            cancellationToken);

        var today = DateOnly.FromDateTime(now.UtcDateTime);
        var holidays = await schoolCalendar.GetHolidaysAroundAsync(
            today,
            today.AddDays(30),
            cancellationToken);

        return new DeskDailyDto
        {
            GeneratedAt = now.ToString("O"),
            OverdueCount = overdueDtos.Count,
            DueSoonCount = dueSoon.Count,
            ReservedCount = reserved.TotalCount,
            ActiveCount = active.TotalCount,
            IsNonSchoolDay = await schoolCalendar.IsNonSchoolDayAsync(today, cancellationToken),
            UpcomingHolidays = holidays
                .Select(h => $"{h.Date:yyyy-MM-dd} · {h.LocalName}")
                .Take(8)
                .ToList(),
            OpeningHours = policy.OpeningHours,
            PickupDays = policy.PickupDays > 0 ? policy.PickupDays : 3,
            Overdue = overdueDtos,
            DueSoon = dueSoonDtos,
            PickupReady = pickupDtos,
        };
    }

    /// <summary>
    /// Queues the weekly staff digest (žiaci po termíne) to configured recipients.
    /// </summary>
    public async Task<LifecycleBatchResult> QueueStaffOverdueDigestAsync(
        CancellationToken cancellationToken = default)
    {
        var recipients = (staffDigest.Value.Recipients ?? [])
            .Select(r => r.Trim())
            .Where(r => r.Contains('@', StringComparison.Ordinal))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (recipients.Length == 0)
        {
            logger.LogInformation("Staff overdue digest skipped — StaffDigest:Recipients is empty");
            return new LifecycleBatchResult();
        }

        var board = await GetDailyBoardAsync(cancellationToken);
        var generatedAt = DateTimeOffset.TryParse(board.GeneratedAt, out var parsed)
            ? parsed
            : DateTimeOffset.UtcNow;

        var rows = board.Overdue.Count == 0
            ? "(žiadne výpožičky po termíne)"
            : string.Join(
                "\n",
                board.Overdue.Select(b =>
                {
                    var title = string.IsNullOrWhiteSpace(b.BookTitle) ? b.BookId.ToString() : b.BookTitle;
                    var due = b.DueDate.ToString("dd.MM.yyyy");
                    return $"• {b.BorrowerName} <{b.BorrowerEmail}> — {title} (do {due})";
                }));

        var queued = 0;
        foreach (var email in recipients)
        {
            await notificationSender.SendStaffOverdueDigestAsync(
                new StaffOverdueDigestMessage(
                    email,
                    null,
                    board.OverdueCount,
                    rows,
                    generatedAt),
                cancellationToken);
            queued++;
        }

        logger.LogInformation(
            "Queued staff overdue digest to {Recipients} recipient(s); overdue={Overdue}",
            queued,
            board.OverdueCount);

        return new LifecycleBatchResult
        {
            DigestsQueued = queued,
            OverdueIds = board.Overdue.Select(b => b.Id).ToArray(),
        };
    }

    private static BookingDto Map(Booking booking) => new()
    {
        Id = booking.Id,
        BookId = booking.BookId,
        BookCopyId = booking.BookCopyId,
        BorrowerName = booking.BorrowerName,
        BorrowerEmail = booking.BorrowerEmail,
        Status = booking.Status,
        ReservedAt = booking.ReservedAt,
        BorrowedAt = booking.BorrowedAt,
        DueDate = booking.DueDate,
        ReturnedAt = booking.ReturnedAt,
        Notes = booking.Notes,
        CreatedAt = booking.CreatedAt,
        UpdatedAt = booking.UpdatedAt,
    };
}
