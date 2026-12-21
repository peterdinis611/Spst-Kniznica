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
}
