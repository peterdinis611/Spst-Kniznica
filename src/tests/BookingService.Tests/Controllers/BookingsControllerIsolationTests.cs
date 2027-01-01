using System.Security.Claims;
using BookingService.Controllers;
using BookingService.DTOs;
using BookingService.Interfaces;
using BookingService.Models;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using NSubstitute;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Integrations;
using SpstKniznica.Common.Pagination;

namespace BookingService.Tests.Controllers;

public class BookingsControllerIsolationTests
{
    private readonly IBookingService _bookings = Substitute.For<IBookingService>();
    private readonly IRoleDirectory _roles = Substitute.For<IRoleDirectory>();
    private readonly IAuditLogger _audit = Substitute.For<IAuditLogger>();

    private BookingsController CreateSut(ClaimsPrincipal user)
    {
        var turnstile = new TurnstileVerifier(
            new HttpClient(),
            Microsoft.Extensions.Options.Options.Create(new TurnstileOptions { Enabled = false }),
            NullLogger<TurnstileVerifier>.Instance);
        return new BookingsController(
            _bookings,
            _roles,
            _audit,
            turnstile,
            NullLogger<BookingsController>.Instance)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = user },
            },
        };
    }

    private static ClaimsPrincipal Reader(string email)
    {
        return new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim(ClaimTypes.Email, email),
            new Claim("preferred_username", email),
            new Claim(ClaimTypes.Name, "Peter Čitateľ"),
        ],
        authenticationType: "test"));
    }

    private static BookingDto ForeignBooking() => new()
    {
        Id = Guid.NewGuid(),
        BookId = Guid.NewGuid(),
        BorrowerName = "Eva",
        BorrowerEmail = "eva@spst.sk",
        Status = BookingStatus.Reserved,
        DueDate = DateTimeOffset.UtcNow.AddDays(7),
    };

    [Fact]
    public async Task GetById_returns_NotFound_for_foreign_reader_booking()
    {
        var booking = ForeignBooking();
        _bookings.GetByIdAsync(booking.Id, Arg.Any<CancellationToken>()).Returns(booking);
        var sut = CreateSut(Reader("peter@spst.sk"));

        var result = await sut.GetById(booking.Id, CancellationToken.None);

        result.Result.Should().BeOfType<NotFoundResult>();
    }

    [Fact]
    public async Task GetById_returns_booking_for_owner()
    {
        var booking = ForeignBooking();
        _bookings.GetByIdAsync(booking.Id, Arg.Any<CancellationToken>()).Returns(booking);
        var sut = CreateSut(Reader(booking.BorrowerEmail));

        var result = await sut.GetById(booking.Id, CancellationToken.None);

        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        ok.Value.Should().Be(booking);
    }

    [Fact]
    public async Task Search_forces_borrower_email_from_token_for_readers()
    {
        BookingQueryFilter? captured = null;
        _bookings
            .SearchAsync(Arg.Do<BookingQueryFilter>(f => captured = f), Arg.Any<CancellationToken>())
            .Returns(new PagedResult<BookingDto>
            {
                Items = [],
                Page = 1,
                PageSize = 20,
                TotalCount = 0,
            });

        var sut = CreateSut(Reader("peter@spst.sk"));
        var filter = new BookingQueryFilter
        {
            Page = 1,
            PageSize = 20,
            BorrowerEmail = "eva@spst.sk",
        };

        await sut.Get(filter, ids: null, CancellationToken.None);

        captured.Should().NotBeNull();
        captured!.BorrowerEmail.Should().Be("peter@spst.sk");
    }

    [Fact]
    public async Task Search_by_ids_strips_foreign_rows_for_readers()
    {
        var own = ForeignBooking();
        own.BorrowerEmail = "peter@spst.sk";
        var foreign = ForeignBooking();

        _bookings
            .GetByIdsAsync(Arg.Any<IReadOnlyList<Guid>>(), Arg.Any<CancellationToken>())
            .Returns([own, foreign]);

        var sut = CreateSut(Reader("peter@spst.sk"));
        var result = await sut.Get(
            new BookingQueryFilter { Page = 1, PageSize = 20 },
            ids: [own.Id, foreign.Id],
            CancellationToken.None);

        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        var page = ok.Value.Should().BeOfType<PagedResult<BookingDto>>().Subject;
        page.Items.Should().ContainSingle();
        page.Items[0].BorrowerEmail.Should().Be("peter@spst.sk");
    }

    [Fact]
    public async Task Create_overwrites_borrower_identity_from_token()
    {
        CreateBookingRequest? captured = null;
        var created = ForeignBooking();
        created.BorrowerEmail = "peter@spst.sk";
        _bookings
            .CreateAsync(Arg.Do<CreateBookingRequest>(r => captured = r), Arg.Any<CancellationToken>())
            .Returns(created);

        var sut = CreateSut(Reader("peter@spst.sk"));
        var body = new CreateBookingRequest
        {
            BookId = Guid.NewGuid(),
            BorrowerName = "Útočník",
            BorrowerEmail = "eva@spst.sk",
            Notes = "test",
        };

        await sut.Create(body, CancellationToken.None);

        captured.Should().NotBeNull();
        captured!.BorrowerEmail.Should().Be("peter@spst.sk");
        captured.BorrowerName.Should().Be("Peter Čitateľ");
    }
}