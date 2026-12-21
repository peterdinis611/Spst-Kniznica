namespace BookingService.DTOs;

public sealed class FineDto
{
    public Guid BookingId { get; init; }
    public Guid BookId { get; init; }
    public string BookTitle { get; init; } = string.Empty;
    public string BorrowerName { get; init; } = string.Empty;
    public string BorrowerEmail { get; init; } = string.Empty;
    public DateTimeOffset DueDate { get; init; }
    public DateTimeOffset? ReturnedAt { get; init; }
    public decimal Amount { get; init; }
    public bool Paid { get; init; }
    public bool Waived { get; init; }
    public string? Note { get; init; }
}

public sealed class FineActionRequest
{
    public string? Note { get; set; }
}

public sealed class ReaderNotificationDto
{
    public Guid Id { get; init; }
    public string Kind { get; init; } = string.Empty;
    public string Title { get; init; } = string.Empty;
    public string Body { get; init; } = string.Empty;
    public Guid? BookingId { get; init; }
    public Guid? BookId { get; init; }
    public DateTimeOffset CreatedAt { get; init; }
    public DateTimeOffset? ReadAt { get; init; }
}

public sealed class ClassReportDto
{
    public string ClassName { get; init; } = string.Empty;
    public int Students { get; init; }
    public int Open { get; init; }
    public int Overdue { get; init; }
    public IReadOnlyList<ClassReportStudentDto> Rows { get; init; } = [];
}

public sealed class ClassReportStudentDto
{
    public string Email { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public int Open { get; init; }
    public int Overdue { get; init; }
    public IReadOnlyList<BookingDto> Items { get; init; } = [];
}
