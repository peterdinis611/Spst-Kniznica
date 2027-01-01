using BookingService.Models;

namespace BookingService.DTOs;

public sealed class LoanPolicyDto
{
    public int DefaultLoanDays { get; init; }
    public int MaxActiveLoansPerReader { get; init; }
    public int RenewExtraDays { get; init; }
    public int MaxRenewals { get; init; }
    public bool FreezeNewLoans { get; init; }
    public DateTimeOffset? SchoolYearEndUtc { get; init; }
    public int ReminderDaysBeforeDue { get; init; }
    public bool SkipNonSchoolDays { get; init; }
    public string HolidayCountryCode { get; init; } = "SK";
    public decimal FinePerDay { get; init; }
    public decimal MaxFine { get; init; }
    public bool BlockLoansWhenFinesUnpaid { get; init; }
    public int PickupDays { get; init; }
    public string OpeningHours { get; init; } = "Po–Pi 8:00–15:30";
}

public sealed class UpdateLoanPolicyRequest
{
    public int DefaultLoanDays { get; set; }
    public int MaxActiveLoansPerReader { get; set; }
    public int RenewExtraDays { get; set; }
    public int MaxRenewals { get; set; }
    public bool FreezeNewLoans { get; set; }
    public DateTimeOffset? SchoolYearEndUtc { get; set; }
    public int ReminderDaysBeforeDue { get; set; }
    public bool SkipNonSchoolDays { get; set; }
    public decimal FinePerDay { get; set; } = 0.20m;
    public decimal MaxFine { get; set; } = 10.00m;
    public bool BlockLoansWhenFinesUnpaid { get; set; } = true;
    public int PickupDays { get; set; } = 3;
    public string? OpeningHours { get; set; }
}

public sealed class WaitlistEntryDto
{
    public Guid Id { get; init; }
    public Guid BookId { get; init; }
    public string BorrowerName { get; init; } = string.Empty;
    public string BorrowerEmail { get; init; } = string.Empty;
    public DateTimeOffset CreatedAt { get; init; }
    public int Position { get; init; }
    public string? Notes { get; init; }
}

public sealed class JoinWaitlistRequest
{
    public Guid BookId { get; set; }
    public required string BorrowerName { get; set; }
    public required string BorrowerEmail { get; set; }
    public string? Notes { get; set; }

    /// <summary>Cloudflare Turnstile token when <c>Turnstile:Enabled</c> is true.</summary>
    public string? TurnstileToken { get; set; }
}

public sealed class FavoriteBookDto
{
    public Guid Id { get; init; }
    public Guid BookId { get; init; }
    public string ListName { get; init; } = "Obľúbené";
    public DateTimeOffset CreatedAt { get; init; }
}

public sealed class AddFavoriteRequest
{
    public Guid BookId { get; set; }
    public string? ListName { get; set; }
}

public sealed class DeskDailyDto
{
    public string GeneratedAt { get; init; } = string.Empty;
    public int OverdueCount { get; init; }
    public int DueSoonCount { get; init; }
    public int ReservedCount { get; init; }
    public int ActiveCount { get; init; }
    public bool IsNonSchoolDay { get; init; }
    public IReadOnlyList<string> UpcomingHolidays { get; init; } = [];
    public string OpeningHours { get; init; } = string.Empty;
    public int PickupDays { get; init; }
    public IReadOnlyList<BookingDto> Overdue { get; init; } = [];
    public IReadOnlyList<BookingDto> DueSoon { get; init; } = [];
    public IReadOnlyList<BookingDto> PickupReady { get; init; } = [];
}

public sealed class LifecycleBatchResult
{
    public int MarkedOverdue { get; init; }
    public int RemindersQueued { get; init; }
    public int DigestsQueued { get; init; }
    public int ExpiredReservations { get; init; }
    public IReadOnlyList<Guid> OverdueIds { get; init; } = [];
    public IReadOnlyList<Guid> ReminderBookingIds { get; init; } = [];
    public IReadOnlyList<Guid> ExpiredReservationIds { get; init; } = [];
}

public sealed class DeskBulkRequest
{
    public required string Action { get; set; }
    public IReadOnlyList<Guid> Ids { get; set; } = [];
}

public sealed class DeskBulkResult
{
    public int Succeeded { get; init; }
    public int Failed { get; init; }
    public IReadOnlyList<string> Errors { get; init; } = [];
}

public sealed class RenewBookingRequest
{
    public int? ExtraDays { get; set; }
}

public sealed class CheckoutBookingRequest
{
    public Guid? BookCopyId { get; set; }
}

public sealed class PromoteWaitlistResult
{
    public bool Promoted { get; init; }
    public BookingDto? Booking { get; init; }
}
