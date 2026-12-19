namespace BookingService.DTOs;

public sealed class BookingReportSummaryDto
{
    public DateTimeOffset From { get; init; }
    public DateTimeOffset To { get; init; }
    public int Total { get; init; }
    public int Reserved { get; init; }
    public int Active { get; init; }
    public int Overdue { get; init; }
    public int Returned { get; init; }
    public int Cancelled { get; init; }
    public IReadOnlyList<BookLoanCountDto> TopBooks { get; init; } = [];
}

public sealed class BookLoanCountDto
{
    public Guid BookId { get; init; }
    public string Title { get; init; } = string.Empty;
    public int Count { get; init; }
}

public sealed class BookingMonthlyReportDto
{
    public int Year { get; init; }
    public IReadOnlyList<BookingMonthBucketDto> Months { get; init; } = [];
}

public sealed class BookingMonthBucketDto
{
    public int Month { get; init; }
    public int Loans { get; init; }
    public int Returns { get; init; }
    public int OverdueOpened { get; init; }
}

public sealed class BookingHistoryDto
{
    public string? BorrowerEmail { get; init; }
    public string? ClassName { get; init; }
    public int Total { get; init; }
    public int Open { get; init; }
    public int Overdue { get; init; }
    public IReadOnlyList<BookingDto> Items { get; init; } = [];
}
