namespace SpstKniznica.Common.Errors;

/// <summary>
/// Missing resource → HTTP 404 Problem Details.
/// </summary>
public class NotFoundException(string message) : Exception(message)
{
    public static NotFoundException For(string resource, object? id = null)
        => id is null
            ? new NotFoundException($"{resource} was not found.")
            : new NotFoundException($"{resource} '{id}' was not found.");
}
