namespace SpstKniznica.Common.Errors;

/// <summary>
/// Domain / input validation failure → HTTP 400 Problem Details.
/// </summary>
public class AppValidationException : Exception
{
    public IReadOnlyDictionary<string, string[]> Errors { get; }

    public AppValidationException(string message)
        : this(message, new Dictionary<string, string[]> { ["error"] = [message] })
    {
    }

    public AppValidationException(IDictionary<string, string[]> errors)
        : this("One or more validation errors occurred.", errors)
    {
    }

    public AppValidationException(string message, IDictionary<string, string[]> errors)
        : base(message)
    {
        Errors = new Dictionary<string, string[]>(errors, StringComparer.OrdinalIgnoreCase);
    }

    public static AppValidationException ForField(string field, string message)
        => new(message, new Dictionary<string, string[]> { [field] = [message] });
}
