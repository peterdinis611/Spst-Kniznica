namespace SpstKniznica.Common.Errors;

/// <summary>
/// State conflict (duplicate key, optimistic concurrency) → HTTP 409.
/// </summary>
public class ConflictException(string message) : Exception(message);
