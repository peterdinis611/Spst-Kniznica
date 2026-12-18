namespace SpstKniznica.Common.Errors;

/// <summary>
/// Application-level rate / quota exceeded → HTTP 429.
/// </summary>
public class RateLimitedException(string message) : Exception(message)
{
    public int? RetryAfterSeconds { get; init; }
}
