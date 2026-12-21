using BookingService.Models;

namespace BookingService.DTOs;

public sealed class ReaderCalendarDto
{
    public int OpenCount { get; init; }
    public int BorrowedCount { get; init; }
    public int ReservedCount { get; init; }
    public int OverdueCount { get; init; }
    public IReadOnlyList<ReaderCalendarItemDto> Items { get; init; } = [];
}

public sealed class ReaderCalendarItemDto
{
    public Guid Id { get; init; }
    public Guid BookId { get; init; }
    public string BookTitle { get; set; } = string.Empty;
    public string BookAuthor { get; set; } = string.Empty;
    public BookingStatus Status { get; set; }
    public DateTimeOffset DueDate { get; init; }
    public DateTimeOffset ReservedAt { get; init; }
    public DateTimeOffset? BorrowedAt { get; init; }
    public DateTimeOffset? PickupBy { get; init; }
    public int RenewalCount { get; init; }
    public bool CanRenew { get; init; }
}

public sealed class ReaderPrivacyExportDto
{
    public string Email { get; init; } = string.Empty;
    public DateTimeOffset ExportedAt { get; init; }
    public IReadOnlyList<BookingDto> Bookings { get; init; } = [];
    public IReadOnlyList<WaitlistEntryDto> Waitlist { get; init; } = [];
    public IReadOnlyList<FavoriteBookDto> Favorites { get; init; } = [];
    public IReadOnlyList<FineDto> Fines { get; init; } = [];
    public IReadOnlyList<ReaderNotificationExportDto> Notifications { get; init; } = [];
}

public sealed class ReaderNotificationExportDto
{
    public Guid Id { get; init; }
    public string Kind { get; init; } = string.Empty;
    public string Title { get; init; } = string.Empty;
    public string Body { get; init; } = string.Empty;
    public DateTimeOffset CreatedAt { get; init; }
}

public sealed class ReaderPrivacyEraseResultDto
{
    public int CancelledReservations { get; init; }
    public int AnonymizedBookings { get; init; }
    public int RemovedWaitlist { get; init; }
    public int RemovedFavorites { get; init; }
    public int RemovedNotifications { get; init; }
}
