namespace MessagingService.DTOs;

public sealed class RabbitQueueBoardDto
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

public sealed class RabbitQueueDto
{
    public string Name { get; init; } = string.Empty;
    public string Role { get; init; } = string.Empty;
    public string State { get; init; } = "missing";
    public int Messages { get; init; }
    public int Ready { get; init; }
    public int Unacked { get; init; }
    public int Consumers { get; init; }
    public bool Durable { get; init; }
    public bool Expected { get; init; }
}
