using BookingService.DTOs;
using BookingService.Exceptions;
using BookingService.Interfaces;
using BookingService.Models;
using BookingService.Options;
using FluentValidation;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Caching;
using SpstKniznica.Common.Messaging;
using SpstKniznica.Common.Pagination;
using SpstKniznica.Common.Text;

namespace BookingService.Services;

public class BookingAppService(
    IUnitOfWork unitOfWork,
    IBookCatalogLookup bookCatalog,
    BookingDtoEnricher enricher,
    IAppCache cache,
    IIntegrationEventPublisher eventPublisher,
    IValidator<CreateBookingRequest> createValidator,
    IValidator<UpdateBookingRequest> updateValidator,
    ILoanPolicyProvider loanPolicy,
    LoanLifecycleService lifecycle,
    SchoolCalendarService schoolCalendar,
    ILoanNotificationSender notifications,
    FineService fines,
    ReaderNotificationService readerNotifications,
    ILogger<BookingAppService> logger) : IBookingService
{
    public async Task<PagedResult<BookingDto>> SearchAsync(
        BookingQueryFilter filter,
        CancellationToken cancellationToken = default)
    {
        logger.LogDebug(
            "Searching bookings. Page={Page}, PageSize={PageSize}, Search={Search}, Status={Status}, BookId={BookId}",
            filter.Page,
            filter.PageSize,
            filter.Search,
            filter.Status,
            filter.BookId);

        var result = await unitOfWork.Bookings.FindAsync(filter, cancellationToken);
        var mapped = result.Map(Map);
        await enricher.EnrichAsync(mapped.Items, cancellationToken);
        return mapped;
    }

    public async Task<BookingDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var dto = await cache.GetOrSetAsync(
            CacheKeys.Booking(id),
            async ct =>
            {
                var booking = await GetRequiredAsync(id, tracked: false, ct);
                return Map(booking);
            },
            TimeSpan.FromMinutes(10),
            cancellationToken);
        await enricher.EnrichAsync(dto, cancellationToken);
        return dto;
    }

    public async Task<IReadOnlyList<BookingDto>> GetByIdsAsync(
        IReadOnlyList<Guid> ids,
        CancellationToken cancellationToken = default)
    {
        var distinct = ids.Where(id => id != Guid.Empty).Distinct().Take(100).ToArray();
        if (distinct.Length == 0)
        {
            return [];
        }

        var rows = await unitOfWork.Bookings.GetByIdsAsync(distinct, cancellationToken);
        var byId = rows.ToDictionary(booking => booking.Id, Map);
        var mapped = distinct.Where(byId.ContainsKey).Select(id => byId[id]).ToList();
        await enricher.EnrichAsync(mapped, cancellationToken);
        return mapped;
    }

    public async Task<BookingDto> CreateAsync(
        CreateBookingRequest request,
        CancellationToken cancellationToken = default)
    {
        // Readers (and desk create) always open a reservation. Copy + Active belong to checkout.
        request.Status = BookingStatus.Reserved;
        request.BookCopyId = null;
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var loanDays = Math.Max(1, policy.DefaultLoanDays);
        request.DueDate = await schoolCalendar.AdjustDueDateAsync(
            DateTimeOffset.UtcNow.AddDays(loanDays),
            cancellationToken);

        EnsureValid(await createValidator.ValidateAsync(request, cancellationToken));
        await EnsureNotFrozenAsync(cancellationToken);

        var borrowerEmail = NormalizeEmail(request.BorrowerEmail);
        await EnsureNoUnpaidFinesAsync(borrowerEmail, cancellationToken);
        await EnsureReaderUnderLoanLimitAsync(borrowerEmail, excludeBookingId: null, cancellationToken);

        await using var transaction =
            await unitOfWork.BeginTransactionAsync(cancellationToken);

        await EnsureBookCanAcceptReservationAsync(
            request.BookId,
            borrowerEmail,
            excludeBookingId: null,
            cancellationToken);

        var now = DateTimeOffset.UtcNow;
        var booking = new Booking
        {
            Id = Guid.NewGuid(),
            BookId = request.BookId,
            BookCopyId = null,
            BorrowerName = StringNormalize.Required(request.BorrowerName),
            BorrowerEmail = borrowerEmail,
            Status = BookingStatus.Reserved,
            ReservedAt = now,
            BorrowedAt = null,
            DueDate = request.DueDate,
            ReturnedAt = null,
            Notes = StringNormalize.Optional(request.Notes),
            CreatedAt = now,
            UpdatedAt = now
        };

        await unitOfWork.Bookings.AddAsync(booking, cancellationToken);
        await SaveBookingOrConflictAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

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

        var dto = Map(booking);
        await enricher.EnrichAsync(dto, cancellationToken);
        await cache.SetAsync(CacheKeys.Booking(booking.Id), dto, TimeSpan.FromMinutes(10), cancellationToken);

        logger.LogInformation(
            "Created booking {BookingId} for book {BookId} ({Status})",
            booking.Id,
            booking.BookId,
            booking.Status);
        return dto;
    }

    public async Task<BookingDto> UpdateAsync(
        Guid id,
        UpdateBookingRequest request,
        CancellationToken cancellationToken = default)
    {
        var context = new ValidationContext<UpdateBookingRequest>(request);
        context.RootContextData["BookingId"] = id;
        EnsureValid(await updateValidator.ValidateAsync(context, cancellationToken));

        var booking = await GetRequiredAsync(id, tracked: true, cancellationToken);

        var nextStatus = request.Status;
        if (nextStatus is BookingStatus.Reserved or BookingStatus.Active or BookingStatus.Overdue)
        {
            // Catalog lendability only for open loans — returning a Borrowed copy must not fail IsLendable.
            await EnsureCopyAvailableAsync(
                request.BookCopyId,
                id,
                cancellationToken,
                expectedBookId: request.BookId);
            await EnsureBookCanAcceptReservationAsync(
                request.BookId,
                NormalizeEmail(request.BorrowerEmail),
                excludeBookingId: id,
                cancellationToken);
        }

        var previousStatus = booking.Status;
        var now = DateTimeOffset.UtcNow;

        booking.BookId = request.BookId;
        booking.BookCopyId = request.BookCopyId;
        booking.BorrowerName = StringNormalize.Required(request.BorrowerName);
        booking.BorrowerEmail = NormalizeEmail(request.BorrowerEmail);
        booking.Status = request.Status;
        booking.DueDate = await schoolCalendar.AdjustDueDateAsync(request.DueDate, cancellationToken);
        booking.Notes = StringNormalize.Optional(request.Notes);
        booking.UpdatedAt = now;

        ApplyStatusTimestamps(booking, previousStatus, request.Status, now);

        unitOfWork.Bookings.Update(booking);
        await SaveBookingOrConflictAsync(cancellationToken);

        await eventPublisher.PublishAsync(
            new BookingUpdatedEvent(
                booking.Id,
                booking.BookId,
                booking.BookCopyId,
                booking.BorrowerName,
                booking.BorrowerEmail,
                booking.Status.ToString(),
                booking.DueDate),
            cancellationToken);

        if ((previousStatus is BookingStatus.Reserved or BookingStatus.Active or BookingStatus.Overdue)
            && (nextStatus is BookingStatus.Returned or BookingStatus.Cancelled))
        {
            await lifecycle.TryPromoteWaitlistAsync(booking.BookId, cancellationToken);
        }

        var dto = Map(booking);
        await enricher.EnrichAsync(dto, cancellationToken);
        await cache.SetAsync(CacheKeys.Booking(booking.Id), dto, TimeSpan.FromMinutes(10), cancellationToken);

        logger.LogInformation(
            "Updated booking {BookingId} for book {BookId} ({Status})",
            booking.Id,
            booking.BookId,
            booking.Status);
        return dto;
    }

    public async Task<BookingDto> CancelAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var booking = await GetRequiredAsync(id, tracked: true, cancellationToken);
        if (booking.Status != BookingStatus.Reserved)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Status"] = ["Zrušiť môžeš len rezerváciu (ešte nevydanú)."]
            });
        }

        return await UpdateAsync(
            id,
            new UpdateBookingRequest
            {
                BookId = booking.BookId,
                BookCopyId = booking.BookCopyId,
                BorrowerName = booking.BorrowerName,
                BorrowerEmail = booking.BorrowerEmail,
                Status = BookingStatus.Cancelled,
                DueDate = booking.DueDate,
                Notes = booking.Notes,
            },
            cancellationToken);
    }

    public async Task<BookingDto> CheckoutAsync(
        Guid id,
        Guid? bookCopyId = null,
        CancellationToken cancellationToken = default)
    {
        var booking = await GetRequiredAsync(id, tracked: true, cancellationToken);
        if (booking.Status != BookingStatus.Reserved)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Status"] = ["Vydanie je možné len z rezervácie."]
            });
        }

        var updated = await UpdateAsync(
            id,
            new UpdateBookingRequest
            {
                BookId = booking.BookId,
                BookCopyId = bookCopyId ?? booking.BookCopyId,
                BorrowerName = booking.BorrowerName,
                BorrowerEmail = booking.BorrowerEmail,
                Status = BookingStatus.Active,
                DueDate = booking.DueDate,
                Notes = booking.Notes,
            },
            cancellationToken);

        await NotifyLoanAsync(
            updated,
            borrowed: true,
            cancellationToken);
        await readerNotifications.AddAsync(
            updated.BorrowerEmail,
            "checkout",
            "Kniha je vydaná",
            $"Výpožička „{updated.BookTitle}“ je aktívna do {updated.DueDate:d. M. yyyy}.",
            updated.Id,
            updated.BookId,
            cancellationToken);
        return updated;
    }

    public async Task<BookingDto> ReturnAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var booking = await GetRequiredAsync(id, tracked: true, cancellationToken);
        if (booking.Status is not (BookingStatus.Active or BookingStatus.Overdue))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Status"] = ["Vrátiť môžeš len aktívnu alebo oneskorenú výpožičku."]
            });
        }

        var updated = await UpdateAsync(
            id,
            new UpdateBookingRequest
            {
                BookId = booking.BookId,
                BookCopyId = booking.BookCopyId,
                BorrowerName = booking.BorrowerName,
                BorrowerEmail = booking.BorrowerEmail,
                Status = BookingStatus.Returned,
                DueDate = booking.DueDate,
                Notes = booking.Notes,
            },
            cancellationToken);

        var tracked = await GetRequiredAsync(id, tracked: true, cancellationToken);
        await fines.AccrueOnReturnAsync(tracked, cancellationToken);
        unitOfWork.Bookings.Update(tracked);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        updated = Map(tracked);
        await enricher.EnrichAsync(updated, cancellationToken);

        await NotifyLoanAsync(
            updated,
            borrowed: false,
            cancellationToken);
        await readerNotifications.AddAsync(
            updated.BorrowerEmail,
            "return",
            "Kniha je vrátená",
            $"Výpožička „{updated.BookTitle}“ je uzavretá.",
            updated.Id,
            updated.BookId,
            cancellationToken);
        return updated;
    }

    private async Task NotifyLoanAsync(
        BookingDto booking,
        bool borrowed,
        CancellationToken cancellationToken)
    {
        var snap = await bookCatalog.GetBookAsync(booking.BookId, cancellationToken);
        var message = new LoanNotificationMessage(
            booking.Id,
            booking.BookId,
            booking.BorrowerEmail,
            booking.BorrowerName,
            booking.DueDate,
            BookTitle: string.IsNullOrWhiteSpace(booking.BookTitle)
                ? snap?.Title
                : booking.BookTitle,
            BorrowedAt: booking.BorrowedAt,
            ReturnedAt: booking.ReturnedAt);

        if (borrowed)
        {
            await notifications.SendLoanBorrowedAsync(message, cancellationToken);
        }
        else
        {
            await notifications.SendLoanReturnedAsync(message, cancellationToken);
        }
    }

    public async Task<BookingDto> RenewAsync(
        Guid id,
        int? extraDays = null,
        CancellationToken cancellationToken = default)
    {
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var booking = await GetRequiredAsync(id, tracked: true, cancellationToken);

        if (booking.Status is not (BookingStatus.Active or BookingStatus.Overdue))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Status"] = ["Predĺžiť môžeš len aktívnu alebo oneskorenú výpožičku."]
            });
        }

        if (booking.RenewalCount >= policy.MaxRenewals)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["RenewalCount"] = [$"Dosiahnutý limit predĺžení ({policy.MaxRenewals})."]
            });
        }

        var maxDays = Math.Max(1, policy.RenewExtraDays);
        var days = extraDays is > 0 ? Math.Min(extraDays.Value, maxDays) : maxDays;
        var nextDue = await schoolCalendar.AdjustDueDateAsync(booking.DueDate.AddDays(days), cancellationToken);
        if (nextDue <= booking.DueDate)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["DueDate"] = ["Termín sa nedá predĺžiť (koniec školského roka / freeze)."]
            });
        }

        booking.DueDate = nextDue;
        booking.RenewalCount += 1;
        booking.Status = BookingStatus.Active;
        booking.UpdatedAt = DateTimeOffset.UtcNow;
        unitOfWork.Bookings.Update(booking);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        await eventPublisher.PublishAsync(
            new BookingUpdatedEvent(
                booking.Id,
                booking.BookId,
                booking.BookCopyId,
                booking.BorrowerName,
                booking.BorrowerEmail,
                booking.Status.ToString(),
                booking.DueDate),
            cancellationToken);

        var dto = Map(booking);
        await enricher.EnrichAsync(dto, cancellationToken);
        await cache.SetAsync(CacheKeys.Booking(booking.Id), dto, TimeSpan.FromMinutes(10), cancellationToken);
        logger.LogInformation(
            "Renewed booking {BookingId} → due {DueDate:o} (#{RenewalCount})",
            booking.Id,
            booking.DueDate,
            booking.RenewalCount);
        return dto;
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var booking = await GetRequiredAsync(id, tracked: true, cancellationToken);
        var bookId = booking.BookId;
        var bookCopyId = booking.BookCopyId;
        unitOfWork.Bookings.Remove(booking);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        await eventPublisher.PublishAsync(
            new BookingDeletedEvent(id, bookId, bookCopyId),
            cancellationToken);
        await cache.RemoveAsync(CacheKeys.Booking(id), cancellationToken);
        await lifecycle.TryPromoteWaitlistAsync(bookId, cancellationToken);
        logger.LogInformation("Deleted booking {BookingId} for book {BookId}", id, bookId);
    }

    private async Task<Booking> GetRequiredAsync(Guid id, bool tracked, CancellationToken cancellationToken)
    {
        var booking = tracked
            ? await unitOfWork.Bookings.GetTrackedByIdAsync(id, cancellationToken)
            : await unitOfWork.Bookings.GetByIdAsync(id, cancellationToken);

        if (booking is null)
        {
            logger.LogWarning("Booking {BookingId} was not found", id);
            throw new NotFoundException($"Booking '{id}' was not found.");
        }

        return booking;
    }

    private async Task EnsureCopyAvailableAsync(
        Guid? bookCopyId,
        Guid? excludeBookingId,
        CancellationToken cancellationToken,
        Guid? expectedBookId = null)
    {
        if (!bookCopyId.HasValue)
        {
            return;
        }

        if (await unitOfWork.Bookings.HasActiveBookingForCopyAsync(bookCopyId.Value, excludeBookingId, cancellationToken))
        {
            throw CopyAlreadyTaken();
        }

        var lendability = await bookCatalog.GetCopyLendabilityAsync(bookCopyId.Value, cancellationToken);
        if (lendability is null)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["BookCopyId"] =
                [
                    "Exemplár sa nepodarilo overiť v katalógu (neexistuje alebo BookService je nedostupný)."
                ]
            });
        }

        if (expectedBookId.HasValue
            && lendability.BookId != Guid.Empty
            && lendability.BookId != expectedBookId.Value)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["BookCopyId"] = ["Exemplár nepatrí k zvolenému titulu."]
            });
        }

        if (!lendability.IsLendable)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["BookCopyId"] =
                [
                    $"Exemplár nie je požičateľný (stav: {lendability.Status})."
                ]
            });
        }
    }

    private async Task SaveBookingOrConflictAsync(CancellationToken cancellationToken)
    {
        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (IsActiveCopyUniqueViolation(ex))
        {
            throw CopyAlreadyTaken();
        }
    }

    private static AppValidationException CopyAlreadyTaken() =>
        new(new Dictionary<string, string[]>
        {
            ["BookCopyId"] = ["This book copy already has an active reservation or loan."]
        });

    private static bool IsActiveCopyUniqueViolation(DbUpdateException ex)
    {
        for (var inner = ex.InnerException; inner is not null; inner = inner.InnerException)
        {
            if (inner is SqliteException sqlite
                && sqlite.SqliteErrorCode == 19
                && sqlite.Message.Contains("IX_Bookings_BookCopyId_Active", StringComparison.Ordinal))
            {
                return true;
            }

            if (inner.Message.Contains("IX_Bookings_BookCopyId_Active", StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
        }

        return false;
    }

    private async Task EnsureBookCanAcceptReservationAsync(
        Guid bookId,
        string borrowerEmail,
        Guid? excludeBookingId,
        CancellationToken cancellationToken)
    {
        if (await unitOfWork.Bookings.HasActiveBookingForBorrowerOnBookAsync(
                bookId,
                borrowerEmail,
                excludeBookingId,
                cancellationToken))
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["BookId"] =
                [
                    "Na túto knihu už máš otvorenú rezerváciu alebo výpožičku."
                ]
            });
        }

        var snapshot = await bookCatalog.GetBookAsync(bookId, cancellationToken);
        var activeCount = await unitOfWork.Bookings.CountActiveBookingsForBookAsync(
            bookId,
            excludeBookingId,
            cancellationToken);
        var capacity = ResolveLoanCapacity(snapshot, activeCount);

        if (activeCount >= capacity)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["BookId"] =
                [
                    "Všetky exempláre tohto titulu sú už rezervované alebo vypožičané. Môžeš sa zaradiť do čakacieho zoznamu."
                ]
            });
        }
    }

    /// <summary>
    /// Physical ceiling is TotalCopies; Lost/Maintenance shrink effective capacity via AvailableCopies.
    /// </summary>
    internal static int ResolveLoanCapacity(BookAvailabilitySnapshot? snapshot, int activeCount)
    {
        if (snapshot is null)
        {
            // Catalog unreachable — keep a conservative single-slot soft fallback.
            return 1;
        }

        var physical = Math.Max(snapshot.TotalCopies, 0);
        var effective = Math.Min(physical, Math.Max(0, snapshot.AvailableCopies) + Math.Max(0, activeCount));
        return effective;
    }

    private async Task EnsureReaderUnderLoanLimitAsync(
        string borrowerEmail,
        Guid? excludeBookingId,
        CancellationToken cancellationToken)
    {
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        var max = policy.MaxActiveLoansPerReader;
        if (max <= 0) return;

        var open = await unitOfWork.Bookings.CountOpenBookingsForBorrowerAsync(
            borrowerEmail,
            excludeBookingId,
            cancellationToken);
        if (open >= max)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["BorrowerEmail"] =
                [
                    $"Dosiahnutý limit otvorených výpožičiek ({max}). Vráť niektorú knihu alebo zruš rezerváciu."
                ]
            });
        }
    }

    private async Task EnsureNotFrozenAsync(CancellationToken cancellationToken)
    {
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        if (policy.FreezeNewLoans)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Status"] = ["Nové rezervácie sú dočasne pozastavené (koniec školského obdobia)."]
            });
        }
    }

    private async Task EnsureNoUnpaidFinesAsync(string email, CancellationToken cancellationToken)
    {
        var policy = await loanPolicy.GetEffectiveAsync(cancellationToken);
        if (!policy.BlockLoansWhenFinesUnpaid)
        {
            return;
        }

        var unpaid = await fines.UnpaidTotalAsync(email, cancellationToken);
        if (unpaid > 0)
        {
            throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Fine"] = [$"Najprv treba vyrovnať pokutu {unpaid:0.00} €."]
            });
        }
    }

    private static void ApplyStatusTimestamps(
        Booking booking,
        BookingStatus previous,
        BookingStatus next,
        DateTimeOffset now)
    {
        if ((next is BookingStatus.Active or BookingStatus.Overdue) && booking.BorrowedAt is null)
        {
            booking.BorrowedAt = now;
        }

        if (next == BookingStatus.Returned)
        {
            booking.ReturnedAt ??= now;
        }
        else if (previous == BookingStatus.Returned)
        {
            booking.ReturnedAt = null;
        }
    }

    private static string NormalizeEmail(string email)
        => StringNormalize.Email(email);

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
        RenewalCount = booking.RenewalCount,
        FineAmount = booking.FineAmount,
        FinePaidAt = booking.FinePaidAt,
        FineWaivedAt = booking.FineWaivedAt,
        FineNote = booking.FineNote,
        CreatedAt = booking.CreatedAt,
        UpdatedAt = booking.UpdatedAt
    };

    private static void EnsureValid(FluentValidation.Results.ValidationResult validation)
    {
        if (!validation.IsValid)
        {
            throw new AppValidationException(validation.ToDictionary());
        }
    }
}
