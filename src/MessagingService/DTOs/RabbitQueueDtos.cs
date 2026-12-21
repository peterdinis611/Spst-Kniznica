namespace MessagingService.DTOs;

public sealed record RabbitQueueBoardDto
{
    public bool Enabled { get; init; }
    public bool Reachable { get; init; }
    public string Host { get; init; } = string.Empty;
    public string Exchange { get; init; } = string.Empty;
    public string? Detail { get; init; }
    public int RunningCount { get; init; }
    public int QueueCount { get; init; }
    public IReadOnlyList<RabbitQueueDto> Queues { get; init; } = [];
}

public sealed record RabbitQueueDto
{
    public string Name { get; init; } = string.Empty;
    public string Role { get; init; } = string.Empty;
    public string State { get; init; } = "unknown";
    public uint Messages { get; init; }
    public uint Ready { get; init; }
    public uint Unacked { get; init; }
    public uint Consumers { get; init; }
    public bool Durable { get; init; }
    public bool Expected { get; init; }
    public string Kind { get; init; } = "work";
}
