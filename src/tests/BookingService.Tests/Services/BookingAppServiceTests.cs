using BookingService.Clients;
using BookingService.Data;
using BookingService.DTOs;
using BookingService.Exceptions;
using BookingService.Interfaces;
using BookingService.Models;
using BookingService.Options;
using BookingService.Services;
using BookingService.Tests.Infrastructure;
using BookingService.Validators;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using SpstKniznica.Caching;
using SpstKniznica.Common.Integrations;
using SpstKniznica.Common.Messaging;
using MsOptions = Microsoft.Extensions.Options.Options;

namespace BookingService.Tests.Services;

public class BookingAppServiceTests : IAsyncLifetime
{
    public Task InitializeAsync() => Task.CompletedTask;

    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly IBookingRepository _bookings = Substitute.For<IBookingRepository>();
    private readonly IBookCatalogLookup _bookCatalog = Substitute.For<IBookCatalogLookup>();
    private readonly RecordingEventPublisher _events = new();
    private readonly BookingDbContext _db;
    private readonly BookingAppService _sut;
    private readonly Microsoft.Extensions.Options.IOptions<LoanPolicyOptions> _policy;

    public BookingAppServiceTests()
    {
        _unitOfWork.Bookings.Returns(_bookings);
        var transaction = Substitute.For<IDbContextTransaction>();
        _unitOfWork.BeginTransactionAsync(Arg.Any<CancellationToken>()).Returns(transaction);
        _bookCatalog.GetBookAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(new BookAvailabilitySnapshot(3, 2, "Test Book", "Test Author"));
        _bookCatalog.GetBooksAsync(Arg.Any<IEnumerable<Guid>>(), Arg.Any<CancellationToken>())
            .Returns(callInfo =>
            {
                var ids = callInfo.ArgAt<IEnumerable<Guid>>(0);
                return (IReadOnlyDictionary<Guid, BookAvailabilitySnapshot>)ids
                    .Distinct()
                    .ToDictionary(id => id, _ => new BookAvailabilitySnapshot(3, 2, "Test Book", "Test Author"));
            });
        // Default: any copy is lendable; BookId is filled by individual tests that assert ownership.
        _bookCatalog.GetCopyLendabilityAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(callInfo =>
            {
                var copyId = callInfo.ArgAt<Guid>(0);
                return new BookCopyLendability(copyId, Guid.Empty, "Available", IsLendable: true);
            });
        _bookings.CountActiveBookingsForBookAsync(
                Arg.Any<Guid>(),
                Arg.Any<Guid?>(),
                Arg.Any<CancellationToken>())
            .Returns(0);
        _bookings.HasActiveBookingForBorrowerOnBookAsync(
                Arg.Any<Guid>(),
                Arg.Any<string>(),
                Arg.Any<Guid?>(),
                Arg.Any<CancellationToken>())
            .Returns(false);

        _policy = MsOptions.Create(new LoanPolicyOptions
        {
            SkipNonSchoolDays = false,
            MaxActiveLoansPerReader = 5,
            MaxRenewals = 1,
            RenewExtraDays = 14,
            DefaultLoanDays = 14,
        });

        var dbOptions = new DbContextOptionsBuilder<BookingDbContext>()
            .UseSqlite("DataSource=:memory:")
            .Options;
        _db = new BookingDbContext(dbOptions);
        _db.Database.OpenConnection();
        _db.Database.EnsureCreated();

        var nager = new NagerDateClient(
            new HttpClient(new EmptyJsonHandler()),
            new MemoryCache(new MemoryCacheOptions()),
            NullLogger<NagerDateClient>.Instance);
        var loanPolicy = new LoanPolicyProvider(_db, _policy);
        var calendar = new SchoolCalendarService(nager, loanPolicy);
        var waitlist = new WaitlistService(_db, NullLogger<WaitlistService>.Instance);
        var enricher = new BookingDtoEnricher(_bookCatalog);
        var notices = new ReaderNotificationService(_db);
        var fines = new FineService(_db, loanPolicy, enricher, notices);
        var lifecycle = new LoanLifecycleService(
            _unitOfWork,
            new NullAppCache(),
            _events,
            new RecordingLoanNotificationSender(),
            loanPolicy,
            waitlist,
            _bookCatalog,
            enricher,
            calendar,
            notices,
            Microsoft.Extensions.Options.Options.Create(new BookingService.Options.StaffDigestOptions()),
            NullLogger<LoanLifecycleService>.Instance);

        _sut = new BookingAppService(
            _unitOfWork,
            _bookCatalog,
            enricher,
            new NullAppCache(),
            _events,
            new CreateBookingRequestValidator(),
            new UpdateBookingRequestValidator(),
            loanPolicy,
            lifecycle,
            calendar,
            new RecordingLoanNotificationSender(),
            fines,
            notices,
            NullLogger<BookingAppService>.Instance);
    }

    public async Task DisposeAsync()
    {
        await _db.DisposeAsync();
    }

    [Fact]
    public async Task CreateAsync_normalizes_email_and_publishes_event()
    {
        Booking? saved = null;
        _bookings.AddAsync(Arg.Do<Booking>(b => saved = b), Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);

        var result = await _sut.CreateAsync(new CreateBookingRequest
        {
            BookId = Guid.Parse("11111111-1111-1111-1111-111111111111"),
            BorrowerName = "  Eva Nováková  ",
            BorrowerEmail = "  Eva@SPST.sk  ",
            Status = BookingStatus.Reserved,
            DueDate = DateTimeOffset.Parse("2026-12-01T15:00:00Z"),
            Notes = "  "
        });

        saved.Should().NotBeNull();
        saved!.BorrowerName.Should().Be("Eva Nováková");
        saved.BorrowerEmail.Should().Be("eva@spst.sk");
        saved.Notes.Should().BeNull();
        saved.Status.Should().Be(BookingStatus.Reserved);
        saved.BookCopyId.Should().BeNull();
        saved.BorrowedAt.Should().BeNull();
        saved.ReturnedAt.Should().BeNull();
        saved.DueDate.Should().BeAfter(DateTimeOffset.UtcNow.AddDays(12));
        saved.DueDate.Should().BeBefore(DateTimeOffset.UtcNow.AddDays(16));
        result.BorrowerEmail.Should().Be("eva@spst.sk");

        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        _events.Events.Should().ContainSingle(e => e is BookingCreatedEvent);
    }

    [Fact]
    public async Task CreateAsync_forces_reserved_and_ignores_client_status_copy_and_due_date()
    {
        Booking? saved = null;
        _bookings.AddAsync(Arg.Do<Booking>(b => saved = b), Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);

        await _sut.CreateAsync(new CreateBookingRequest
        {
            BookId = Guid.NewGuid(),
            BookCopyId = Guid.NewGuid(),
            BorrowerName = "Peter",
            BorrowerEmail = "peter@spst.sk",
            Status = BookingStatus.Active,
            DueDate = DateTimeOffset.UtcNow.AddDays(90)
        });

        saved!.Status.Should().Be(BookingStatus.Reserved);
        saved.BookCopyId.Should().BeNull();
        saved.BorrowedAt.Should().BeNull();
        saved.ReturnedAt.Should().BeNull();
        saved.DueDate.Should().BeBefore(DateTimeOffset.UtcNow.AddDays(16));
    }

    [Fact]
    public async Task CreateAsync_rejects_when_all_copies_are_taken()
    {
        var bookId = Guid.NewGuid();
        _bookings.CountActiveBookingsForBookAsync(bookId, null, Arg.Any<CancellationToken>())
            .Returns(3);
        _bookCatalog.GetBookAsync(bookId, Arg.Any<CancellationToken>())
            .Returns(new BookAvailabilitySnapshot(3, 0));

        var act = async () => await _sut.CreateAsync(new CreateBookingRequest
        {
            BookId = bookId,
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            DueDate = DateTimeOffset.UtcNow.AddDays(7)
        });

        await act.Should().ThrowAsync<AppValidationException>()
            .Where(ex => ex.Errors.ContainsKey("BookId"));
    }

    [Fact]
    public async Task CreateAsync_rejects_duplicate_open_booking_for_same_borrower()
    {
        var bookId = Guid.NewGuid();
        _bookings.HasActiveBookingForBorrowerOnBookAsync(
                bookId,
                "eva@spst.sk",
                null,
                Arg.Any<CancellationToken>())
            .Returns(true);

        var act = async () => await _sut.CreateAsync(new CreateBookingRequest
        {
            BookId = bookId,
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            DueDate = DateTimeOffset.UtcNow.AddDays(7)
        });

        await act.Should().ThrowAsync<AppValidationException>()
            .Where(ex => ex.Errors.ContainsKey("BookId"));
    }

    [Fact]
    public async Task CreateAsync_ignores_client_book_copy_id()
    {
        Booking? saved = null;
        _bookings.AddAsync(Arg.Do<Booking>(b => saved = b), Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);
        var copyId = Guid.NewGuid();
        _bookings.HasActiveBookingForCopyAsync(copyId, null, Arg.Any<CancellationToken>())
            .Returns(true);

        await _sut.CreateAsync(new CreateBookingRequest
        {
            BookId = Guid.NewGuid(),
            BookCopyId = copyId,
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            DueDate = DateTimeOffset.UtcNow.AddDays(7)
        });

        saved!.BookCopyId.Should().BeNull();
        saved.Status.Should().Be(BookingStatus.Reserved);
    }

    [Fact]
    public void ResolveLoanCapacity_shrinks_when_copies_are_lost()
    {
        // 3 physical, 0 available, 0 active → no new loans
        BookingAppService.ResolveLoanCapacity(
            new BookAvailabilitySnapshot(3, 0),
            activeCount: 0).Should().Be(0);

        // 3 physical, 1 available, 2 active → room for the already-active + leftover available
        BookingAppService.ResolveLoanCapacity(
            new BookAvailabilitySnapshot(3, 1),
            activeCount: 2).Should().Be(3);
    }

    [Fact]
    public async Task CreateAsync_rejects_when_new_loans_are_frozen()
    {
        _policy.Value.FreezeNewLoans = true;

        var act = async () => await _sut.CreateAsync(new CreateBookingRequest
        {
            BookId = Guid.NewGuid(),
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            DueDate = DateTimeOffset.UtcNow.AddDays(7)
        });

        await act.Should().ThrowAsync<AppValidationException>()
            .Where(ex => ex.Errors.ContainsKey("Status"));
    }

    [Fact]
    public async Task UpdateAsync_sets_returned_at_when_closing_loan()
    {
        var id = Guid.NewGuid();
        var booking = new Booking
        {
            Id = id,
            BookId = Guid.NewGuid(),
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Active,
            ReservedAt = DateTimeOffset.UtcNow.AddDays(-2),
            BorrowedAt = DateTimeOffset.UtcNow.AddDays(-2),
            DueDate = DateTimeOffset.UtcNow.AddDays(5),
            CreatedAt = DateTimeOffset.UtcNow.AddDays(-2),
            UpdatedAt = DateTimeOffset.UtcNow.AddDays(-2)
        };

        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(booking);

        var result = await _sut.UpdateAsync(id, new UpdateBookingRequest
        {
            BookId = booking.BookId,
            BorrowerName = booking.BorrowerName,
            BorrowerEmail = booking.BorrowerEmail,
            Status = BookingStatus.Returned,
            DueDate = booking.DueDate
        });

        booking.Status.Should().Be(BookingStatus.Returned);
        booking.ReturnedAt.Should().NotBeNull();
        booking.BorrowedAt.Should().NotBeNull();
        result.Status.Should().Be(BookingStatus.Returned);
        _events.Events.Should().ContainSingle(e => e is BookingUpdatedEvent);
    }

    [Fact]
    public async Task UpdateAsync_clears_returned_at_when_reopening()
    {
        var id = Guid.NewGuid();
        var booking = new Booking
        {
            Id = id,
            BookId = Guid.NewGuid(),
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Returned,
            ReservedAt = DateTimeOffset.UtcNow.AddDays(-10),
            BorrowedAt = DateTimeOffset.UtcNow.AddDays(-9),
            ReturnedAt = DateTimeOffset.UtcNow.AddDays(-1),
            DueDate = DateTimeOffset.UtcNow.AddDays(-1),
            CreatedAt = DateTimeOffset.UtcNow.AddDays(-10),
            UpdatedAt = DateTimeOffset.UtcNow.AddDays(-1)
        };

        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(booking);

        await _sut.UpdateAsync(id, new UpdateBookingRequest
        {
            BookId = booking.BookId,
            BorrowerName = booking.BorrowerName,
            BorrowerEmail = booking.BorrowerEmail,
            Status = BookingStatus.Active,
            DueDate = DateTimeOffset.UtcNow.AddDays(7)
        });

        booking.Status.Should().Be(BookingStatus.Active);
        booking.ReturnedAt.Should().BeNull();
        booking.BorrowedAt.Should().NotBeNull();
    }

    [Fact]
    public async Task UpdateAsync_throws_not_found()
    {
        var id = Guid.NewGuid();
        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns((Booking?)null);

        var act = async () => await _sut.UpdateAsync(id, new UpdateBookingRequest
        {
            BookId = Guid.NewGuid(),
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Reserved,
            DueDate = DateTimeOffset.UtcNow.AddDays(7)
        });

        await act.Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task RenewAsync_extends_due_date_and_increments_renewal_count()
    {
        var id = Guid.NewGuid();
        var due = DateTimeOffset.UtcNow.AddDays(4);
        var booking = new Booking
        {
            Id = id,
            BookId = Guid.NewGuid(),
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Active,
            ReservedAt = DateTimeOffset.UtcNow.AddDays(-5),
            BorrowedAt = DateTimeOffset.UtcNow.AddDays(-5),
            DueDate = due,
            RenewalCount = 0,
            CreatedAt = DateTimeOffset.UtcNow.AddDays(-5),
            UpdatedAt = DateTimeOffset.UtcNow.AddDays(-5),
        };

        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(booking);

        var result = await _sut.RenewAsync(id);

        result.RenewalCount.Should().Be(1);
        result.DueDate.Should().BeAfter(due);
        booking.RenewalCount.Should().Be(1);
        booking.Status.Should().Be(BookingStatus.Active);
        _events.Events.Should().ContainSingle(e => e is BookingUpdatedEvent);
    }

    [Fact]
    public async Task RenewAsync_caps_extra_days_to_policy()
    {
        var id = Guid.NewGuid();
        var due = DateTimeOffset.UtcNow.AddDays(4);
        var booking = new Booking
        {
            Id = id,
            BookId = Guid.NewGuid(),
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Active,
            ReservedAt = DateTimeOffset.UtcNow.AddDays(-5),
            BorrowedAt = DateTimeOffset.UtcNow.AddDays(-5),
            DueDate = due,
            RenewalCount = 0,
            CreatedAt = DateTimeOffset.UtcNow.AddDays(-5),
            UpdatedAt = DateTimeOffset.UtcNow.AddDays(-5),
        };

        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(booking);

        var result = await _sut.RenewAsync(id, extraDays: 90);

        result.DueDate.Should().Be(due.AddDays(14));
        result.DueDate.Should().BeBefore(due.AddDays(30));
    }

    [Fact]
    public async Task RenewAsync_rejects_when_max_renewals_reached()
    {
        var id = Guid.NewGuid();
        var booking = new Booking
        {
            Id = id,
            BookId = Guid.NewGuid(),
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Active,
            ReservedAt = DateTimeOffset.UtcNow.AddDays(-5),
            BorrowedAt = DateTimeOffset.UtcNow.AddDays(-5),
            DueDate = DateTimeOffset.UtcNow.AddDays(2),
            RenewalCount = 1,
            CreatedAt = DateTimeOffset.UtcNow.AddDays(-5),
            UpdatedAt = DateTimeOffset.UtcNow.AddDays(-5),
        };

        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(booking);

        var act = async () => await _sut.RenewAsync(id);

        await act.Should().ThrowAsync<AppValidationException>()
            .Where(ex => ex.Errors.ContainsKey("RenewalCount"));
    }

    [Fact]
    public async Task UpdateAsync_rejects_activating_copy_when_another_loan_uses_it()
    {
        var id = Guid.NewGuid();
        var copyId = Guid.NewGuid();
        var booking = new Booking
        {
            Id = id,
            BookId = Guid.NewGuid(),
            BookCopyId = copyId,
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Reserved,
            ReservedAt = DateTimeOffset.UtcNow,
            DueDate = DateTimeOffset.UtcNow.AddDays(7),
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(booking);
        _bookings.HasActiveBookingForCopyAsync(copyId, id, Arg.Any<CancellationToken>())
            .Returns(true);

        var act = async () => await _sut.UpdateAsync(id, new UpdateBookingRequest
        {
            BookId = booking.BookId,
            BookCopyId = copyId,
            BorrowerName = booking.BorrowerName,
            BorrowerEmail = booking.BorrowerEmail,
            Status = BookingStatus.Active,
            DueDate = booking.DueDate,
        });

        await act.Should().ThrowAsync<AppValidationException>()
            .Where(ex => ex.Errors.ContainsKey("BookCopyId"));
    }

    [Fact]
    public async Task UpdateAsync_to_returned_promotes_waitlist_when_slot_available()
    {
        var bookId = Guid.NewGuid();
        var id = Guid.NewGuid();
        var booking = new Booking
        {
            Id = id,
            BookId = bookId,
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Active,
            ReservedAt = DateTimeOffset.UtcNow.AddDays(-3),
            BorrowedAt = DateTimeOffset.UtcNow.AddDays(-3),
            DueDate = DateTimeOffset.UtcNow.AddDays(2),
            CreatedAt = DateTimeOffset.UtcNow.AddDays(-3),
            UpdatedAt = DateTimeOffset.UtcNow.AddDays(-3),
        };

        _db.Waitlist.Add(new WaitlistEntry
        {
            Id = Guid.NewGuid(),
            BookId = bookId,
            BorrowerName = "Peter",
            BorrowerEmail = "peter@spst.sk",
            CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-10),
        });
        await _db.SaveChangesAsync();

        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(booking);
        _bookCatalog.GetBookAsync(bookId, Arg.Any<CancellationToken>())
            .Returns(new BookAvailabilitySnapshot(2, 1));
        _bookings.CountActiveBookingsForBookAsync(
                bookId,
                Arg.Any<Guid?>(),
                Arg.Any<CancellationToken>())
            .Returns(0);

        Booking? promoted = null;
        _bookings.AddAsync(Arg.Do<Booking>(b => promoted = b), Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);

        await _sut.UpdateAsync(id, new UpdateBookingRequest
        {
            BookId = bookId,
            BorrowerName = booking.BorrowerName,
            BorrowerEmail = booking.BorrowerEmail,
            Status = BookingStatus.Returned,
            DueDate = booking.DueDate,
        });

        booking.Status.Should().Be(BookingStatus.Returned);
        promoted.Should().NotBeNull();
        promoted!.BorrowerEmail.Should().Be("peter@spst.sk");
        promoted.Status.Should().Be(BookingStatus.Reserved);
        (await _db.Waitlist.CountAsync()).Should().Be(0);
        _events.Events.Should().Contain(e => e is BookingCreatedEvent);
    }

    [Fact]
    public async Task DeleteAsync_publishes_deleted_event()
    {
        var id = Guid.NewGuid();
        var bookId = Guid.NewGuid();
        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(new Booking
        {
            Id = id,
            BookId = bookId,
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            DueDate = DateTimeOffset.UtcNow,
            ReservedAt = DateTimeOffset.UtcNow,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        });

        await _sut.DeleteAsync(id);

        _bookings.Received(1).Remove(Arg.Any<Booking>());
        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        _events.Events.Should().ContainSingle(e => e is BookingDeletedEvent);
    }

    [Fact]
    public async Task CheckoutAsync_activates_reserved_booking()
    {
        var id = Guid.NewGuid();
        var copyId = Guid.NewGuid();
        var booking = new Booking
        {
            Id = id,
            BookId = Guid.NewGuid(),
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Reserved,
            ReservedAt = DateTimeOffset.UtcNow,
            DueDate = DateTimeOffset.UtcNow.AddDays(14),
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(booking);
        _bookings.HasActiveBookingForCopyAsync(copyId, id, Arg.Any<CancellationToken>())
            .Returns(false);

        var result = await _sut.CheckoutAsync(id, copyId);

        result.Status.Should().Be(BookingStatus.Active);
        booking.Status.Should().Be(BookingStatus.Active);
        booking.BookCopyId.Should().Be(copyId);
        booking.BorrowedAt.Should().NotBeNull();
    }

    [Fact]
    public async Task CheckoutAsync_rejects_non_reserved()
    {
        var id = Guid.NewGuid();
        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(new Booking
        {
            Id = id,
            BookId = Guid.NewGuid(),
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Active,
            ReservedAt = DateTimeOffset.UtcNow,
            BorrowedAt = DateTimeOffset.UtcNow,
            DueDate = DateTimeOffset.UtcNow.AddDays(7),
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        });

        var act = async () => await _sut.CheckoutAsync(id);

        await act.Should().ThrowAsync<AppValidationException>()
            .Where(ex => ex.Errors.ContainsKey("Status"));
    }

    [Fact]
    public async Task ReturnAsync_closes_active_loan()
    {
        var id = Guid.NewGuid();
        var booking = new Booking
        {
            Id = id,
            BookId = Guid.NewGuid(),
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Active,
            ReservedAt = DateTimeOffset.UtcNow.AddDays(-2),
            BorrowedAt = DateTimeOffset.UtcNow.AddDays(-2),
            DueDate = DateTimeOffset.UtcNow.AddDays(5),
            CreatedAt = DateTimeOffset.UtcNow.AddDays(-2),
            UpdatedAt = DateTimeOffset.UtcNow.AddDays(-2),
        };
        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(booking);

        var result = await _sut.ReturnAsync(id);

        result.Status.Should().Be(BookingStatus.Returned);
        booking.ReturnedAt.Should().NotBeNull();
    }

    [Fact]
    public async Task ReturnAsync_rejects_reserved()
    {
        var id = Guid.NewGuid();
        _bookings.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(new Booking
        {
            Id = id,
            BookId = Guid.NewGuid(),
            BorrowerName = "Eva",
            BorrowerEmail = "eva@spst.sk",
            Status = BookingStatus.Reserved,
            ReservedAt = DateTimeOffset.UtcNow,
            DueDate = DateTimeOffset.UtcNow.AddDays(7),
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        });

        var act = async () => await _sut.ReturnAsync(id);

        await act.Should().ThrowAsync<AppValidationException>()
            .Where(ex => ex.Errors.ContainsKey("Status"));
    }

    private sealed class EmptyJsonHandler : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK)
            {
                Content = new StringContent("[]", System.Text.Encoding.UTF8, "application/json")
            });
    }
}
