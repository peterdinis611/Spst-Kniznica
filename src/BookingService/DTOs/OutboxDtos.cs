namespace BookingService.DTOs;

public sealed class OutboxBoardDto
{
    public int PendingCount { get; init; }
    public int DeadLetterCount { get; init; }
    public int ProcessedCount { get; init; }
    public int MaxAttempts { get; init; }
    public IReadOnlyList<OutboxRowDto> Pending { get; init; } = [];
    public IReadOnlyList<OutboxRowDto> DeadLetter { get; init; } = [];
}

public sealed class OutboxRowDto
{
    public Guid Id { get; init; }
    public string EventType { get; init; } = string.Empty;
    public DateTimeOffset CreatedAt { get; init; }
    public int AttemptCount { get; init; }
    public string? LastError { get; init; }
    public string State { get; init; } = "pending";
}

public sealed class OutboxRetryResultDto
{
    public int Reset { get; init; }
    public IReadOnlyList<Guid> Ids { get; init; } = [];
}
